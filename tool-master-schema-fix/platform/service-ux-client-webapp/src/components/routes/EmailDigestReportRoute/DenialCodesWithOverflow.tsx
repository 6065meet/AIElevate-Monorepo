import { DenialCodes } from '@/service-design-system'
import type { ConsolidatedDenialCode } from '@/src/entities/consolidatedDenialCode'

interface DenialCodesWithOverflowProps {
  visibleDenialCodes: readonly ConsolidatedDenialCode[]
  overflowDenialCodes: readonly ConsolidatedDenialCode[]
  testIdKey: string
}

/**
 * Renders denial-code badges as a single group with a "+N" overflow tooltip for
 * the remaining codes. Delegates to the design-system DenialCodes component so
 * the badges stay arrow-navigable, the colour is derived from each code, and the
 * overflow uses an accessible react-aria tooltip (with wording from the
 * design-system translation context) instead of the bespoke ContextHelp overlay.
 */
export function DenialCodesWithOverflow({
  visibleDenialCodes,
  overflowDenialCodes,
  testIdKey
}: DenialCodesWithOverflowProps) {
  return (
    <DenialCodes
      items={[...visibleDenialCodes, ...overflowDenialCodes].map(
        ({ code, count }) => ({ code, count })
      )}
      maxVisible={visibleDenialCodes.length}
      testIdKey={testIdKey}
    />
  )
}
