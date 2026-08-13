import type { useToast } from '@/src/hooks/useToast'

/**
 * Shows an error toast for missing contract ID and logs the error
 */
export function showMissingContractError(
  toast: ReturnType<typeof useToast>['toast'],
  errorTitle: string,
  errorDescription: string
) {
  console.error(`${errorTitle}: ${errorDescription}`)
  toast({
    variant: 'destructive',
    title: errorTitle,
    description: errorDescription
  })
}

/**
 * Builds a shareable URL for a standard charge
 */
export function buildStandardChargeUrl(
  chargeId: string,
  contractId: string | null,
  isAllStandardChargesView: boolean
): string {
  const currentUrl = new URL(window.location.origin)

  if (isAllStandardChargesView) {
    currentUrl.pathname = `/true-pay/standard-charges/${chargeId}/summary`
  } else {
    currentUrl.pathname = `/true-pay/contract-details/${contractId}/standard-charges/${chargeId}/summary`
  }

  return currentUrl.toString()
}
