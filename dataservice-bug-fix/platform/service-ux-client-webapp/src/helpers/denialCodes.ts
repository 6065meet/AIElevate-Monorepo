/**
 * Counts occurrences of denial codes and sorts them by frequency (descending) then alphabetically
 * @param codes - Array of denial code strings
 * @returns Array of objects with code and count, sorted by count descending then alphabetically
 */
export function countAndSortDenialCodes(codes: string[]): Array<{
  code: string
  count: number
}> {
  const codeCountMap = new Map<string, number>()

  for (const code of codes) {
    codeCountMap.set(code, (codeCountMap.get(code) || 0) + 1)
  }

  return Array.from(codeCountMap.entries())
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => {
      // Sort by count descending, then alphabetically
      if (b.count !== a.count) {
        return b.count - a.count
      }
      return a.code.localeCompare(b.code)
    })
}

/**
 * Sorts denial codes from a frequency map by count (descending) then alphabetically
 * @param codeMap - Map of code to count
 * @returns Array of [code, count] tuples sorted by count descending then alphabetically
 */
export function sortDenialCodeMap(
  codeMap: Record<string, number>
): Array<[string, number]> {
  return Object.entries(codeMap).sort(([codeA, countA], [codeB, countB]) => {
    // Sort by count descending, then alphabetically
    if (countB !== countA) {
      return countB - countA
    }
    return codeA.localeCompare(codeB)
  })
}
