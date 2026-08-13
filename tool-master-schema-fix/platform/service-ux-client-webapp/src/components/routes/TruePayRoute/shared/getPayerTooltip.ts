import type { PayersStore } from '@/src/stores/PayersStore'

/**
 * Tooltip value getter for payer column.
 * - Returns payer_name from the charge directly if available (authoritative source)
 * - Falls back to PayersStore lookup by payer_id when payer_name is absent
 * - Returns "Unknown" if neither source has a name
 *
 * @param payerId - The payer ID to look up in the store (used as fallback)
 * @param payerName - Payer name from the charge entity (payer_name field, preferred source)
 * @param payersStore - PayersStore instance containing payer data
 */
export function getPayerTooltip(
  payerId: string | undefined | null,
  payerName: string | null | undefined,
  payersStore: PayersStore
): string {
  if (payerName) {
    return payerName
  }

  if (!payerId) {
    return payersStore.t('common.unknown')
  }

  const payerEntity = payersStore.getPayerById(payerId)

  return payerEntity?.name ?? payersStore.t('common.unknown')
}
