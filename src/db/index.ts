import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/server/env";
import * as schema from "./schema";

// Reuse one pool across hot reloads in development.
const store = globalThis as unknown as { pool?: Pool };
const pool = (store.pool ??= createPool());

function createPool() {
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  // A hosted database closes idle connections. Without a listener that would stop the whole process.
  pool.on("error", (error) => console.warn("Idle database connection closed:", error.message));
  return pool;
}

export const db = drizzle(pool, { schema });
