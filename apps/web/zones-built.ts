/** What this deploy forwards to. Fixed when the app is built (see next.config.ts). */
export function builtZones(): { origins: Record<string, string>; warnings: string[] } {
  const built = JSON.parse(process.env.OVERSEER_ZONES_BUILT || "{}") as { origins?: Record<string, string>; warnings?: string[] }
  return { origins: built.origins ?? {}, warnings: built.warnings ?? [] }
}
