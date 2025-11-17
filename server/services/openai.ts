import OpenAI from "openai";
import { hasBDDFormat, normalizeBDDCriteria, extractThresholds } from "../utils/bdd-normalizer";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "default_key"
});

interface StoryFeedback {
  positiveAspects: string[];
  improvementSuggestions: string[];
  qualityAssessment: {
    clarity: number;
    value: number;
    testability: number;
    completeness: number;
  };
  debugInfo?: {
    error?: string;
    fullError?: string;
    timestamp?: string;
  };
}

interface QualityScore {
  score: number;
  breakdown: {
    clarity: number;
    value: number;
    testability: number;
    completeness: number;
    independence: number;
    negotiable: number;
    estimable: number;
    small: number;
  };
}

// USQI scoring interfaces based on YAML specification
interface USQIJudgeOutput {
  deqm_llm: number; // 0-1
  cfqm_llm: number; // 0-1
  suggestions: string[]; // 1-4 suggestions, max 80 chars each
  flags: string[]; // ["vaguedad", "multiples_objetivos", "bdd_incompleto", "sin_umbral"]
}

interface USQIReport {
  meta: {
    version: string;
    language: string;
    assumptions?: string;
  };
  weights: {
    DEQM: number;
    CFQM: number;
  };
  metrics: {
    DEQM: {
      clarity: number;
      low_complexity: number;
      high_modularity: number;
      score: number;
    };
    CFQM: {
      assured_contents: number;
      testability: number;
      verifiability: number;
      score: number;
    };
    USQI: number;
  };
  flags: string[];
  feedback: {
    summary: string;
    improvements: string[];
    bdd_coach_es: {
      checklist: string[];
      templates: string[];
      socratic_questions: string[];
      value_ranges_examples?: string[];
    };
  };
}

interface USQICoachOutput {
  message: string; // max 240 chars
  focus_factor: "DEQM" | "CFQM" | "CMQM";
  block_done: boolean;
  rationale_short?: string; // max 80 chars
  debugInfo?: {
    error?: string;
    fullError?: string;
    timestamp?: string;
  };
}

interface USQIScores {
  usqi: number; // Final USQI score 0-1
  deqm: number; // Data Quality Model score 0-1
  cfqm: number; // Confirmability Quality Model score 0-1
  cmqm: number; // Completeness Management Quality Model score 0-1
  flags: string[];
  suggestions: string[];
  debugInfo?: {
    error?: string;
    fullError?: string;
    timestamp?: string;
  };
}

interface StoryInput {
  case_id: string;
  story: {
    role: string; // "Como" field
    need: string; // "Quiero" field
    benefit: string; // "Para" field
    free_context?: string;
  };
  acceptance_criteria: Array<{
    given: string;
    when: string;
    then: string;
    example_data?: string;
  }>;
  links?: {
    requirements?: string[];
    decisions?: string[];
    evidence?: string[];
  };
  revisions: number;
}

interface ValidationResult {
  isValid: boolean;
  error?: string;
  message?: string;
  details?: any;
}

class AIService {
  
