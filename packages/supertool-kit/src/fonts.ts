import { apiUrl } from "./base-path.ts"

/**
 * Proposal fonts. Inter comes with the app. Mont is a paid font, so its files are kept in the
 * database (see Import) and never in this public repository; without them Inter is used.
 */
export const REPORT_FONTS: { name: string; family: string; weight: string; range?: string }[] = [
  { name: "inter-latin", family: "Inter", weight: "100 900" },
  // Has the peso and other currency signs.
  { name: "inter-latin-ext", family: "Inter", weight: "100 900", range: "U+0100-02BA,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" },
  { name: "mont-300", family: "Mont", weight: "300" },
  { name: "mont-400", family: "Mont", weight: "400" },
  { name: "mont-700", family: "Mont", weight: "700" },
  { name: "mont-800", family: "Mont", weight: "800" },
]

export function fontFaces(src: (name: string) => string | null): string {
  return REPORT_FONTS.map((f) => {
    const url = src(f.name)
    return url ? `@font-face{font-family:'${f.family}';font-weight:${f.weight};font-display:swap;src:url("${url}");${f.range ? `unicode-range:${f.range};` : ""}}` : ""
  }).join("\n")
}

export const previewFontFaces = () => fontFaces((name) => apiUrl(`/api/fonts/${name}`))
