import "server-only"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { REPORT_FONTS } from "@overseer/supertool-kit/fonts.ts"
import { getImage } from "./store.ts"

export async function readFont(name: string): Promise<{ mime: string; data: Buffer } | null> {
  if (!REPORT_FONTS.some((f) => f.name === name)) return null
  if (name.startsWith("inter-")) {
    const dir = path.join(process.cwd(), "node_modules/@fontsource-variable/inter/files")
    return { mime: "font/woff2", data: await readFile(path.join(dir, `${name}-wght-normal.woff2`)) }
  }
  return getImage(`font-${name}`)
}
