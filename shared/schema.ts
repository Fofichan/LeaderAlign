import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, jsonb, boolean, real, uuid } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull(),
  age: integer("age").notNull(),
  gender: text("gender").notNull(),
  consentVersion: text("consent_version"),
  consentAccepted: boolean("consent_accepted").default(false),
  consentTimestamp: timestamp("consent_timestamp"),
  isActive: boolean("is_active").default(true),
  activityStartTime: timestamp("activity_start_time"),
  activityEndTime: timestamp("activity_end_time"),
  activityDuration: integer("activity_duration").default(30), // minutes
  createdAt: timestamp("created_at").default(sql`now()`),
});

export const rslqResponses = pgTable("rslq_responses", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: uuid("session_id").references(() => sessions.id).notNull(),
  itemId: text("item_id").notNull(),
  value: integer("value").notNull(),
  dimension: text("dimension").notNull(),
  subscale: text("subscale").notNull(),
  isInverted: boolean("is_inverted").default(false),
  createdAt: timestamp("created_at").default(sql`now()`),
});

export const rslqScores = pgTable("rslq_scores", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: uuid("session_id").references(() => sessions.id).notNull(),
  behavioralStrategies: real("behavioral_strategies"),
  naturalRewards: real("natural_rewards"),
  constructiveThinking: real("constructive_thinking"),
  totalScore: real("total_score"),
  version: text("version").default("1.0"),
  computedAt: timestamp("computed_at").default(sql`now()`),
});

export const userStories = pgTable("user_stories", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: uuid("session_id").references(() => sessions.id).notNull(),
  storyNumber: integer("story_number").notNull(),
  como: text("como").notNull(),
  quiero: text("quiero").notNull(),
  para: text("para").notNull(),
  criteriosAceptacion: text("criterios_aceptacion"),
  currentVersion: integer("current_version").default(1),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`now()`),
});

export const storyVersions = pgTable("story_versions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  storyId: uuid("story_id").references(() => userStories.id).notNull(),
  versionNumber: integer("version_number").notNull(),
  como: text("como").notNull(),
  quiero: text("quiero").notNull(),
  para: text("para").notNull(),
  criteriosAceptacion: text("criterios_aceptacion"),
  qualityScore: real("quality_score"),
  qualityBreakdown: jsonb("quality_breakdown"),
  aiFeedback: jsonb("ai_feedback"),
  aiModel: text("ai_model"),
  timeSpent: integer("time_spent"), // seconds
  // USQI scoring fields
  usqiScore: real("usqi_score"),
  deqmScore: real("deqm_score"),
  cfqmScore: real("cfqm_score"),
  cmqmScore: real("cmqm_score"),
  usqiFlags: jsonb("usqi_flags"), // ["vaguedad", "multiples_objetivos", etc.]
  usqiSuggestions: jsonb("usqi_suggestions"),
  usqiReport: jsonb("usqi_report"), // Complete USQI v1.1 report format
  coachFeedback: jsonb("coach_feedback"), // AI coach feedback
  createdAt: timestamp("created_at").default(sql`now()`),
});

// Individual story analytics table per user session
export const storyAnalytics = pgTable("story_analytics", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: uuid("session_id").references(() => sessions.id).notNull(),
  storyId: uuid("story_id").references(() => userStories.id).notNull(),
  storyText: text("story_text").notNull(), // Full concatenated story text
  sessionIdentifier: text("session_identifier").notNull(), // name + gender + UUID
  initialUsqiScore: real("initial_usqi_score"),
  finalUsqiScore: real("final_usqi_score"),
  iterationCount: integer("iteration_count").default(1),
  totalTimeSpent: integer("total_time_spent").default(0), // seconds
  improvementDelta: real("improvement_delta"), // final - initial USQI
  createdAt: timestamp("created_at").default(sql`now()`),
  updatedAt: timestamp("updated_at").default(sql`now()`),
});

export const sessionEvents = pgTable("session_events", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: uuid("session_id").references(() => sessions.id).notNull(),
  eventType: text("event_type").notNull(),
  eventData: jsonb("event_data"),
  timestamp: timestamp("timestamp").default(sql`now()`),
});

export const consentVersions = pgTable("consent_versions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  version: text("version").notNull(),
  content: text("content").notNull(),
  isActive: boolean("is_active").default(false),
  createdAt: timestamp("created_at").default(sql`now()`),
});

// DEV table to track all OpenAI inputs for debugging
export const devOpenaiInputs = pgTable("dev_openai_inputs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  storyId: uuid("story_id").references(() => userStories.id),
  sessionId: uuid("session_id").references(() => sessions.id),
  endpoint: text("endpoint").notNull(), // 'usqi-feedback', 'coach', etc
  inputPayload: jsonb("input_payload").notNull(),
  openaiResponse: jsonb("openai_response"),
  modelUsed: text("model_used"),
  requestTimestamp: timestamp("request_timestamp").default(sql`now()`),
  responseTimestamp: timestamp("response_timestamp"),
  processingTimeMs: integer("processing_time_ms"),
  userId: text("user_id"), // Anonymous session identifier
});

