/** One key for the ways lists write the same product: "Kimi Code CLI", "Kimi code", "kimi-code". */
export function agentKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\((?:legacy|legacy id)\)/g, "")
    .replace(/\b(?:cli|agent|ai|acp)\b/g, "")
    .replace(/[^a-z0-9\u3040-\u9fff]/g, "");
}
