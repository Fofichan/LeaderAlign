import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { sql } from 'drizzle-orm';
import * as schema from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Use HTTP connection instead of WebSocket
const connection = neon(process.env.DATABASE_URL);
export const db = drizzle(connection, { schema });

// Warm up the connection pool on startup
async function warmupDatabase() {
  try {
    await db.execute(sql`SELECT 1`);
    console.log("Database connection warmed up successfully");
    return true;
  } catch (error) {
    console.error("CRITICAL: Database warmup failed:", error);
    throw error;
  }
}

// Call warmup and ensure database is ready before allowing requests
export const dbReady = warmupDatabase();