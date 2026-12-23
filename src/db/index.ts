import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = PostgresJsDatabase<typeof schema>;
const store = globalThis as unknown as { __db?: Db; __sql?: postgres.Sql };

export const hasDatabase = () => !!process.env.DATABASE_URL;

export function getDb(): Db {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  if (!store.__db) {
    // `prepare: false` keeps this compatible with transaction poolers such as Supabase's.
    store.__sql = postgres(process.env.DATABASE_URL, { max: 5, prepare: false, connect_timeout: 8, idle_timeout: 20, onnotice: () => {} });
    store.__db = drizzle(store.__sql, { schema, casing: "snake_case" });
  }
  return store.__db;
}
/** Lets scripts exit cleanly. */
export async function closeDb() {
  await store.__sql?.end();
  store.__db = store.__sql = undefined;
}
export { schema };
