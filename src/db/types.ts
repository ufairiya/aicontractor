import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/** Either the real database or the in-memory one used by tests. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
