import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import { createHandleDelete } from '../../shared/standardChargeHandlers'

export const STANDARD_CHARGES_ROUTE_CLIENT_ID =
  'contract-standard-charges-route'

/**
 * Handles row click events on the standard charges grid
 * Navigates to the charge detail drawer
 */
export const handleRowClick = (store: ContractChargesStore) => {
  const viewHandler = handleView(store)
  return action((event: RowClickedEvent<ContractChargeEntity>) => {
    const charge = event.data
    if (!charge) return

    viewHandler(charge)
  })
}

/**
 * Handler for viewing a standard charge
 * Opens the charge detail drawer
 * The drawer will load the entity based on route params
 */
export const handleView = (store: ContractChargesStore) =>
  action((rowData: ContractChargeEntity) => {
    if (!store.contractId) return

    // Navigate to the drawer route (summary view)
    // The drawer will load the charge based on the standardChargeId param
    store.ui.navigate({
      to: '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/summary',
      params: {
        contractId: store.contractId,
        standardChargeId: rowData.id
      }
    })
  })

/**
 * Handler for editing a standard charge
 * Opens the edit drawer by navigating to edit route
 */
export const handleEdit = (store: ContractChargesStore) =>
  action((rowData: ContractChargeEntity) => {
    if (!store.contractId) return

    // Navigate to the edit route (will auto-enter edit mode)
    // The drawer will load the charge based on the standardChargeId param
    store.ui.navigate({
      to: '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/edit',
      params: {
        contractId: store.contractId,
        standardChargeId: rowData.id
      }
    })
  })

/**
 * Handler for duplicating a standard charge
 * Opens the duplicate drawer with pre-populated data
 */
export const handleDuplicate = (store: ContractChargesStore) =>
  action(async (rowData: ContractChargeEntity) => {
    if (!store.contractId) return

    // Navigate to the duplicate route (will auto-enter duplicate mode)
    // The drawer will load the charge based on the standardChargeId param
    store.ui.navigate({
      to: '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/duplicate',
      params: {
        contractId: store.contractId,
        standardChargeId: rowData.id
      }
    })
  })

/**
 * Handler for adding a new standard charge
 * Opens the create charge drawer
 */
export const handleAddCharge = (store: ContractChargesStore) =>
  action(() => {
    if (!store.contractId) return

    // Navigate to the new charge drawer route
    // The route will handle entering create mode and loading necessary data
    store.ui.navigate({
      to: '/true-pay/contract-details/$contractId/standard-charges/new',
      params: {
        contractId: store.contractId
      }
    })
  })

/**
 * Handler for deleting a standard charge
 * Opens the delete confirmation modal
 */
export const handleDelete = createHandleDelete
