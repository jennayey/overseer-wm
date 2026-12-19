import { sql as m0001 } from "./0001_schemas.ts"

/**
 * Every schema change for the suite, in order. Add new ones at the end with the next
 * number; never edit one that has shipped. Each app runs any that are missing on first use.
 */
export const migrations: { id: string; sql: string }[] = [{ id: "0001_schemas", sql: m0001 }]

/** Schemas the Supabase API roles must never reach. */
export const privateSchemas = ["shared", "seekr", "dashboard", "supertool"]
