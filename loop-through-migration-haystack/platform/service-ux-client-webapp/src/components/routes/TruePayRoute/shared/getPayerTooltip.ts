import type { PayerEntity } from '@/src/entities/PayerEntity'
import type { PayersStore } from '@/src/stores/PayersStore'

/**
 * Tooltip value getter for payer column.
 * Returns the payer name if found, otherwise returns "Unknown".
 *
 * @param payerId - The payer ID to look up
 * @param payersStore - PayersStore instance containing payer data
 */
export function getPayerTooltip(
  payerId: string | undefined | null,
  payersStore: PayersStore
): string {
  const unknown = payersStore.t('common.unknown')

  if (!payerId) return unknown

  const payerInfo = payersStore.payers.find(
    (p: PayerEntity) => p.id === payerId
  )

  return payerInfo ? payerInfo.name : unknown
}