// Relations
export const sessionsRelations = relations(sessions, ({ many, one }) => ({
  rslqResponses: many(rslqResponses),
  rslqScores: one(rslqScores),
  userStories: many(userStories),
  storyAnalytics: many(storyAnalytics),
  sessionEvents: many(sessionEvents),
}));

export const rslqResponsesRelations = relations(rslqResponses, ({ one }) => ({
  session: one(sessions, { fields: [rslqResponses.sessionId], references: [sessions.id] }),
}));

export const rslqScoresRelations = relations(rslqScores, ({ one }) => ({
  session: one(sessions, { fields: [rslqScores.sessionId], references: [sessions.id] }),
}));

export const userStoriesRelations = relations(userStories, ({ one, many }) => ({
  session: one(sessions, { fields: [userStories.sessionId], references: [sessions.id] }),
  versions: many(storyVersions),
  analytics: one(storyAnalytics),
}));

export const storyVersionsRelations = relations(storyVersions, ({ one }) => ({
  story: one(userStories, { fields: [storyVersions.storyId], references: [userStories.id] }),
}));

export const storyAnalyticsRelations = relations(storyAnalytics, ({ one }) => ({
  session: one(sessions, { fields: [storyAnalytics.sessionId], references: [sessions.id] }),
  story: one(userStories, { fields: [storyAnalytics.storyId], references: [userStories.id] }),
}));

export const sessionEventsRelations = relations(sessionEvents, ({ one }) => ({
  session: one(sessions, { fields: [sessionEvents.sessionId], references: [sessions.id] }),
}));

// Insert schemas
export const insertSessionSchema = createInsertSchema(sessions).omit({
  id: true,
  createdAt: true,
});

export const insertRslqResponseSchema = createInsertSchema(rslqResponses).omit({
  id: true,
  createdAt: true,
});

// Extended schema for BDD criteria array support
const bddCriteriaSchema = z.object({
  given: z.string(),
  when: z.string(),
  then: z.string(),
  example_data: z.string().optional()
});

export const insertUserStorySchema = createInsertSchema(userStories).omit({
  id: true,
  createdAt: true,
}).extend({
  // Support for both legacy text format and new array format
  criteriosAceptacion: z.union([
    z.string(),
    z.array(bddCriteriaSchema)
  ]).optional()
});

export const insertStoryVersionSchema = createInsertSchema(storyVersions).omit({
  id: true,
  createdAt: true,
}).extend({
  // Support for both legacy text format and new array format  
  criteriosAceptacion: z.union([
    z.string(),
    z.array(bddCriteriaSchema)
  ]).optional()
});

export const insertSessionEventSchema = createInsertSchema(sessionEvents).omit({
  id: true,
  timestamp: true,
});

export const insertStoryAnalyticsSchema = createInsertSchema(storyAnalytics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertConsentVersionSchema = createInsertSchema(consentVersions).omit({
  id: true,
  createdAt: true,
});

export const insertDevOpenaiInputSchema = createInsertSchema(devOpenaiInputs).omit({
  id: true,
  requestTimestamp: true,
});

// Types
export type Session = typeof sessions.$inferSelect;
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type RslqResponse = typeof rslqResponses.$inferSelect;
export type InsertRslqResponse = z.infer<typeof insertRslqResponseSchema>;
export type RslqScore = typeof rslqScores.$inferSelect;
export type UserStory = typeof userStories.$inferSelect;
export type InsertUserStory = z.infer<typeof insertUserStorySchema>;
export type StoryVersion = typeof storyVersions.$inferSelect;
export type InsertStoryVersion = z.infer<typeof insertStoryVersionSchema>;
export type SessionEvent = typeof sessionEvents.$inferSelect;
export type InsertSessionEvent = z.infer<typeof insertSessionEventSchema>;
export type StoryAnalytics = typeof storyAnalytics.$inferSelect;
export type InsertStoryAnalytics = z.infer<typeof insertStoryAnalyticsSchema>;
export type ConsentVersion = typeof consentVersions.$inferSelect;
export type InsertConsentVersion = z.infer<typeof insertConsentVersionSchema>;
export type DevOpenaiInput = typeof devOpenaiInputs.$inferSelect;
export type InsertDevOpenaiInput = z.infer<typeof insertDevOpenaiInputSchema>;

// Storage-specific types that only accept string for criteriosAceptacion
export type StorageInsertUserStory = Omit<InsertUserStory, 'criteriosAceptacion'> & {
  criteriosAceptacion?: string;
};
export type StorageInsertStoryVersion = Omit<InsertStoryVersion, 'criteriosAceptacion'> & {
  criteriosAceptacion?: string;
};

// User type for legacy compatibility
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
