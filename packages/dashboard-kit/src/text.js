export const toText = (a) => (a || []).join("\n");
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
