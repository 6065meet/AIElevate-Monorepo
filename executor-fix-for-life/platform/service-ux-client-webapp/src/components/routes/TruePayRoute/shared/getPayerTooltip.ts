import type { PayersStore } from '@/src/stores/PayersStore'

/**
 * Tooltip value getter for payer column.
 * - Returns payer name from PayersStore if found
 * - Returns "Unknown" if not found
 *
 * @param payerId - The payer ID to look up
 * @param payersStore - PayersStore instance containing payer data
 */
export function getPayerTooltip(
  payerId: string | undefined | null,
  payersStore: PayersStore
): string {
  if (!payerId) {
    return payersStore.t('common.unknown')
  }

  const payerEntity = payersStore.getPayerById(payerId)

  return payerEntity?.name ?? payersStore.t('common.unknown')
}
