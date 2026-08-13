export interface ConsolidatedDenialCode {
  readonly code: string
  readonly count: number
}

/** Deduplicates and sorts a flat list of denial code strings into consolidated badges. */
export function buildConsolidatedDenialCodes(
  codes: readonly string[]
): readonly ConsolidatedDenialCode[] {
  const counts = new Map<string, number>()
  for (const code of codes) {
    counts.set(code, (counts.get(code) ?? 0) + 1)
  }
  return Array.from(counts.entries())
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => a.code.localeCompare(b.code))
}
