import { ROUTES } from '@/src/routes/config/routeConstants'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'

/**
 * Shows an error toast for missing contract ID and logs the error
 */
export function showMissingContractError(
  store: ContractChargesStore | AllStandardChargesStore,
  errorTitle: string,
  errorDescription: string
) {
  store.logger.error(`${errorTitle}: ${errorDescription}`)
  store.ui.toast({
    variant: 'destructive',
    title: errorTitle,
    description: errorDescription
  })
}

/**
 * Builds a shareable URL for a standard charge using type-safe router
 */
export function buildStandardChargeUrl(
  chargeId: string,
  contractId: string | null,
  isAllStandardChargesView: boolean,
  store: ContractChargesStore | AllStandardChargesStore
): string {
  const href = store.rootStore.router.buildLocation({
    to: isAllStandardChargesView
      ? ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_SUMMARY
      : ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY,
    params: isAllStandardChargesView
      ? { standardChargeId: chargeId }
      : { contractId: contractId ?? '', standardChargeId: chargeId }
  }).href

  return href
}