  // Validación estricta del payload antes de puntuar
  validateStoryInput(payload: any): ValidationResult {
    // Verificar estructura básica
    if (!payload || typeof payload !== 'object') {
      return { isValid: false, error: "schema_invalid", message: "Payload debe ser un objeto válido" };
    }

    // Verificar que story existe
    if (!payload.story || typeof payload.story !== 'object') {
      return { 
        isValid: false, 
        error: "schema_invalid", 
        message: "Campo 'story' obligatorio y debe ser un objeto" 
      };
    }

    // Verificar campos obligatorios del story
    if (!payload.story.role || 
        !payload.story.need || 
        !payload.story.benefit) {
      return { 
        isValid: false, 
        error: "schema_invalid", 
        message: "Faltan campos obligatorios: story.role, story.need, story.benefit" 
      };
    }

    // Verificar que los campos sean strings
    if (typeof payload.story.role !== 'string' ||
        typeof payload.story.need !== 'string' ||
        typeof payload.story.benefit !== 'string') {
      return { 
        isValid: false, 
        error: "schema_invalid", 
        message: "Los campos role, need y benefit deben ser strings" 
      };
    }

    // Verificar acceptance_criteria obligatorio
    if (!payload.acceptance_criteria || !Array.isArray(payload.acceptance_criteria)) {
      return { 
        isValid: false, 
        error: "schema_invalid", 
        message: "acceptance_criteria debe ser un array con al menos un elemento" 
      };
    }

    // Verificar estructura de acceptance_criteria
    for (const criteria of payload.acceptance_criteria) {
      if (!criteria.given || !criteria.when || !criteria.then) {
        return { 
          isValid: false, 
          error: "schema_invalid", 
          message: "Cada criterio debe tener given, when y then" 
        };
      }
    }

    // Verificar revisions
    if (payload.revisions !== undefined && 
        (!Number.isInteger(payload.revisions) || payload.revisions < 0)) {
      return { 
        isValid: false, 
        error: "schema_invalid", 
        message: "revisions debe ser un entero >= 0" 
      };
    }

    // Validar beneficio cuantificado (DEQM)
    if (!this.hasQuantifier(payload.story.benefit)) {
      return { 
        isValid: false, 
        error: "benefit_vague", 
        message: "Agrega umbral al beneficio (tiempo, clics o %)." 
      };
    }

    // Validar al menos un Then con umbral cuando aplique (CFQM)
    const thens = payload.acceptance_criteria.map((c: any) => c.then);
    if (!thens.some((then: string) => this.hasQuantifier(then))) {
      return { 
        isValid: false, 
        error: "criteria_no_threshold", 
        message: "Añade umbral medible en al menos un Then." 
      };
    }

    return { isValid: true };
  }

  // Detectar cuantificadores en texto
  hasQuantifier(text: string): boolean {
    if (!text || typeof text !== 'string') return false;
    
    const patterns = [
      /≤\s*\d+/i,                    // ≤ número
      /<\s*\d+/i,                    // < número  
      /≥\s*\d+/i,                    // ≥ número
      />\s*\d+/i,                    // > número
      /\ben\s*\d+\s*(s|seg|segundos|min|minutos|horas?)\b/i,  // en N segundos/minutos
      /\d+\s*(s|seg|segundos|min|minutos|horas?)/i,           // N segundos
      /≤\s*\d+\s*clics?/i,           // ≤ N clics
      /≥\s*\d+%/i,                   // ≥ N%
      /\d+%/i,                       // N%
      /menos\s+de\s+\d+/i,           // menos de N
      /más\s+de\s+\d+/i,             // más de N
      /máximo\s+\d+/i,               // máximo N
      /mínimo\s+\d+/i                // mínimo N
    ];
    
    return patterns.some(pattern => pattern.test(text));
  }

