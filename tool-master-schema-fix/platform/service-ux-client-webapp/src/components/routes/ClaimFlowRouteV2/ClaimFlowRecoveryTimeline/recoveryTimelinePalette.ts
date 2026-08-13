import type { BasicTagVariant } from '@/service-design-system'
import { CLAIM_TAG_PALETTE_VARIANTS } from './recoveryTimelineConstants'

/**
 * Priority-ordered palette slot sequence for stacked chart series.
 *
 * Slots are hand-ordered so that the first N entries are maximally separated
 * in hue space, preventing adjacent stacked layers from looking similar.
 */
const PALETTE_PRIORITY: readonly number[] = [
  8, 14, 0, 6, 13, 9, 2, 7, 3, 17, 4, 10, 19, 1, 18, 12, 5, 15, 11, 16
]

/**
 * Builds a stable mapping from service-line id to 0-based palette slot,
 * using the PALETTE_PRIORITY ordering so the first series gets the most
 * separated hues.
 */
export function buildPaletteIndexMap(
  ids: readonly string[]
): Map<string, number> {
  const sorted = [...ids].sort()
  const map = new Map<string, number>()
  sorted.forEach((id, rank) => {
    map.set(id, PALETTE_PRIORITY[rank % PALETTE_PRIORITY.length])
  })
  return map
}

export function paletteStrokeVarForSlot(slot: number): string {
  return `hsl(var(--chart-series-${slot + 1}-stroke))`
}

/**
 * Returns the SVG `<linearGradient>` id used for a stacked service line.
 */
export function stackedGradientId(serviceLineId: string): string {
  const slug = serviceLineId.replace(/[^a-zA-Z0-9_-]/g, '_')
  return `recovery-timeline-stacked-gradient-${slug}`
}

/**
 * Picks a stable BasicTag pastel variant for a claim id by hashing into the
 * palette.
 */
export function claimTagVariantFor(id: string): BasicTagVariant {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0
  }
  const index = Math.abs(hash) % CLAIM_TAG_PALETTE_VARIANTS.length
  return CLAIM_TAG_PALETTE_VARIANTS[index]
}
