import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { PayerEntity } from '@/src/entities/PayerEntity'
import type { PayersStore } from '@/src/stores/PayersStore'

/**
 * Handles row click events on the payers grid
 * Currently logs the payer details (can be extended for navigation to payer details)
 */
export const handleRowClick = action(
  (payersStore: PayersStore) => (event: RowClickedEvent<PayerEntity>) => {
    const payer = event.data
    if (!payer) return

    // For now, just log the payer click
    // Can be extended to navigate to a payer details view
    payersStore.logger.debug('Payer clicked:', payer)
  }
)
