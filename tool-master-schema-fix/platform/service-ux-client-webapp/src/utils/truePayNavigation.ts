export interface TruePayContractStandardChargesLocationOptions {
  contractId: string | null | undefined
  codes?: string[]
}

/**
 * Builds a location for the True Pay contract's standard charges page, scoped
 * to the given procedure codes. Returns null when there is no contract to link
 * to, so callers can hide the action entirely.
 */
export function getTruePayContractStandardChargesLocation({
  contractId,
  codes
}: TruePayContractStandardChargesLocationOptions) {
  if (!contractId) return null

  const uniqueCodes = [
    ...new Set(
      (codes ?? []).map(code => code.trim()).filter(code => code.length > 0)
    )
  ]

  return {
    to: '/true-pay/contract-details/$contractId/standard-charges',
    params: { contractId },
    ...(uniqueCodes.length > 0 ? { search: { codes: uniqueCodes } } : {})
  } as const
}

export type TruePayContractStandardChargesLocation = ReturnType<
  typeof getTruePayContractStandardChargesLocation
>