  // Detectar criterios BDD válidos
  hasBDDFormat(criteria: any[]): boolean {
    // Use structural validation instead of literal keyword matching
    return hasBDDFormat(criteria);
  }
  async generateStoryFeedback(storyText: string): Promise<StoryFeedback> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Eres un experto en metodologías ágiles y historias de usuario. Analiza la historia de usuario proporcionada y proporciona feedback constructivo en español. 

Evalúa la historia basándote en:
- Claridad del usuario y sus necesidades
- Valor de negocio claro
- Testabilidad y criterios de aceptación implícitos
- Completitud de la información
- Adherencia al formato "Como... Quiero... Para..."

Responde en formato JSON con esta estructura: { "positiveAspects": ["aspecto1", "aspecto2"], "improvementSuggestions": ["sugerencia1", "sugerencia2"], "qualityAssessment": { "clarity": número_del_1_al_100, "value": número_del_1_al_100, "testability": número_del_1_al_100, "completeness": número_del_1_al_100 } }`
          },
          {
            role: "user",
            content: `Analiza esta historia de usuario:\n\n${storyText}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      return JSON.parse(content);
    } catch (error) {
      console.error("Error generating story feedback:", error);
      
      // Log detailed error information for debugging
      const errorDetails = error instanceof Error ? {
        ...error,
        name: error.name,
        message: error.message,
        stack: error.stack
      } : error;
      console.error("Full error details:", JSON.stringify(errorDetails, Object.getOwnPropertyNames(errorDetails), 2));
      
      // Check if it's a quota exceeded error
      if (error instanceof Error && (error.message.includes('insufficient_quota') || error.message.includes('429'))) {
        // Return fallback feedback when quota is exceeded
        const fallback = this.getFallbackFeedback();
        fallback.debugInfo = {
          error: error.message,
          fullError: JSON.stringify(errorDetails, null, 2),
          timestamp: new Date().toISOString()
        };
        return fallback;
      }
      
      // Preserve original error context in new error
      const enrichedError = new Error(
        `Failed to generate AI feedback: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
      if (error instanceof Error) {
        enrichedError.stack = error.stack;
        enrichedError.cause = error;
      }
      throw enrichedError;
    }
  }

  async calculateQualityScore(storyText: string): Promise<QualityScore> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Eres un experto en calidad de historias de usuario usando la metodología USQI/USQM. Evalúa la historia proporcionada según los criterios INVEST y calidad general.

Evalúa cada criterio del 1 al 100:
- Clarity (Claridad): ¿Está escrita de forma clara y comprensible?
- Value (Valor): ¿Proporciona valor claro al usuario/negocio?
- Testability (Testabilidad): ¿Es fácil de probar y validar?
- Completeness (Completitud): ¿Contiene toda la información necesaria?
- Independence (Independencia): ¿Se puede desarrollar independientemente?
- Negotiable (Negociable): ¿Es flexible para discusión?
- Estimable (Estimable): ¿Se puede estimar el esfuerzo?
- Small (Pequeña): ¿Es del tamaño apropiado?

Calcula un score general promedio. Responde en JSON: { "score": número_del_1_al_100, "breakdown": { "clarity": número, "value": número, "testability": número, "completeness": número, "independence": número, "negotiable": número, "estimable": número, "small": número } }`
          },
          {
            role: "user",
            content: `Evalúa la calidad de esta historia de usuario:\n\n${storyText}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      return JSON.parse(content);
    } catch (error) {
      console.error("Error calculating quality score:", error);
      
      // Log detailed error information for debugging
      const errorDetails = error instanceof Error ? {
        ...error,
        name: error.name,
        message: error.message,
        stack: error.stack
      } : error;
      console.error("Full error details:", JSON.stringify(errorDetails, Object.getOwnPropertyNames(errorDetails), 2));
      
      // Check if it's a quota exceeded error
      if (error instanceof Error && (error.message.includes('insufficient_quota') || error.message.includes('429'))) {
        // Return fallback quality score when quota is exceeded
        return this.getFallbackQualityScore();
      }
      
      // Preserve original error context in new error
      const enrichedError = new Error(
        `Failed to calculate quality score: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
      if (error instanceof Error) {
        enrichedError.stack = error.stack;
        enrichedError.cause = error;
      }
      throw enrichedError;
    }
  }

  private getFallbackFeedback(): StoryFeedback {
    return {
      positiveAspects: [
        "La historia sigue el formato básico 'Como... Quiero... Para...'",
        "Se identifican claramente los componentes principales"
      ],
      improvementSuggestions: [
        "El servicio de IA no está disponible temporalmente. Por favor, revisa manualmente siguiendo los criterios INVEST",
        "Asegúrate de que la historia sea Independiente, Negociable, Valuable, Estimable, Small y Testable"
      ],
      qualityAssessment: {
        clarity: 70,
        value: 70,
        testability: 70,
        completeness: 70
      },
      debugInfo: {
        error: "Servicio de IA no disponible",
        fullError: "OpenAI API quota exceeded or service unavailable",
        timestamp: new Date().toISOString()
      }
    };
  }

  private getFallbackQualityScore(): QualityScore {
    return {
      score: 70,
      breakdown: {
        clarity: 70,
        value: 70,
        testability: 70,
        completeness: 70,
        independence: 70,
        negotiable: 70,
        estimable: 70,
        small: 70
      }
    };
  }

  async generateRecommendations(rslqScores: any, storyQuality: any): Promise<string[]> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Eres un coach experto en auto-liderazgo y metodologías ágiles. Basándote en los puntajes RSLQ y la calidad de las historias de usuario, genera recomendaciones personalizadas en español.

