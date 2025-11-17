import { 
  type Session, 
  type InsertSession,
  type RslqResponse,
  type InsertRslqResponse,
  type RslqScore,
  type UserStory,
  type InsertUserStory,
  type StoryVersion,
  type InsertStoryVersion,
  type SessionEvent,
  type InsertSessionEvent,
  type StoryAnalytics,
  type InsertStoryAnalytics,
  type ConsentVersion,
  type InsertConsentVersion,
  type DevOpenaiInput,
  type InsertDevOpenaiInput,
  type User,
  type InsertUser,
  type StorageInsertUserStory,
  type StorageInsertStoryVersion,
  sessions,
  rslqResponses,
  rslqScores,
  userStories,
  storyVersions,
  sessionEvents,
  storyAnalytics,
  consentVersions,
  devOpenaiInputs,
  users
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql } from "drizzle-orm";

export interface IStorage {
  // Legacy user methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Session management
  createSession(session: InsertSession): Promise<Session>;
  getSession(id: string): Promise<Session | undefined>;
  getAllSessions(): Promise<Session[]>;
  updateSession(id: string, updates: Partial<Session>): Promise<Session>;
  updateSessionConsent(id: string, version: string, accepted: boolean): Promise<Session>;

  // RSLQ responses
  saveRslqResponse(response: InsertRslqResponse): Promise<{ response: RslqResponse; isNew: boolean }>;
  getRslqResponses(sessionId: string): Promise<RslqResponse[]>;
  calculateRslqScores(sessionId: string): Promise<RslqScore>;

  // User stories
  createUserStory(story: StorageInsertUserStory): Promise<UserStory>;
  getUserStories(sessionId: string): Promise<UserStory[]>;
  getUserStory(storyId: string): Promise<UserStory | undefined>;
  updateUserStory(storyId: string, updates: Partial<UserStory>): Promise<UserStory>;

  // Story versions
  createStoryVersion(version: StorageInsertStoryVersion): Promise<StoryVersion>;
  getStoryVersions(storyId: string): Promise<StoryVersion[]>;
  getLatestStoryVersion(storyId: string): Promise<StoryVersion | undefined>;
  updateStoryVersion(versionId: string, updates: Partial<StoryVersion>): Promise<StoryVersion>;

  // Events
  logEvent(event: InsertSessionEvent): Promise<SessionEvent>;
  getSessionEvents(sessionId: string): Promise<SessionEvent[]>;

  // Story Analytics
  createStoryAnalytics(analytics: InsertStoryAnalytics): Promise<StoryAnalytics>;
  getStoryAnalytics(storyId: string): Promise<StoryAnalytics | undefined>;
  updateStoryAnalytics(id: string, updates: Partial<StoryAnalytics>): Promise<StoryAnalytics>;

  // Consent versions
  getActiveConsentVersion(): Promise<ConsentVersion | undefined>;
  createConsentVersion(version: InsertConsentVersion): Promise<ConsentVersion>;

  // DEV OpenAI tracking
  saveOpenaiInput(input: InsertDevOpenaiInput): Promise<DevOpenaiInput>;
  getOpenaiInputsByStory(storyId: string): Promise<DevOpenaiInput[]>;
  getOpenaiInputsBySession(sessionId: string): Promise<DevOpenaiInput[]>;

  // Analytics
  getSessionStatistics(sessionId: string): Promise<any>;
  getAdminStatistics(): Promise<any>;

