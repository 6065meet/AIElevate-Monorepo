import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { PayerEntity } from '@/src/entities/PayerEntity'
import type { PayersStore } from '@/src/stores/PayersStore'

/**
 * Tooltip value getter for payer column.
 * Returns the payer name from the row data if available, falls back to store lookup, or returns "Unknown".
 *
 * @param payerId - The payer ID to look up
 * @param payersStore - PayersStore instance containing payer data
 * @param rowData - Optional row data that may contain payerName (for ContractChargeEntity)
 */
export function getPayerTooltip(
  payerId: string | undefined | null,
  payersStore: PayersStore,
  rowData?: ContractChargeEntity | { payerName?: string }
): string {
  if (!payerId) {
    return payersStore.t('common.unknown')
  }

  // First, try to get the payer name directly from the row data (most reliable for charges)
  if (rowData && 'payerName' in rowData && rowData.payerName) {
    return rowData.payerName
  }

  // Fall back to looking up in the payer store
  const payerInfo = payersStore.payers.find(
    (p: PayerEntity) => p.id === payerId
  )

  return payerInfo?.name || payersStore.t('common.unknown')
}
