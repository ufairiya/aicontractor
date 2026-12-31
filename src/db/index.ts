import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/server/env";
import * as schema from "./schema";

// Reuse one pool across hot reloads in development.
const store = globalThis as unknown as { pool?: Pool };
const pool = (store.pool ??= new Pool({ connectionString: env.DATABASE_URL }));

export const db = drizzle(pool, { schema });