  // Development utilities
  clearAllTables(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Legacy user methods
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  // Session management
  async createSession(session: InsertSession): Promise<Session> {
    const [newSession] = await db
      .insert(sessions)
      .values(session)
      .returning();
    return newSession;
  }

  async getSession(id: string): Promise<Session | undefined> {
    const [session] = await db.select().from(sessions).where(eq(sessions.id, id));
    return session || undefined;
  }

  async getAllSessions(): Promise<Session[]> {
    const allSessions = await db.select().from(sessions);
    return allSessions;
  }

  async updateSession(id: string, updates: Partial<Session>): Promise<Session> {
    const [session] = await db
      .update(sessions)
      .set(updates)
      .where(eq(sessions.id, id))
      .returning();
    return session;
  }

  async updateSessionConsent(id: string, version: string, accepted: boolean): Promise<Session> {
    const [session] = await db
      .update(sessions)
      .set({
        consentVersion: version,
        consentAccepted: accepted,
        consentTimestamp: new Date(),
      })
      .where(eq(sessions.id, id))
      .returning();
    return session;
  }

  // RSLQ responses  
  async saveRslqResponse(response: InsertRslqResponse): Promise<{ response: RslqResponse; isNew: boolean }> {
    // Check if response already exists for this session and item
    const [existing] = await db
      .select()
      .from(rslqResponses)
      .where(and(
        eq(rslqResponses.sessionId, response.sessionId),
        eq(rslqResponses.itemId, response.itemId)
      ));

    if (existing) {
      // Update existing response
      const [updated] = await db
        .update(rslqResponses)
        .set({
          value: response.value,
        })
        .where(eq(rslqResponses.id, existing.id))
        .returning();
      return { response: updated, isNew: false };
    } else {
      // Insert new response
      const [saved] = await db
        .insert(rslqResponses)
        .values(response)
        .returning();
      return { response: saved, isNew: true };
    }
  }

  async getRslqResponses(sessionId: string): Promise<RslqResponse[]> {
    return await db
      .select()
      .from(rslqResponses)
      .where(eq(rslqResponses.sessionId, sessionId));
  }

  async calculateRslqScores(sessionId: string): Promise<RslqScore> {
    const responses = await this.getRslqResponses(sessionId);
    
    // Calculate scores by dimension
    const behavioralResponses = responses.filter(r => r.dimension === 'behavioral');
    const naturalResponses = responses.filter(r => r.dimension === 'natural');
    const constructiveResponses = responses.filter(r => r.dimension === 'constructive');

    const behavioralScore = behavioralResponses.reduce((sum, r) => sum + r.value, 0) / behavioralResponses.length;
    const naturalScore = naturalResponses.reduce((sum, r) => sum + r.value, 0) / naturalResponses.length;
    const constructiveScore = constructiveResponses.reduce((sum, r) => sum + r.value, 0) / constructiveResponses.length;
    const totalScore = (behavioralScore + naturalScore + constructiveScore) / 3;

    const [score] = await db
      .insert(rslqScores)
      .values({
        sessionId,
        behavioralStrategies: behavioralScore,
        naturalRewards: naturalScore,
        constructiveThinking: constructiveScore,
        totalScore,
      })
      .returning();

    return score;
  }

  // User stories
  async createUserStory(story: StorageInsertUserStory): Promise<UserStory> {
    const [newStory] = await db
      .insert(userStories)
      .values(story)
      .returning();
    return newStory;
  }

  async getUserStories(sessionId: string): Promise<UserStory[]> {
    return await db
      .select()
      .from(userStories)
      .where(and(eq(userStories.sessionId, sessionId), eq(userStories.isActive, true)))
      .orderBy(userStories.storyNumber);
  }

  async getUserStory(storyId: string): Promise<UserStory | undefined> {
    const [story] = await db.select().from(userStories).where(eq(userStories.id, storyId));
    return story || undefined;
  }

  async updateUserStory(storyId: string, updates: Partial<UserStory>): Promise<UserStory> {
    const [story] = await db
      .update(userStories)
      .set(updates)
      .where(eq(userStories.id, storyId))
      .returning();
    return story;
  }

  // Story versions
  async createStoryVersion(version: StorageInsertStoryVersion): Promise<StoryVersion> {
    const [newVersion] = await db
      .insert(storyVersions)
      .values(version)
      .returning();
    return newVersion;
  }

  async getStoryVersions(storyId: string): Promise<StoryVersion[]> {
    return await db
      .select()
      .from(storyVersions)
      .where(eq(storyVersions.storyId, storyId))
      .orderBy(storyVersions.versionNumber);
  }

  async getLatestStoryVersion(storyId: string): Promise<StoryVersion | undefined> {
    const [version] = await db
      .select()
      .from(storyVersions)
      .where(eq(storyVersions.storyId, storyId))
      .orderBy(desc(storyVersions.versionNumber))
      .limit(1);
    return version || undefined;
  }

  async updateStoryVersion(versionId: string, updates: Partial<StoryVersion>): Promise<StoryVersion> {
    const [version] = await db
      .update(storyVersions)
      .set(updates)
      .where(eq(storyVersions.id, versionId))
      .returning();
    return version;
  }

  // Events
  async logEvent(event: InsertSessionEvent): Promise<SessionEvent> {
    const [logged] = await db
      .insert(sessionEvents)
      .values(event)
      .returning();
    return logged;
  }

  async getSessionEvents(sessionId: string): Promise<SessionEvent[]> {
    return await db
      .select()
      .from(sessionEvents)
      .where(eq(sessionEvents.sessionId, sessionId))
      .orderBy(sessionEvents.timestamp);
  }

  // Story Analytics
  async createStoryAnalytics(analytics: InsertStoryAnalytics): Promise<StoryAnalytics> {
    const [created] = await db
      .insert(storyAnalytics)
      .values(analytics)
      .returning();
    return created;
  }

  async getStoryAnalytics(storyId: string): Promise<StoryAnalytics | undefined> {
    const [analytics] = await db
      .select()
      .from(storyAnalytics)
      .where(eq(storyAnalytics.storyId, storyId))
      .limit(1);
    return analytics || undefined;
  }

  async updateStoryAnalytics(id: string, updates: Partial<StoryAnalytics>): Promise<StoryAnalytics> {
    const [updated] = await db
      .update(storyAnalytics)
      .set(updates)
      .where(eq(storyAnalytics.id, id))
      .returning();
    return updated;
  }

  async getAnalyticsBySession(sessionId: string): Promise<StoryAnalytics[]> {
    return await db
      .select()
      .from(storyAnalytics)
      .where(eq(storyAnalytics.sessionId, sessionId))
      .orderBy(storyAnalytics.createdAt);
  }

  // Consent versions
  async getActiveConsentVersion(): Promise<ConsentVersion | undefined> {
    const [version] = await db
      .select()
      .from(consentVersions)
      .where(eq(consentVersions.isActive, true))
      .orderBy(desc(consentVersions.createdAt))
      .limit(1);
    return version || undefined;
  }

  async createConsentVersion(version: InsertConsentVersion): Promise<ConsentVersion> {
    const [newVersion] = await db
      .insert(consentVersions)
      .values(version)
      .returning();
    return newVersion;
  }

  // Analytics
  async getSessionStatistics(sessionId: string): Promise<any> {
    const session = await this.getSession(sessionId);
    const stories = await this.getUserStories(sessionId);
    const rslqScore = await db
      .select()
      .from(rslqScores)
      .where(eq(rslqScores.sessionId, sessionId))
      .limit(1);

    const storyVersionsData = await Promise.all(
      stories.map(async (story) => {
        const versions = await this.getStoryVersions(story.id);
        return { story, versions };
      })
    );

    return {
      session,
      stories,
      rslqScore: rslqScore[0] || null,
      storyVersions: storyVersionsData,
    };
  }

  async getAdminStatistics(): Promise<any> {
    const totalSessions = await db
      .select({ count: sql<number>`count(*)` })
      .from(sessions);

    const completedSessions = await db
      .select({ count: sql<number>`count(*)` })
      .from(sessions)
      .where(eq(sessions.isActive, false));

    const activeSessions = await db
      .select({ count: sql<number>`count(*)` })
      .from(sessions)
      .where(eq(sessions.isActive, true));

    return {
      totalSessions: totalSessions[0].count,
      completedSessions: completedSessions[0].count,
      activeSessions: activeSessions[0].count,
    };
  }

  // DEV OpenAI tracking
  async saveOpenaiInput(input: InsertDevOpenaiInput): Promise<DevOpenaiInput> {
    const [saved] = await db
      .insert(devOpenaiInputs)
      .values(input)
      .returning();
    return saved;
  }

  async getOpenaiInputsByStory(storyId: string): Promise<DevOpenaiInput[]> {
    return await db
      .select()
      .from(devOpenaiInputs)
      .where(eq(devOpenaiInputs.storyId, storyId))
      .orderBy(desc(devOpenaiInputs.requestTimestamp));
  }

  async getOpenaiInputsBySession(sessionId: string): Promise<DevOpenaiInput[]> {
    return await db
      .select()
      .from(devOpenaiInputs)
      .where(eq(devOpenaiInputs.sessionId, sessionId))
      .orderBy(desc(devOpenaiInputs.requestTimestamp));
  }

  // Development utilities
  async clearAllTables(): Promise<void> {
    try {
      // Use raw SQL to clear tables to avoid WebSocket issues
      await db.execute(sql`TRUNCATE TABLE dev_openai_inputs RESTART IDENTITY CASCADE`);
      await db.execute(sql`TRUNCATE TABLE session_events RESTART IDENTITY CASCADE`);
      await db.execute(sql`TRUNCATE TABLE story_versions RESTART IDENTITY CASCADE`);
      await db.execute(sql`TRUNCATE TABLE story_analytics RESTART IDENTITY CASCADE`);
      await db.execute(sql`TRUNCATE TABLE user_stories RESTART IDENTITY CASCADE`);
      await db.execute(sql`TRUNCATE TABLE rslq_scores RESTART IDENTITY CASCADE`);
      await db.execute(sql`TRUNCATE TABLE rslq_responses RESTART IDENTITY CASCADE`);
      await db.execute(sql`TRUNCATE TABLE sessions RESTART IDENTITY CASCADE`);
      await db.execute(sql`TRUNCATE TABLE users RESTART IDENTITY CASCADE`);
      await db.execute(sql`TRUNCATE TABLE consent_versions RESTART IDENTITY CASCADE`);
      
      console.log("All database tables cleared successfully");
    } catch (error) {
      console.error("Error clearing database tables:", error);
      // Fallback to DELETE if TRUNCATE fails
      try {
        console.log("Trying fallback DELETE method...");
        await db.execute(sql`DELETE FROM session_events`);
        await db.execute(sql`DELETE FROM story_versions`);
        await db.execute(sql`DELETE FROM story_analytics`);
        await db.execute(sql`DELETE FROM user_stories`);
        await db.execute(sql`DELETE FROM rslq_scores`);
        await db.execute(sql`DELETE FROM rslq_responses`);
        await db.execute(sql`DELETE FROM sessions`);
        await db.execute(sql`DELETE FROM users`);
        await db.execute(sql`DELETE FROM consent_versions`);
        console.log("Tables cleared successfully using DELETE fallback");
      } catch (fallbackError) {
        console.error("Fallback DELETE also failed:", fallbackError);
        throw fallbackError;
      }
    }
  }
}

export const storage = new DatabaseStorage();
