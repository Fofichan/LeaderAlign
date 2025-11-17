import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";
import { 
  insertSessionSchema, 
  insertRslqResponseSchema,
  insertUserStorySchema,
  insertStoryVersionSchema,
  insertSessionEventSchema 
} from "@shared/schema";
import { aiService } from "./services/openai";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { devOpenaiInputs } from "@shared/schema";
import { 
  createCanonicalStory, 
  calculateSimilarity, 
  isDuplicate, 
  isVerySimilar, 
  createDuplicateUSQIResponse 
} from "./utils/duplicate-detection";
import PDFDocument from "pdfkit";

export async function registerRoutes(app: Express): Promise<Server> {
  // Session management
  app.post("/api/sessions", async (req, res) => {
    try {
      const sessionData = insertSessionSchema.parse(req.body);
      const session = await storage.createSession(sessionData);
      
      // Log session start event
      await storage.logEvent({
        sessionId: session.id,
        eventType: "session_started",
        eventData: { userAgent: req.headers["user-agent"] },
      });

      res.json(session);
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get("/api/sessions/:id", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.id);
      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.patch("/api/sessions/:id/consent", async (req, res) => {
    try {
      const { version, accepted } = z.object({
        version: z.string(),
        accepted: z.boolean(),
      }).parse(req.body);

      const session = await storage.updateSessionConsent(req.params.id, version, accepted);
      
      // Log consent event
      await storage.logEvent({
        sessionId: session.id,
        eventType: "consent_answered",
        eventData: { version, accepted },
      });

      res.json(session);
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.patch("/api/sessions/:id/activity", async (req, res) => {
    try {
      const { action } = z.object({
        action: z.enum(["start", "end", "fastforward"]),
      }).parse(req.body);

      let updates: any;
      let eventType: string = "activity_action";

      if (action === "start") {
        updates = { activityStartTime: new Date() };
        eventType = "activity_started";
      } else if (action === "end") {
        updates = { activityEndTime: new Date(), isActive: false };
        eventType = "activity_finished";
      } else if (action === "fastforward") {
        // DEV-only feature: Check if enabled via environment variable
        const devMode = process.env.NODE_ENV !== 'production';
        if (!devMode) {
          return res.status(403).json({ 
            message: "Fast-forward is only available in development mode" 
          });
        }
        
        // Set start time to 29 minutes ago (30 min total - 1 min remaining)
        const fastForwardTime = new Date();
        fastForwardTime.setMinutes(fastForwardTime.getMinutes() - 29);
        updates = { activityStartTime: fastForwardTime };
        eventType = "dev_timer_fastforward";
      }

      console.log(`[Activity ${action}] Session ID: ${req.params.id}`);
      console.log(`[Activity ${action}] Updates:`, JSON.stringify(updates, null, 2));

      const session = await storage.updateSession(req.params.id, updates);
      
      console.log(`[Activity ${action}] Returned session:`, JSON.stringify({
        id: session.id,
        activityStartTime: session.activityStartTime,
        activityEndTime: session.activityEndTime
      }, null, 2));
      
      // Log activity event
      await storage.logEvent({
        sessionId: session.id,
        eventType: eventType,
        eventData: { timestamp: new Date() },
      });

      res.json(session);
    } catch (error) {
      console.error(`[Activity error]`, error);
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // RSLQ endpoints
  app.post("/api/sessions/:sessionId/rslq", async (req, res) => {
    try {
      const responseData = insertRslqResponseSchema.parse({
        ...req.body,
        sessionId: req.params.sessionId,
      });

      const result = await storage.saveRslqResponse(responseData);
      
      // Only log event for new responses, not updates
      if (result.isNew) {
        await storage.logEvent({
          sessionId: req.params.sessionId,
          eventType: "rslq_item_answered",
          eventData: { itemId: result.response.itemId, value: result.response.value },
        });
      }

      res.json(result.response);
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get("/api/sessions/:sessionId/rslq", async (req, res) => {
    try {
      const responses = await storage.getRslqResponses(req.params.sessionId);
      res.json(responses);
    } catch (error) {
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.post("/api/sessions/:sessionId/rslq/calculate", async (req, res) => {
    try {
      const scores = await storage.calculateRslqScores(req.params.sessionId);
      res.json(scores);
    } catch (error) {
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // User story endpoints
  app.post("/api/sessions/:sessionId/stories", async (req, res) => {
    try {
      const stories = await storage.getUserStories(req.params.sessionId);
      const storyNumber = stories.length + 1;

      console.log("Received story data:", JSON.stringify(req.body, null, 2));
      const storyData = insertUserStorySchema.parse({
        ...req.body,
        sessionId: req.params.sessionId,
        storyNumber,
      });

      // Check for duplicates before creating story
      const existingStories = await storage.getUserStories(req.params.sessionId);
      console.log(`[DUPLICATE CHECK] Session ${req.params.sessionId} has ${existingStories.length} existing stories`);
      
      // Create canonical text for the new story
      let firstCriteria = { given: "", when: "", then: "" };
      if (Array.isArray(storyData.criteriosAceptacion) && storyData.criteriosAceptacion.length > 0) {
        const first = storyData.criteriosAceptacion[0];
        firstCriteria = {
          given: String(first.given || ""),
          when: String(first.when || ""),
          then: String(first.then || "")
        };
      }
      
      const newCanonical = createCanonicalStory({
        role: storyData.como,
        need: storyData.quiero,
        benefit: storyData.para
      }, firstCriteria);
      
      // Check against ALL versions of ALL existing stories
      for (const existingStory of existingStories) {
        const allVersions = await storage.getStoryVersions(existingStory.id);
        if (!allVersions || allVersions.length === 0) continue;
        
        // Check against EVERY version of this story
        for (const version of allVersions) {
          // Parse existing criteria
          let existingCriteria = { given: "", when: "", then: "" };
          if (version.criteriosAceptacion) {
            const lines = version.criteriosAceptacion.split('\n').filter(l => l.trim());
            if (lines.length >= 3) {
              existingCriteria = {
                given: lines[0] || "",
                when: lines[1] || "", 
                then: lines[2] || ""
              };
            }
          }
          
          const existingCanonical = createCanonicalStory({
            role: version.como,
            need: version.quiero,
            benefit: version.para
          }, existingCriteria);
          
          const similarity = calculateSimilarity(newCanonical, existingCanonical);
          console.log(`[DUPLICATE CHECK] Similarity with story ${existingStory.id} v${version.versionNumber}: ${similarity.toFixed(3)}`);
          
          if (isDuplicate(similarity) || isVerySimilar(similarity)) {
            console.log(`[DUPLICATE DETECTED] Rejecting duplicate story (similarity: ${similarity.toFixed(3)} with story ${existingStory.id} v${version.versionNumber})`);
            // Return duplicate USQI response WITHOUT saving
            const duplicateResponse = createDuplicateUSQIResponse();
            
            // Log duplicate attempt
            await storage.logEvent({
              sessionId: req.params.sessionId,
              eventType: "duplicate_story_attempt",
              eventData: { 
                similarity: similarity.toFixed(3),
                newStory: newCanonical.substring(0, 200),
                existingStoryId: existingStory.id,
                existingVersionNumber: version.versionNumber
              },
            });
            
            console.log(`[DUPLICATE DETECTED] Returning error response WITHOUT creating story`);
            return res.status(200).json({ 
              isDuplicate: true,
              similarity,
              usqiReport: duplicateResponse,
              message: "Historia duplicada detectada"
            });
          }
        }
      }
      
      console.log(`[NO DUPLICATE] Proceeding to create new story`);

      // Extract timeSpent from request body
      const timeSpent = typeof req.body.timeSpent === 'number' ? req.body.timeSpent : 0;
      
      // Sanitize criteria for storage (no prefixes) - MUST convert to string before saving
      const stripPrefix = (s = "") => s.replace(/^\s*(dado\s+que|cuando|entonces)\s+/i, "").trim();
      let criteriosText = "";
      if (Array.isArray(storyData.criteriosAceptacion)) {
        const sanitizedCriteria = storyData.criteriosAceptacion.map(c => ({
          given: stripPrefix(String(c.given || "")),
          when: stripPrefix(String(c.when || "")),
          then: stripPrefix(String(c.then || ""))
        }));
        criteriosText = sanitizedCriteria
          .map(c => `${c.given}\n${c.when}\n${c.then}`)
          .join("\n\n");
      } else if (typeof storyData.criteriosAceptacion === 'string') {
        criteriosText = stripPrefix(storyData.criteriosAceptacion);
      }

      // Create story with criterios as string
      const story = await storage.createUserStory({
        ...storyData,
        criteriosAceptacion: criteriosText
      });

      const version = await storage.createStoryVersion({
        storyId: story.id,
        versionNumber: 1,
        como: story.como,
        quiero: story.quiero,
        para: story.para,
        criteriosAceptacion: criteriosText,
        timeSpent,
      });

      // Log story creation
      await storage.logEvent({
        sessionId: req.params.sessionId,
        eventType: "story_saved",
        eventData: { 
          storyId: story.id, 
          storyNumber: story.storyNumber,
          version: 1 
        },
      });

      res.json({ story, version });
    } catch (error) {
      console.error("Error creating story:", error);
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get("/api/sessions/:sessionId/stories", async (req, res) => {
    try {
      const stories = await storage.getUserStories(req.params.sessionId);
      const storiesWithVersions = await Promise.all(
        stories.map(async (story) => {
          const versions = await storage.getStoryVersions(story.id);
          const latestVersion = await storage.getLatestStoryVersion(story.id);
          

          
          return { ...story, versions, latestVersion };
        })
      );
      res.json(storiesWithVersions);
    } catch (error) {
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.post("/api/stories/:storyId/versions", async (req, res) => {
    try {
      const story = await storage.getUserStory(req.params.storyId);
      if (!story) {
        return res.status(404).json({ message: "Story not found" });
      }

      const existingVersions = await storage.getStoryVersions(req.params.storyId);
      const versionNumber = existingVersions.length + 1;

      const { como, quiero, para, criteriosAceptacion, timeSpent } = z.object({
        como: z.string(),
        quiero: z.string(),
        para: z.string(),
        criteriosAceptacion: z.union([
          z.string(),
          z.array(z.object({
            given: z.string(),
            when: z.string(),
            then: z.string(),
            example_data: z.string().optional()
          }))
        ]).optional(),
        timeSpent: z.number().optional().default(0),
      }).parse(req.body);
      
      // Check for duplicates before creating new version
      const allStoriesInSession = await storage.getUserStories(story.sessionId);
      
      // Create canonical text for the new version
      let firstCriteria = { given: "", when: "", then: "" };
      if (Array.isArray(criteriosAceptacion) && criteriosAceptacion.length > 0) {
        const first = criteriosAceptacion[0];
        firstCriteria = {
          given: String(first.given || ""),
          when: String(first.when || ""),
          then: String(first.then || "")
        };
      }
      
      const newCanonical = createCanonicalStory({ role: como, need: quiero, benefit: para }, firstCriteria);
      
      // Check against all stories in session (excluding the current story being updated)
      for (const existingStory of allStoriesInSession) {
        // Skip all versions of the same story being updated - only check against OTHER stories
        if (existingStory.id === req.params.storyId) {
          continue;
        }
        
        const existingVersionsList = await storage.getStoryVersions(existingStory.id);
        
        for (const existingVersion of existingVersionsList) {
          
          // Parse existing criteria
          let existingCriteria = { given: "", when: "", then: "" };
          if (existingVersion.criteriosAceptacion) {
            const lines = existingVersion.criteriosAceptacion.split('\n').filter(l => l.trim());
            if (lines.length >= 3) {
              existingCriteria = {
                given: lines[0] || "",
                when: lines[1] || "",
                then: lines[2] || ""
              };
            }
          }
          
          const existingCanonical = createCanonicalStory({
            role: existingVersion.como,
            need: existingVersion.quiero,
            benefit: existingVersion.para
          }, existingCriteria);
          
          const similarity = calculateSimilarity(newCanonical, existingCanonical);
          
          if (isDuplicate(similarity) || isVerySimilar(similarity)) {
            // Return duplicate USQI response instead of saving
            const duplicateResponse = createDuplicateUSQIResponse();
            
            // Log duplicate attempt
            await storage.logEvent({
              sessionId: story.sessionId,
              eventType: "duplicate_version_attempt",
              eventData: { 
                similarity: similarity.toFixed(3),
                storyId: req.params.storyId,
                newVersion: versionNumber,
                existingStoryId: existingStory.id,
                existingVersion: existingVersion.versionNumber
              },
            });
            
            return res.status(200).json({ 
              isDuplicate: true,
              similarity,
              usqiReport: duplicateResponse,
              message: "Versión duplicada detectada"
            });
          }
        }
      }

      // Process BDD criteria maintaining proper format for USQI compatibility
      const ensureBDDPrefix = (text: string, prefix: string) => {
        const clean = text.replace(/^\s*(dado\s+que|cuando|entonces|que)\s+/i, "").trim();
        return clean.startsWith(prefix) ? text.trim() : `${prefix} ${clean}`;
      };
      const hasGWT = (c: any) => !!(c && c.given && c.when && c.then);

      let normalizedAC: Array<{given: string, when: string, then: string, example_data?: string}> = [];
      if (Array.isArray(criteriosAceptacion)) {
        normalizedAC = criteriosAceptacion.map((c: any) => ({
          given: ensureBDDPrefix(String(c.given || ""), "que"),
          when: String(c.when || "").trim(),
          then: String(c.then || "").trim(),
          example_data: c.example_data ? String(c.example_data).trim() : undefined
        })).filter(hasGWT);
      } else if (typeof criteriosAceptacion === 'string' && criteriosAceptacion.trim()) {
        // Legacy format - convert with proper BDD prefixes
        normalizedAC = [{
          given: "que usuario otorga permisos necesarios",
          when: "usuario realiza la acción solicitada",
          then: criteriosAceptacion.trim()
        }];
      }

      // Validate we have at least one normalized criterion
      if (normalizedAC.length === 0) {
        return res.status(400).json({ 
          message: "Se requiere al menos un criterio de aceptación válido con campos given, when y then completos" 
        });
      }

      // Get AI feedback and quality score with fallback handling - NO prefixes in display text
      let storyText = `Como: ${como}\nQuiero: ${quiero}\nPara: ${para}`;
      if (normalizedAC.length > 0) {
        // Store in database WITHOUT prefixes for clean display
        const criteriosText = normalizedAC
          .map((c: any) => {
            const cleanGiven = c.given.replace(/^que\s+/i, "").trim();
            return `${cleanGiven}\n${c.when}\n${c.then}`;
          })
          .join("\n\n");
        storyText += `\n\nCriterios de Aceptación:\n${criteriosText}`;
      }
      
      let feedback, qualityScore;
      try {
        [feedback, qualityScore] = await Promise.all([
          aiService.generateStoryFeedback(storyText),
          aiService.calculateQualityScore(storyText),
        ]);
      } catch (error) {
        console.error("AI service error, using fallback:", error);
        
        // Use fallback values if AI service fails
        feedback = {
          positiveAspects: ["Historia guardada correctamente"],
          improvementSuggestions: ["El servicio de IA no está disponible temporalmente. La historia se guardó exitosamente"],
          qualityAssessment: { clarity: 75, value: 75, testability: 75, completeness: 75 },
          debugInfo: {
            error: error instanceof Error ? error.message : 'Unknown error',
            fullError: JSON.stringify(error, Object.getOwnPropertyNames(error), 2),
            timestamp: new Date().toISOString()
          }
        };
        qualityScore = {
          score: 75,
          breakdown: { clarity: 75, value: 75, testability: 75, completeness: 75, independence: 75, negotiable: 75, estimable: 75, small: 75 }
        };
      }

      // Get USQI evaluation for the updated story using v1.1 format
      let usqiReport, coachFeedback;
      try {
        // Use already normalized acceptance criteria for USQI
        const acceptanceCriteria = normalizedAC;

        // Score and sort criteria by completeness (most complete first)
        const scoreCriteria = (c: any) => {
          const text = c.given + c.when + c.then;
          const tokenCount = text.split(/\s+/).length;
          const numberCount = (text.match(/\d+/g)?.length || 0);
          return tokenCount + numberCount;
        };
        const sortedCriteria = [...acceptanceCriteria].sort((a, b) => scoreCriteria(b) - scoreCriteria(a));
        
        const storyInput = {
          case_id: `story_${req.params.storyId}_v${versionNumber}`,
          story: { 
            role: como, 
            need: quiero, 
            benefit: para
          },
          acceptance_criteria: sortedCriteria,
          links: { requirements: [], decisions: [], evidence: [] },
          revisions: versionNumber - 1,
          pesos: { DEQM: 0.5, CFQM: 0.5 }
        };
        
        // Debug logging (development only)
        if (process.env.NODE_ENV === 'development') {
          console.log('\n🔍 [DEBUG] Payload al evaluador USQI:');
          console.log('case_id:', storyInput.case_id);
          console.log('acceptance_criteria[0]:');
          if (storyInput.acceptance_criteria[0]) {
            const first = storyInput.acceptance_criteria[0];
            console.log('  given:', first.given, '(sin "Dado que" duplicado?)');
            console.log('  when:', first.when, '(sin "Cuando" duplicado?)');
            console.log('  then:', first.then, '(sin "Entonces" duplicado?)');
          }
        }
        
        usqiReport = await aiService.evaluateUSQIReport(storyInput);
        const legacyScores = {
          usqi: usqiReport?.metrics?.USQI || 0,
          deqm: usqiReport?.metrics?.DEQM?.score || 0,
          cfqm: usqiReport?.metrics?.CFQM?.score || 0,
          cmqm: 0.0,
          flags: usqiReport?.flags || [],
          suggestions: usqiReport?.feedback?.improvements || []
        };
        coachFeedback = await aiService.generateUSQICoachFeedback(storyInput, legacyScores);
      } catch (error) {
        console.error("AI service error in story update, using legacy fallback:", error);
        // Fallback to legacy system if USQI v1.1 fails
        usqiReport = null;
        coachFeedback = null;
      }

      // Convert normalized criterios to text for storage compatibility (no prefixes stored)
      let criteriosText = "";
      if (normalizedAC.length > 0) {
        criteriosText = normalizedAC
          .map(c => `${c.given}\n${c.when}\n${c.then}`)
          .join("\n\n");
      }

      const version = await storage.createStoryVersion({
        storyId: req.params.storyId,
        versionNumber,
        como,
        quiero,
        para,
        criteriosAceptacion: criteriosText,
        qualityScore: usqiReport?.metrics?.USQI || qualityScore.score,
        qualityBreakdown: qualityScore.breakdown,
        aiFeedback: feedback,
        aiModel: "gpt-4o",
        timeSpent,
        // New USQI v1.1 fields
        usqiScore: usqiReport?.metrics?.USQI,
        deqmScore: usqiReport?.metrics?.DEQM?.score,
        cfqmScore: usqiReport?.metrics?.CFQM?.score,
        cmqmScore: 0.0,
        usqiFlags: usqiReport?.flags,
        usqiSuggestions: usqiReport?.feedback?.improvements,
        usqiReport: usqiReport,
        coachFeedback: coachFeedback,
      });

      // Update story current version
      await storage.updateUserStory(req.params.storyId, {
        currentVersion: versionNumber,
        como,
        quiero,
        para,
        criteriosAceptacion: criteriosText,
      });

      // Log events
      await storage.logEvent({
        sessionId: story.sessionId,
        eventType: "story_scored",
        eventData: { 
          storyId: req.params.storyId, 
          qualityScore: qualityScore.score,
          version: versionNumber 
        },
      });

      await storage.logEvent({
        sessionId: story.sessionId,
        eventType: "ai_feedback_returned",
        eventData: { 
          storyId: req.params.storyId,
          version: versionNumber,
          latencyMs: Date.now() // This should be measured properly
        },
      });

      res.json({ version, feedback, qualityScore });
    } catch (error) {
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Get story versions
  app.get("/api/stories/:storyId/versions", async (req, res) => {
    try {
      const versions = await storage.getStoryVersions(req.params.storyId);
      res.json(versions);
    } catch (error) {
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Endpoint de prueba para validaciones USQI
  app.get("/api/test-usqi-validation", async (req, res) => {
    try {
      // Ejecutar pruebas de validación
      aiService.testValidation();
      res.json({ 
        message: "Pruebas de validación ejecutadas correctamente. Revisa la consola del servidor para ver los resultados.",
        timestamp: new Date().toISOString() 
      });
    } catch (error) {
      res.status(500).json({ 
        message: "Error ejecutando pruebas", 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Endpoint de telemetría para obtener estadísticas de sesión
  app.get("/api/sessions/:sessionId/telemetry", async (req, res) => {
    try {
      const sessionId = req.params.sessionId;
      const analytics = await storage.getAnalyticsBySession(sessionId);
      
      if (analytics.length === 0) {
        return res.json({
          sessionId,
          totalStories: 0,
          averageUSQI: 0,
          improvement: 0,
          message: "No hay datos de telemetría para esta sesión"
        });
      }

      const totalStories = analytics.length;
      const averageUSQI = analytics.reduce((sum, a) => sum + (a.finalUsqiScore || 0), 0) / totalStories;
      const improvement = analytics.reduce((sum, a) => sum + (a.improvementDelta || 0), 0) / totalStories;
      const totalTime = analytics.reduce((sum, a) => sum + (a.totalTimeSpent || 0), 0);

      res.json({
        sessionId,
        totalStories,
        averageUSQI: Math.round(averageUSQI * 100) / 100,
        improvement: Math.round(improvement * 100) / 100,
        totalTimeSpent: totalTime,
        analytics: analytics.map(a => ({
          storyId: a.storyId,
          initial: a.initialUsqiScore,
          final: a.finalUsqiScore,
          iterations: a.iterationCount,
          timeSpent: a.totalTimeSpent
        }))
      });
    } catch (error) {
      res.status(500).json({ 
        message: "Error obteniendo telemetría", 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // USQI scoring and feedback endpoint
  app.post("/api/stories/:storyId/usqi-feedback", async (req, res) => {
    try {
      const story = await storage.getUserStory(req.params.storyId);
      if (!story) {
        return res.status(404).json({ message: "Story not found" });
      }

      const { como, quiero, para, criteriosAceptacion, revisions = 0 } = z.object({
        como: z.string(),
        quiero: z.string(),
        para: z.string(),
        criteriosAceptacion: z.union([
          z.string(),
          z.array(z.object({
            given: z.string(),
            when: z.string(),
            then: z.string(),
            example_data: z.string().optional()
          }))
        ]).optional(),
        revisions: z.number().optional().default(0),
      }).parse(req.body);

      // Check for duplicates before providing feedback
      const allStoriesInSession = await storage.getUserStories(story.sessionId);
      
      // Create canonical text for the story being evaluated
      let firstCriteria = { given: "", when: "", then: "" };
      if (Array.isArray(criteriosAceptacion) && criteriosAceptacion.length > 0) {
        const first = criteriosAceptacion[0];
        firstCriteria = {
          given: String(first.given || ""),
          when: String(first.when || ""),
          then: String(first.then || "")
        };
      }
      
      const newCanonical = createCanonicalStory({ role: como, need: quiero, benefit: para }, firstCriteria);
      
      // Check against all other stories in session
      for (const existingStory of allStoriesInSession) {
        if (existingStory.id === req.params.storyId) continue; // Skip self
        
        const existingVersionsList = await storage.getStoryVersions(existingStory.id);
        
        for (const existingVersion of existingVersionsList) {
          // Parse existing criteria
          let existingCriteria = { given: "", when: "", then: "" };
          if (existingVersion.criteriosAceptacion) {
            const lines = existingVersion.criteriosAceptacion.split('\n').filter(l => l.trim());
            if (lines.length >= 3) {
              existingCriteria = {
                given: lines[0] || "",
                when: lines[1] || "",
                then: lines[2] || ""
              };
            }
          }
          
          const existingCanonical = createCanonicalStory({
            role: existingVersion.como,
            need: existingVersion.quiero,
            benefit: existingVersion.para
          }, existingCriteria);
          
          const similarity = calculateSimilarity(newCanonical, existingCanonical);
          
          if (isDuplicate(similarity) || isVerySimilar(similarity)) {
            // Return duplicate USQI response
            const duplicateResponse = createDuplicateUSQIResponse();
            
            // Log duplicate feedback attempt
            await storage.logEvent({
              sessionId: story.sessionId,
              eventType: "duplicate_feedback_attempt",
              eventData: { 
                similarity: similarity.toFixed(3),
                storyId: req.params.storyId,
                existingStoryId: existingStory.id,
                existingVersion: existingVersion.versionNumber
              },
            });
            
            return res.status(200).json({ 
              usqiReport: duplicateResponse,
              coachFeedback: {
                message: "Esta historia es muy similar a otra que ya creaste. El intento de duplicar información es considerado manipulación del sistema.",
                focus_factor: "CFQM",
                block_done: false,
                rationale_short: "Historia duplicada detectada"
              },
              isDuplicate: true,
              similarity
            });
          }
        }
      }

      // Debug logging for criteriosAceptacion received (development only)
      if (process.env.NODE_ENV === 'development') {
        console.log('\n🔍 [DEBUG] Criterios recibidos:', Array.isArray(criteriosAceptacion) ? criteriosAceptacion.length + ' criterios' : typeof criteriosAceptacion);
      }

      // Process BDD criteria for USQI evaluation - KEEP PREFIXES for AI compatibility  
      const ensureBDDPrefix = (text: string, prefix: string) => {
        if (!text || text.trim() === '') return `${prefix} [campo vacío]`;
        const clean = text.replace(/^\s*(dado\s+que|cuando|entonces|que)\s+/i, "").trim();
        return clean.startsWith(prefix) ? text.trim() : clean ? `${prefix} ${clean}` : `${prefix} [campo vacío]`;
      };
      
      const hasValidContent = (c: any) => {
        const given = String(c.given || "").trim();
        const when = String(c.when || "").trim(); 
        const then = String(c.then || "").trim();
        return given.length > 0 && when.length > 0 && then.length > 0;
      };

      let acceptanceCriteria: Array<{given: string, when: string, then: string, example_data?: string}> = [];
      
      if (Array.isArray(criteriosAceptacion) && criteriosAceptacion.length > 0) {
        acceptanceCriteria = criteriosAceptacion.map((c: any) => {
          const processed = {
            given: ensureBDDPrefix(String(c.given || ""), "que"),
            when: String(c.when || "").trim() || "[campo vacío]", 
            then: String(c.then || "").trim() || "[campo vacío]",
            example_data: c.example_data ? String(c.example_data).trim() : undefined
          };
          
          // Debug criterion processing (development only)
          if (process.env.NODE_ENV === 'development' && c.given && c.when && c.then) {
            console.log(`Criterio: given="${c.given}" when="${c.when}" then="${c.then}"`);
          }
          
          return processed;
        }).filter(c => {
          // Only filter out completely empty criteria
          const isEmpty = c.given.includes('[campo vacío]') && c.when.includes('[campo vacío]') && c.then.includes('[campo vacío]');
          return !isEmpty;
        });
      } else if (typeof criteriosAceptacion === 'string' && criteriosAceptacion.trim()) {
        // Legacy format - convert to structured format with proper BDD prefixes
        acceptanceCriteria = [{
          given: "que otorgo permisos de ubicación",
          when: "abro la aplicación",
          then: criteriosAceptacion.trim()
        }];
      }
      
      // Only use fallback if NO criteria were provided at all
      if (acceptanceCriteria.length === 0) {
        if (process.env.NODE_ENV === 'development') {
          console.log('⚠️ [DEBUG] Usando criterios fallback');
        }
        acceptanceCriteria = [{
          given: "que soy un usuario",
          when: "uso la funcionalidad", 
          then: "obtengo el resultado esperado"
        }];
      }
      
      const storyInput = {
        case_id: "ecomovil",
        story: {
          role: como,
          need: quiero,
          benefit: para
        },
        acceptance_criteria: acceptanceCriteria,
        links: {
          requirements: [], // Student hasn't linked requirements yet
          decisions: [], // Add missing decisions array
          evidence: [] // Add missing evidence array  
        },
        revisions,
        pesos: { // Add missing pesos field from HU100_1
          DEQM: 0.5,
          CFQM: 0.5
        }
      };

      // Score and sort criteria by completeness (most complete first)
      const scoreCriteria = (c: any) => {
        const text = c.given + c.when + c.then;
        const tokenCount = text.split(/\s+/).length;
        const numberCount = (text.match(/\d+/g)?.length || 0);
        return tokenCount + numberCount;
      };
      const sortedCriteria = [...storyInput.acceptance_criteria].sort((a, b) => scoreCriteria(b) - scoreCriteria(a));
      storyInput.acceptance_criteria = sortedCriteria;
      
      // Debug logging (development only)
      if (process.env.NODE_ENV === 'development') {
        console.log('\n🔍 [DEBUG] Payload USQI feedback:');
        console.log('acceptance_criteria[0]:');
        if (storyInput.acceptance_criteria[0]) {
          const first = storyInput.acceptance_criteria[0];
          console.log('  given:', first.given, '(sin prefijo duplicado?)');
          console.log('  when:', first.when, '(sin prefijo duplicado?)');
          console.log('  then:', first.then, '(sin prefijo duplicado?)');
        }
      }
      
      // Validar payload antes de procesar (solo advertencias, no bloqueante)
      const validation = aiService.validateStoryInput(storyInput);
      if (!validation.isValid) {
        console.log(`⚠️ Validación USQI (advertencia): ${validation.message}`);
        console.log(`⚠️ Detalles:`, validation.details);
        // No bloqueamos la ejecución, solo logueamos la advertencia
      } else {
        console.log(`✓ Validación USQI exitosa para historia: ${como}`);
      }

      // ✅ Save DEV input to database BEFORE processing
      const startTime = Date.now();
      const devInputRecord = await storage.saveOpenaiInput({
        storyId: story.id,
        sessionId: story.sessionId,
        endpoint: 'usqi-feedback',
        inputPayload: storyInput,
        modelUsed: 'gpt-4o',
        userId: `${story.sessionId}_anon`
      });
      
      // Get USQI evaluation using new v1.1 format
      let usqiReport, coachFeedback;
      
      try {
        usqiReport = await aiService.evaluateUSQIReport(storyInput);
        
        // ✅ Update DEV record with response
        const endTime = Date.now();
        await db.update(devOpenaiInputs)
          .set({
            openaiResponse: usqiReport,
            responseTimestamp: new Date(),
            processingTimeMs: endTime - startTime
          })
          .where(eq(devOpenaiInputs.id, devInputRecord.id));
        
        // Extract legacy format for coach compatibility
        const legacyScores = {
          usqi: usqiReport.metrics.USQI,
          deqm: usqiReport.metrics.DEQM.score,
          cfqm: usqiReport.metrics.CFQM.score,
          cmqm: 0.0, // Always 0 in v1.1
          flags: usqiReport.flags,
          suggestions: usqiReport.feedback.improvements
        };
        coachFeedback = await aiService.generateUSQICoachFeedback(storyInput, legacyScores);
      } catch (error) {
        console.error("AI service error in USQI evaluation, using fallback:", error);
        
        // Fallback USQIReport when AI is not available
        usqiReport = {
          meta: {
            version: "1.1.0",
            language: "es",
            assumptions: "CMQM=0 por restricción del caso de uso. Servicio de IA no disponible"
          },
          weights: {
            DEQM: 0.5,
            CFQM: 0.5
          },
          metrics: {
            DEQM: {
              clarity: 0.5,
              low_complexity: 0.7,
              high_modularity: 0.6,
              score: 0.55
            },
            CFQM: {
              assured_contents: 0.6,
              testability: 0.4,
              verifiability: 0.4,
              score: 0.48
            },
            USQI: 0.52
          },
          flags: ["servicio_ai_no_disponible"],
          feedback: {
            summary: "El servicio de IA no está disponible temporalmente. Evaluación básica aplicada.",
            improvements: [
              "Revisa la claridad de la historia de usuario",
              "Añade criterios de aceptación específicos",
              "Define umbrales medibles en los beneficios"
            ],
            bdd_coach_es: {
              checklist: [
                "✓ Define umbrales específicos para términos vagos",
                "✓ Completa criterios Given/When/Then",
                "✓ Especifica el rol del usuario"
              ],
              templates: [
                "Dado que <situación inicial>",
                "Cuando <acción del usuario>",
                "Entonces <resultado medible>"
              ],
              socratic_questions: [
                "¿Qué significa exactamente 'cerca' en tu contexto?",
                "¿Cómo medirías el éxito de esta funcionalidad?",
                "¿Quién es específicamente tu usuario objetivo?"
              ],
              value_ranges_examples: [
                "Distancia: 100-500 metros",
                "Tiempo de respuesta: 2-5 segundos",
                "Cantidad mínima: 3-10 elementos"
              ]
            }
          }
        };
        
        // Legacy format for coach compatibility
        const legacyScores = {
          usqi: usqiReport.metrics.USQI,
          deqm: usqiReport.metrics.DEQM.score,
          cfqm: usqiReport.metrics.CFQM.score,
          cmqm: 0.0,
          flags: usqiReport.flags,
          suggestions: usqiReport.feedback.improvements
        };
        
        coachFeedback = {
          message: "El servicio de feedback por IA no está disponible temporalmente. Tu historia ha sido guardada exitosamente.",
          focus_factor: "DEQM" as const,
          block_done: false,
          rationale_short: "Sin IA disponible"
        };
      }

      // Get session info for analytics
      const session = await storage.getSession(story.sessionId);
      if (session) {
        const sessionIdentifier = `${session.name}_${session.gender}_${session.id}`;
        const storyText = `Como ${como} quiero ${quiero} para ${para}`;

        // Save story analytics
        const analytics = await storage.createStoryAnalytics({
          sessionId: story.sessionId,
          storyId: story.id,
          storyText,
          sessionIdentifier,
          initialUsqiScore: usqiReport.metrics.USQI,
          finalUsqiScore: usqiReport.metrics.USQI, // Will be updated on subsequent versions
          iterationCount: revisions + 1,
          totalTimeSpent: 0, // Could be tracked from frontend
          improvementDelta: 0, // Will be calculated on updates
        });

        // Log USQI evaluation event
        await storage.logEvent({
          sessionId: story.sessionId,
          eventType: "usqi_evaluated",
          eventData: { 
            storyId: req.params.storyId,
            usqiScore: usqiReport.metrics.USQI,
            deqm: usqiReport.metrics.DEQM.score,
            cfqm: usqiReport.metrics.CFQM.score,
            cmqm: 0.0,
            flags: usqiReport.flags,
            analyticsId: analytics.id,
          },
        });
      }

      // Update the latest story version with USQI data
      const latestVersion = await storage.getLatestStoryVersion(story.id);
      if (latestVersion) {
        await storage.updateStoryVersion(latestVersion.id, {
          usqiScore: usqiReport.metrics.USQI,
          deqmScore: usqiReport.metrics.DEQM.score,
          cfqmScore: usqiReport.metrics.CFQM.score,
          cmqmScore: 0.0,
          usqiFlags: usqiReport.flags,
          usqiSuggestions: usqiReport.feedback.improvements,
          usqiReport: usqiReport,
          coachFeedback: coachFeedback,
        });
      }

      res.json({ 
        usqiReport,
        coachFeedback,
        storyText: `Como ${como} quiero ${quiero} para ${para}`,
        debugInfo: {
          inputSentToOpenAI: storyInput, // ✅ Always include the exact payload sent to OpenAI
          timestamp: new Date().toISOString(),
          endpoint: 'evaluateUSQIReport',
          devRecordId: devInputRecord.id, // Reference to DEV database record
          storyInput, // ✅ Extra copy to ensure visibility
          payload: storyInput, // ✅ Multiple keys for frontend compatibility
          ...(coachFeedback?.debugInfo || {})
        },
      });
    } catch (error) {
      console.error("Error in USQI feedback:", error);
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Consent versions
  app.get("/api/consent/active", async (req, res) => {
    try {
      const version = await storage.getActiveConsentVersion();
      if (!version) {
        return res.status(404).json({ message: "No active consent version found" });
      }
      res.json(version);
    } catch (error) {
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Statistics and analytics
  app.get("/api/sessions/:sessionId/statistics", async (req, res) => {
    try {
      const stats = await storage.getSessionStatistics(req.params.sessionId);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get("/api/admin/statistics", async (req, res) => {
    try {
      const stats = await storage.getAdminStatistics();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Development utilities
  app.delete("/api/dev/clear-tables", async (req, res) => {
    try {
      // Allow in development mode, when NODE_ENV is not set, or when explicitly enabled
      const isDevelopment = process.env.NODE_ENV === "development" || !process.env.NODE_ENV;
      const allowDevEndpoints = process.env.ALLOW_DEV_ENDPOINTS === "true";
      
      if (!isDevelopment && !allowDevEndpoints) {
        return res.status(403).json({ message: "This endpoint is only available in development mode" });
      }
      
      await storage.clearAllTables();
      res.json({ message: "All database tables cleared successfully" });
    } catch (error) {
      console.error("Error clearing database tables:", error);
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get("/api/dev/sessions", async (req, res) => {
    try {
      // Allow in development mode, when NODE_ENV is not set, or when explicitly enabled
      const isDevelopment = process.env.NODE_ENV === "development" || !process.env.NODE_ENV;
      const allowDevEndpoints = process.env.ALLOW_DEV_ENDPOINTS === "true";
      
      if (!isDevelopment && !allowDevEndpoints) {
        return res.status(403).json({ message: "This endpoint is only available in development mode" });
      }
      
      const sessions = await storage.getAllSessions();
      res.json(sessions);
    } catch (error) {
      console.error("Error retrieving sessions:", error);
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.patch("/api/dev/sessions/:sessionId/fast-forward", async (req, res) => {
    try {
      // Allow in development mode, when NODE_ENV is not set, or when explicitly enabled
      const isDevelopment = process.env.NODE_ENV === "development" || !process.env.NODE_ENV;
      const allowDevEndpoints = process.env.ALLOW_DEV_ENDPOINTS === "true";
      
      if (!isDevelopment && !allowDevEndpoints) {
        return res.status(403).json({ message: "This endpoint is only available in development mode" });
      }
      
      const session = await storage.getSession(req.params.sessionId);
      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }
      
      // Fast forward to 11 minutes remaining (19 minutes elapsed)
      const newStartTime = new Date(Date.now() - 19 * 60 * 1000);
      
      const updatedSession = await storage.updateSession(req.params.sessionId, {
        activityStartTime: newStartTime
      });
      
      // Log the fast-forward event
      await storage.logEvent({
        sessionId: req.params.sessionId,
        eventType: "dev_activity_fast_forwarded",
        eventData: { 
          originalStartTime: session.activityStartTime || null,
          newStartTime,
          minutesRemaining: 11,
          autoStarted: !session.activityStartTime
        },
      });
      
      res.json(updatedSession);
    } catch (error) {
      console.error("Error fast-forwarding activity timer:", error);
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Events logging
  app.post("/api/sessions/:sessionId/events", async (req, res) => {
    try {
      const eventData = insertSessionEventSchema.parse({
        ...req.body,
        sessionId: req.params.sessionId,
      });

      const event = await storage.logEvent(eventData);
      res.json(event);
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Export endpoints
  app.get("/api/sessions/:sessionId/export/csv", async (req, res) => {
    try {
      const stats = await storage.getSessionStatistics(req.params.sessionId);
      
      // Generate CSV data
      const csvData = generateCSVExport(stats);
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="session-${req.params.sessionId}-data.csv"`);
      res.send(csvData);
    } catch (error) {
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get("/api/sessions/:sessionId/export/pdf", async (req, res) => {
    try {
      const stats = await storage.getSessionStatistics(req.params.sessionId);
      
      // Generate PDF
      const pdfBuffer = await generatePDFExport(stats);
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="session-${req.params.sessionId}-report.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating PDF:", error);
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get("/api/admin/export/csv", async (req, res) => {
    try {
      // This would export anonymized data for all sessions
      const stats = await storage.getAdminStatistics();
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="research-data-export.csv"');
      res.send("Administrative export not implemented yet");
    } catch (error) {
      res.status(500).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

function generateCSVExport(stats: any): string {
  const escapeCSV = (str: any): string => {
    if (str === null || str === undefined) return '';
    const s = String(str);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines: string[] = [];
  
  // Session metadata
  lines.push('=== DATOS DE SESIÓN ===');
  lines.push('session_id,nombre,edad,genero,duracion_actividad_min,fecha_creacion');
  lines.push([
    stats.session.id,
    escapeCSV(stats.session.name),
    stats.session.age,
    escapeCSV(stats.session.gender),
    stats.session.activityDuration,
    stats.session.createdAt
  ].join(','));
  lines.push('');

  // RSLQ Scores
  lines.push('=== PUNTUACIONES RSLQ ===');
  lines.push('estrategias_conductuales,recompensas_naturales,pensamiento_constructivo,total_rslq');
  lines.push([
    stats.rslqScore?.behavioralStrategies || 0,
    stats.rslqScore?.naturalRewards || 0,
    stats.rslqScore?.constructiveThinking || 0,
    stats.rslqScore?.totalScore || 0
  ].join(','));
  lines.push('');

  // Story versions with detailed data
  lines.push('=== HISTORIAS Y VERSIONES ===');
  lines.push('historia_num,version_num,como,quiero,para,criterios_aceptacion,usqi_score,deqm_score,cfqm_score,tiempo_segundos,flags,feedback_summary,coach_message,coach_rationale');
  
  stats.storyVersions.forEach((sv: any) => {
    const story = sv.story;
    sv.versions.forEach((version: any) => {
      const usqiReport = version.usqiReport || {};
      const coachFeedback = version.coachFeedback || {};
      
      lines.push([
        story.storyNumber,
        version.versionNumber,
        escapeCSV(version.como),
        escapeCSV(version.quiero),
        escapeCSV(version.para),
        escapeCSV(version.criteriosAceptacion),
        version.usqiScore || 0,
        version.deqmScore || 0,
        version.cfqmScore || 0,
        version.timeSpent || 0,
        escapeCSV(JSON.stringify(version.usqiFlags || [])),
        escapeCSV(usqiReport.feedback?.summary || ''),
        escapeCSV(coachFeedback.message || ''),
        escapeCSV(coachFeedback.rationale || '')
      ].join(','));
    });
  });
  lines.push('');

  // Summary statistics
  lines.push('=== RESUMEN ESTADÍSTICO ===');
  lines.push('total_historias,promedio_usqi,mejora_total,tiempo_promedio_seg');
  const allVersions = stats.storyVersions.flatMap((sv: any) => sv.versions);
  const scores = allVersions.map((v: any) => v.usqiScore).filter((s: any) => typeof s === 'number');
  const avgQuality = scores.length > 0 ? scores.reduce((sum: number, s: number) => sum + s, 0) / scores.length : 0;
  
  const improvements = stats.storyVersions.map((sv: any) => {
    const versions = sv.versions;
    if (versions.length < 2) return 0;
    return (versions[versions.length - 1].usqiScore || 0) - (versions[0].usqiScore || 0);
  });
  const totalImprovement = improvements.reduce((sum: number, imp: number) => sum + imp, 0);
  
  const avgTime = allVersions.length > 0 ? 
    allVersions.reduce((sum: number, v: any) => sum + (v.timeSpent || 0), 0) / allVersions.length : 0;
  
  lines.push([
    stats.stories.length,
    avgQuality.toFixed(4),
    totalImprovement.toFixed(4),
    avgTime.toFixed(2)
  ].join(','));

  return lines.join('\n');
}

function calculateAverageQuality(storyVersions: any[]): number {
  const allVersions = storyVersions.flatMap((sv: any) => sv.versions);
  const scores = allVersions.map((v: any) => v.usqiScore).filter(Boolean);
  return scores.length > 0 ? scores.reduce((sum: number, score: number) => sum + score, 0) / scores.length : 0;
}

function generatePDFExport(stats: any): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Title
      doc.fontSize(24).font('Helvetica-Bold').text('Reporte de Actividad - Historias de Usuario', { align: 'center' });
      doc.moveDown();
      
      // Session Information
      doc.fontSize(16).font('Helvetica-Bold').text('Datos de Sesión', { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(12).font('Helvetica');
      doc.text(`Participante: ${stats.session.name}`);
      doc.text(`Edad: ${stats.session.age}`);
      doc.text(`Género: ${stats.session.gender}`);
      doc.text(`Duración de actividad: ${stats.session.activityDuration} minutos`);
      doc.text(`Fecha: ${new Date(stats.session.createdAt).toLocaleDateString('es-ES')}`);
      doc.moveDown(2);

      // RSLQ Scores
      doc.fontSize(16).font('Helvetica-Bold').text('Puntuaciones RSLQ', { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(12).font('Helvetica');
      doc.text(`Estrategias Conductuales: ${(stats.rslqScore?.behavioralStrategies || 0).toFixed(2)} / 5.0`);
      doc.text(`Recompensas Naturales: ${(stats.rslqScore?.naturalRewards || 0).toFixed(2)} / 5.0`);
      doc.text(`Pensamiento Constructivo: ${(stats.rslqScore?.constructiveThinking || 0).toFixed(2)} / 5.0`);
      doc.font('Helvetica-Bold').text(`Total RSLQ: ${(stats.rslqScore?.totalScore || 0).toFixed(2)} / 5.0`);
      doc.moveDown(2);

      // Summary Statistics
      const allVersions = stats.storyVersions.flatMap((sv: any) => sv.versions);
      const scores = allVersions.map((v: any) => v.usqiScore).filter((s: any) => typeof s === 'number');
      const avgQuality = scores.length > 0 ? scores.reduce((sum: number, s: number) => sum + s, 0) / scores.length : 0;
      
      const improvements = stats.storyVersions.map((sv: any) => {
        const versions = sv.versions;
        if (versions.length < 2) return 0;
        return (versions[versions.length - 1].usqiScore || 0) - (versions[0].usqiScore || 0);
      });
      const totalImprovement = improvements.reduce((sum: number, imp: number) => sum + imp, 0);

      doc.fontSize(16).font('Helvetica-Bold').text('Resumen de Desempeño', { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(12).font('Helvetica');
      doc.text(`Total de Historias Creadas: ${stats.stories.length}`);
      doc.text(`Calidad Promedio (USQI): ${(avgQuality * 100).toFixed(1)}`);
      doc.text(`Mejora Total: +${(totalImprovement * 100).toFixed(1)}`);
      doc.moveDown(2);

      // Stories Detail
      doc.fontSize(16).font('Helvetica-Bold').text('Detalle de Historias', { underline: true });
      doc.moveDown(0.5);

      stats.storyVersions.forEach((sv: any, index: number) => {
        const story = sv.story;
        const versions = sv.versions;
        const initialScore = versions[0]?.usqiScore || 0;
        const finalScore = versions[versions.length - 1]?.usqiScore || 0;
        const improvement = finalScore - initialScore;
        
        // Check if we need a new page
        if (doc.y > 650) {
          doc.addPage();
        }

        doc.fontSize(14).font('Helvetica-Bold').text(`Historia #${story.storyNumber}`, { underline: true });
        doc.moveDown(0.3);
        doc.fontSize(11).font('Helvetica');
        doc.text(`Como: ${story.como}`, { indent: 10 });
        doc.text(`Quiero: ${story.quiero}`, { indent: 10 });
        doc.text(`Para: ${story.para}`, { indent: 10 });
        doc.moveDown(0.3);
        doc.text(`Puntuación Inicial: ${(initialScore * 100).toFixed(0)}`);
        doc.text(`Puntuación Final: ${(finalScore * 100).toFixed(0)}`);
        doc.text(`Mejora: +${(improvement * 100).toFixed(0)}`);
        doc.text(`Iteraciones: ${versions.length}`);
        
        // Latest version criteria
        const latestVersion = versions[versions.length - 1];
        if (latestVersion.criteriosAceptacion) {
          doc.moveDown(0.3);
          doc.fontSize(10).font('Helvetica-Oblique');
          const criteriaLines = latestVersion.criteriosAceptacion.split('\n').slice(0, 6); // Limit lines
          doc.text(`Criterios de Aceptación (última versión):`, { indent: 10 });
          criteriaLines.forEach((line: string) => {
            if (line.trim()) {
              doc.text(line.trim(), { indent: 20 });
            }
          });
        }
        
        doc.moveDown(1);
      });

      // Quality Distribution
      if (doc.y > 500) {
        doc.addPage();
      }
      doc.fontSize(16).font('Helvetica-Bold').text('Distribución de Calidad', { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(12).font('Helvetica');
      
      const ranges = [
        { range: "90-100", count: scores.filter((s: number) => s * 100 >= 90).length },
        { range: "80-89", count: scores.filter((s: number) => s * 100 >= 80 && s * 100 < 90).length },
        { range: "70-79", count: scores.filter((s: number) => s * 100 >= 70 && s * 100 < 80).length },
        { range: "60-69", count: scores.filter((s: number) => s * 100 >= 60 && s * 100 < 70).length },
      ];
      
      ranges.forEach(({ range, count }) => {
        doc.text(`${range}: ${count} historia${count !== 1 ? 's' : ''}`);
      });

      doc.moveDown(2);
      doc.fontSize(10).font('Helvetica-Oblique').text('Generado automáticamente por el sistema de evaluación USQI', { align: 'center' });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}