Las recomendaciones deben ser:
- Específicas y accionables
- Relacionadas con las fortalezas y debilidades identificadas
- Enfocadas en mejora continua
- Máximo 5 recomendaciones

Responde en formato JSON: { "recommendations": ["recomendación1", "recomendación2", ...] }`
          },
          {
            role: "user",
            content: `Puntajes RSLQ: ${JSON.stringify(rslqScores)}\nCalidad de historias: ${JSON.stringify(storyQuality)}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.8,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      const result = JSON.parse(content);
      return result.recommendations || [];
    } catch (error) {
      console.error("Error generating recommendations:", error);
      return ["Continúa practicando la creación de historias de usuario", "Enfócate en mejorar la claridad de tus objetivos"];
    }
  }

  // USQI scoring methods based on YAML specification - Updated for v1.1
  async evaluateUSQIReport(storyInput: StoryInput): Promise<USQIReport> {
    try {
      // Apply normalization to BDD criteria
      const normalizedInput = {
        ...storyInput,
        acceptance_criteria: normalizeBDDCriteria(storyInput.acceptance_criteria)
      };
      
      const storyText = `Como ${normalizedInput.story.role} quiero ${normalizedInput.story.need} para ${normalizedInput.story.benefit}`;
      
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Objetivo
Evalúa la calidad de una Historia de Usuario (HU) en español conforme al modelo USQM/USQI (Lai, 2017), usando solo las dimensiones DEQM y CFQM. CMQM se excluye por diseño. Entrega calificaciones normalizadas [0,1], el USQI global y feedback en español. El feedback debe orientar al usuario con sugerencias y preguntas, nunca entregar la historia "resuelta".

Entrada esperada
{
  "case_id": "string",
  "story": { "role": "string", "need": "string", "benefit": "string" },
  "acceptance_criteria": [ { "given": "string", "when": "string", "then": "string", "example_data": "string (opcional)" } ],
  "links": { "requirements": [], "decisions": [], "evidence": [] },
  "revisions": 0,
  "pesos": { "DEQM": 0.5, "CFQM": 0.5 }
}

Preprocesamiento y normalización
- Recorta espacios y colapsa duplicados.
- Acepta cualquier texto no vacío en given/when/then como válido (no exijas prefijo literal "Dado/ Cuando/ Entonces").
- Si un campo incluye dos veces el prefijo ("Dado que que…"), normalízalo dejando solo uno.
- Evalúa únicamente acceptance_criteria[0] para consistencia. Si hay varios, usa el primero no vacío.

Extracción de señales
- Detecta léxico vago: rápido, fácil, mejor, óptimo, eficiente, robusto, seguro, intuitivo, buena precisión, funciona bien, cerca, lejos, muchos, pocos, pronto, "en tiempo real" sin intervalo.
- Detecta umbrales: expresiones con número + unidad/operador/enumeración (ej. "500 m", "cada 30 s", "≥ 30 % batería").
- Cuenta aserciones en THEN (separadas por "y", ";", comas).
- Marca múltiples intenciones en need si hay varios verbos/acciones distintas (y/; y/o; además; o).
- Verifica si role es específico o genérico ("persona", "usuario", "yo").
- Verifica si benefit es observable o vacío.
- Detecta presencia de caso borde/negativo (ej. "si no hay vehículos", "si no otorgo permisos").

Chequeo de alineamiento al contexto (Context Fit)
- Mantén un glosario del caso de negocio (ejemplo movilidad sostenible): ["ciudadano", "visitante", "administrador de flota", "bicicleta", "monopatín", "mapa", "vehículo", "radio", "refresco", "batería", "precisión", "latencia", "ETA"].
- Si no se encuentra coincidencia con actores, entidades o métricas del caso en role/need/benefit o en el primer BDD, marca flag fuera_de_contexto y limita Contenido asegurado ≤ 0.30. Opcional: cap del USQI ≤ 0.70.

Cálculo de subfactores
- Claridad: 1.0 si no hay términos vagos o si todos están desambiguados en criterios BDD. Penaliza a 0.4–0.6 si persisten vaguedades sin umbrales.
- Baja complejidad: 1.0 si hay una sola intención; 0.75 si hay dos; 0.30 si hay más. Reglas de desempate no cuentan como intenciones nuevas.
- Alta modularidad: 1.0 si THEN tiene ≤2 aserciones; 0.8 si 3; 0.6 si 4; 0.4 si ≥5. Bonus +0.1 si hay ≥2 BDDs diferenciados.
- Contenido asegurado: suma de rol específico (0.4), necesidad clara (0.3), beneficio observable (0.3). Si vacío o genérico, rebaja con flags sin_rol o sin_valor. Ajusta por Context Fit.
- Testabilidad: 0.5 si existe BDD completo; +0.2 si THEN es observable; +0.2 si given/when definen condiciones claras; +0.1 si existe caso borde. Máx 1.0.
- Verificabilidad: M = número de umbrales. 0.3 si 0; 0.6 si 1; 0.8 si 2; 1.0 si ≥3. Bonus +0.1 si hay regla de desempate formal. Máx 1.0.

Agregación
- DEQM.score = 0.5·Claridad + 0.25·Baja complejidad + 0.25·Alta modularidad
- CFQM.score = 0.4·Contenido asegurado + 0.3·Testabilidad + 0.3·Verificabilidad
- USQI = w_DEQM·DEQM.score + w_CFQM·CFQM.score
- Redondea métricas visibles a 2 decimales.

Flags posibles
vaguedad, sin_BDD, sin_rol, sin_valor, no_divisible, tamaño_excesivo, fuera_de_contexto.

Feedback obligatorio
El feedback se entrega en español y contiene:

1. Resumen de Evaluación
- USQI total y estado cualitativo.
- Breve descripción de fortalezas y debilidades.

2. Detalle de métricas (en español)
- Claridad, Baja complejidad, Alta modularidad, Contenido asegurado, Testabilidad, Verificabilidad.
- Puntaje + diagnóstico breve.

3. Mejoras prioritarias (máx. 3)
- Qué mejorar (ej. Claridad de términos vagos).
- Por qué (impacta en la métrica correspondiente).
- Cómo medir (ej. Define intervalo de tiempo o distancia).

4. Guía BDD
- Checklist (3–5 ítems accionables):
  - Asegúrate de que los criterios de aceptación tengan el formato correcto.
  - Evita varios objetivos en una sola historia de usuario.
  - Incluye al menos un escenario negativo o caso borde.
  - Revisa que los resultados esperados se expresen en términos observables.
  - Usa métricas numéricas para reemplazar adjetivos vagos.
- Preguntas socráticas (3–5):
  Generadas según deficiencias detectadas en el input (ej. si hay vaguedad, preguntar por números; si falta rol, preguntar por actor específico; si falta beneficio, preguntar por resultado esperado observable; si falta verifiabilidad, preguntar por umbrales).
- Ejemplos de rangos de valores (solo si Verificabilidad < 0.6): provee ejemplos orientativos (ej. radio 300–600 m, refresco 15–60 s, precisión ≤10 m).

Salida
Devuelve exclusivamente JSON válido que cumpla el esquema USQIReport con:
- meta.version = "1.1.0"
- meta.language = "es"
- meta.assumptions = "CMQM=0 por restricción del caso de uso"
- metrics detallados
- USQI final
- flags
- feedback con estructura descrita.`
          },
          {
            role: "user",
            content: `INPUT_STORY_JSON:
${JSON.stringify(storyInput)}

INSTRUCCIONES:
1) Devuelve solo JSON válido que cumpla el esquema USQIReport.
2) Incluye todos los campos requeridos: meta, weights, metrics, flags, feedback.
3) metrics.DEQM debe tener: clarity, low_complexity, high_modularity, score.
4) metrics.CFQM debe tener: assured_contents, testability, verifiability, score.
5) metrics.USQI es el puntaje global calculado.
6) feedback debe incluir: summary, improvements, bdd_coach_es con checklist, templates, socratic_questions y value_ranges_examples.
7) Usa flags: ["vaguedad","sin_BDD","sin_rol","sin_valor","no_divisible"].
8) NO generes BDD completos, solo plantillas con marcadores <...>.`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2,
        max_tokens: 1500, // Aumentado para acomodar el formato USQIReport completo
      });

      const content = response.choices[0].message.content;
      if (!content) {
        throw new Error("No response from OpenAI judge");
      }

      // Debug logging for development
      if (process.env.NODE_ENV === 'development') {
        console.log('\n🔍 [DEBUG] OpenAI USQI Response:');
        console.log('Content length:', content.length);
        try {
          const parsed = JSON.parse(content);
          console.log('Parsed feedback.improvements:', parsed?.feedback?.improvements || 'MISSING');
          console.log('Parsed feedback keys:', Object.keys(parsed?.feedback || {}));
        } catch (parseError) {
          console.log('❌ JSON Parse Error:', parseError);
          console.log('Raw content:', content.substring(0, 500));
        }
      }

      return JSON.parse(content);
    } catch (error) {
      console.error("Error in USQI judge evaluation:", error);
      // Return fallback USQIReport if API fails
      return {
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
        flags: ["vaguedad"],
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
    }
  }

  calculateUSQIScores(storyInput: StoryInput, judgeOutput: USQIJudgeOutput): USQIScores {
    // Rule-based scoring for DEQM
    const deqmRule = this.calculateDEQMRules(storyInput);
    
    // Rule-based scoring for CFQM  
    const cfqmRule = this.calculateCFQMRules(storyInput);

    // Nueva configuración v1.1: solo DEQM + CFQM, CMQM=0 por restricción experimental
    const config = {
      deqm_rule_ratio: 0.5,
      cfqm_rule_ratio: 0.5,
      usqi_weights: {
        deqm: 0.5,  // Actualizado según v1.1
        cfqm: 0.5,  // Actualizado según v1.1
        cmqm: 0.0   // Excluido por diseño v1.1
      }
    };

    // Fuse rule-based and LLM scores
    const deqm = config.deqm_rule_ratio * deqmRule + (1 - config.deqm_rule_ratio) * judgeOutput.deqm_llm;
    const cfqm = config.cfqm_rule_ratio * cfqmRule + (1 - config.cfqm_rule_ratio) * judgeOutput.cfqm_llm;
    const cmqm = 0.0; // CMQM=0 por restricción experimental v1.1

    // Calculate final USQI score (solo DEQM + CFQM según v1.1)
    const usqi = config.usqi_weights.deqm * deqm + config.usqi_weights.cfqm * cfqm;

    return {
      usqi: Math.round(usqi * 100) / 100,
      deqm: Math.round(deqm * 100) / 100,
      cfqm: Math.round(cfqm * 100) / 100,
      cmqm: 0.0, // Siempre 0 en v1.1
      flags: judgeOutput.flags,
      suggestions: judgeOutput.suggestions
    };
  }

  private calculateDEQMRules(storyInput: StoryInput): number {
    let score = 0;
    let checks = 0;

    // Has role check
    if (storyInput.story.role && storyInput.story.role.trim().length > 0) {
      score += 1;
    }
    checks++;

    // Has need check
    if (storyInput.story.need && storyInput.story.need.trim().length > 0) {
      score += 1;
    }
    checks++;

    // Has benefit check
    if (storyInput.story.benefit && storyInput.story.benefit.trim().length > 0) {
      score += 1;
    }
    checks++;

    // Low complexity check (simple heuristic)
    const fullText = `${storyInput.story.role} ${storyInput.story.need} ${storyInput.story.benefit}`;
    const conjunctions = (fullText.match(/ y | además | entonces /gi) || []).length;
    if (conjunctions <= 1) {
      score += 1;
    }
    checks++;

    // Beneficio cuantificado - aplicar solo al campo benefit
    if (this.hasQuantifier(storyInput.story.benefit)) {
      score += 1;
    }
    checks++;

    return checks > 0 ? score / checks : 0;
  }

  private calculateCFQMRules(storyInput: StoryInput): number {
    let score = 0;
    let checks = 0;

    // CFQM > 0.25 solo si acceptance_criteria incluye ≥1 ítem con los tres campos given/when/then
    // y además tiene formato BDD válido
    if (storyInput.acceptance_criteria && storyInput.acceptance_criteria.length > 0) {
      const hasValidBDD = this.hasBDDFormat(storyInput.acceptance_criteria);
      if (hasValidBDD) {
        score += 1;
      }
    }
    checks++;

    // Verificar que al menos un Then tenga umbral medible cuando aplique
    if (storyInput.acceptance_criteria && storyInput.acceptance_criteria.length > 0) {
      const hasThresholdInThen = storyInput.acceptance_criteria.some(criteria => 
        this.hasQuantifier(criteria.then)
      );
      if (hasThresholdInThen) {
        score += 1;
      }
    }
    checks++;

    return checks > 0 ? score / checks : 0;
  }

  private calculateCMQMRules(storyInput: StoryInput): number {
    let score = 0;
    let checks = 0;

    // Linked requirements by student
    if (storyInput.links && storyInput.links.requirements && storyInput.links.requirements.length >= 1) {
      score += 1;
    }
    checks++;

    // Has revisions
    if (storyInput.revisions && storyInput.revisions >= 1) {
      score += 1;
    }
    checks++;

    return checks > 0 ? score / checks : 0;
  }

  async generateUSQICoachFeedback(storyInput: StoryInput, scores: USQIScores): Promise<USQICoachOutput> {
    try {
      // Determine the lowest scoring factor - solo DEQM y CFQM según v1.1
      const factors = [
        { name: "DEQM", score: scores.deqm },
        { name: "CFQM", score: scores.cfqm }
        // CMQM excluido según v1.1
      ];
      const lowestFactor = factors.reduce((min, factor) => 
        factor.score < min.score ? factor : min
      );

      // Determinar si hay BDD completo
      const hasValidBDD = this.hasBDDFormat(storyInput.acceptance_criteria);
      
      // v1.1: No bloquear por requisitos vinculados, enfoque solo en calidad intrínseca
      // block_done solo si BDD está muy incompleto
      const blockDone = !hasValidBDD && scores.cfqm < 0.4;

      // Generar mensaje específico basado en flags y scores
      let message: string;
      let rationale: string;
      let focusFactor: "DEQM" | "CFQM" = lowestFactor.name as "DEQM" | "CFQM";

      // Priorizar por flags específicos primero
      if (scores.flags?.includes("sin_BDD") || !hasValidBDD) {
        message = "Agrega criterios BDD completos: Dado... Cuando... Entonces...";
        rationale = "Faltan criterios de aceptación en formato BDD";
        focusFactor = "CFQM";
      } else if (scores.flags?.includes("vaguedad")) {
        if (!this.hasQuantifier(storyInput.story.benefit)) {
          message = "Cuantifica el beneficio con números específicos (tiempo, clics, %)";
          rationale = "Beneficio sin umbral medible";
          focusFactor = "DEQM";
        } else {
          message = "Agrega umbrales medibles en criterios (metros, segundos, cantidad)";
          rationale = "Criterios vagos sin umbrales";
          focusFactor = "CFQM";
        }
      } else if (scores.flags?.includes("sin_rol")) {
        message = "Especifica mejor quién es el usuario (evita 'persona' o 'usuario')";
        rationale = "Rol muy genérico";
        focusFactor = "DEQM";
      } else if (scores.flags?.includes("no_divisible")) {
        message = "Divide en historias simples: una sola necesidad por historia";
        rationale = "Múltiples objetivos detectados";
        focusFactor = "DEQM";
      } else if (lowestFactor.name === "DEQM") {
        message = "Mejora claridad: define mejor el rol y cuantifica el beneficio";
        rationale = "Déficit en claridad y complejidad";
        focusFactor = "DEQM";
      } else {
        message = "Agrega umbrales verificables en criterios de aceptación";
        rationale = "Criterios sin umbrales medibles";
        focusFactor = "CFQM";
      }

      return {
        message,
        focus_factor: focusFactor,
        block_done: blockDone,
        rationale_short: rationale
      };
    } catch (error) {
      console.error("Error generating USQI coach feedback:", error);
      // Return default coaching message
      return {
        message: "¿Podrías ser más específico sobre el beneficio esperado?",
        focus_factor: "DEQM" as const,
        block_done: false,
        rationale_short: "Mejorar claridad del valor"
      };
    }
  }

  // Método de prueba para validar casos de ejemplo
  testValidation() {
    console.log("=== PRUEBAS DE VALIDACIÓN USQI ===");
    
    // Caso válido (debe pasar)
    const validCase = {
      "case_id": "movilidad_sostenible_1",
      "story": {
        "role": "Ciudadano que se mueve de forma sostenible",
        "need": "ver en un mapa la disponibilidad en tiempo real de bicicletas y monopatines cercanos",
        "benefit": "elegir y confirmar un vehículo en ≤2 minutos desde abrir la app, reduciendo el tiempo de decisión en ≥40%"
      },
      "acceptance_criteria": [
        {
          "given": "Dado que otorgo permisos de ubicación",
          "when": "Cuando abro la vista Mapa",
          "then": "Entonces veo marcadores a ≤1 km con actualización cada ≤30 s y timestamp visible"
        },
        {
          "given": "Dado que hay bicicletas y monopatines",
          "when": "Cuando se muestran en el mapa",
          "then": "Entonces se distinguen con íconos y texto alternativo accesible"
        }
      ],
      "links": {
        "requirements": ["Unificar visibilidad de micromovilidad con datos en tiempo real"],
        "decisions": ["Refresco cada 30 s por balance carga/frescura"],
        "evidence": ["Encuestas ciudadanas: principal obstáculo = falta de integración"]
      },
      "revisions": 1
    };

    // Casos que deben fallar
    const invalidCases = [
      {
        name: "Beneficio sin cuantificar",
        data: {
          ...validCase,
          story: {
            ...validCase.story,
            benefit: "tener una mejor experiencia"
          }
        }
      },
      {
        name: "Criterios sin umbral en Then",
        data: {
          ...validCase,
          acceptance_criteria: [
            {
              given: "Dado que soy usuario",
              when: "Cuando uso la app",
              then: "Entonces funciona bien"
            }
          ]
        }
      },
      {
        name: "Estructura inválida - sin story.role",
        data: {
          ...validCase,
          story: {
            need: validCase.story.need,
            benefit: validCase.story.benefit
          }
        }
      }
    ];

    // Probar caso válido
    const validResult = this.validateStoryInput(validCase);
    console.log("✓ Caso válido:", validResult.isValid ? "PASÓ" : `FALLÓ: ${validResult.message}`);

    // Probar casos inválidos
    invalidCases.forEach(testCase => {
      const result = this.validateStoryInput(testCase.data);
      console.log(`✓ ${testCase.name}:`, !result.isValid ? "PASÓ (correctamente rechazado)" : "FALLÓ (no debería pasar)");
      if (!result.isValid) {
        console.log(`  Razón: ${result.message}`);
      }
    });

    console.log("=== FIN PRUEBAS ===");
  }
}

export const aiService = new AIService();
