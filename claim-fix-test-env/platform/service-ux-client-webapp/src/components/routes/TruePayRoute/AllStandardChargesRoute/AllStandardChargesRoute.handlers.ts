import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import { createHandleDelete } from '../shared/standardChargeHandlers'

/**
 * Handles row click events on the all standard charges grid
 * Navigates to the charge detail drawer
 */
export const handleRowClick = (store: AllStandardChargesStore) => {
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
export const handleView = (store: AllStandardChargesStore) =>
  action((rowData: ContractChargeEntity) => {
    // Navigate to the drawer route (summary view)
    // The drawer will load the charge based on the standardChargeId param
    store.ui.navigate({
      to: ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_SUMMARY,
      params: {
        standardChargeId: rowData.id
      }
    })
  })

/**
 * Handler for editing a standard charge
 * Opens the drawer in edit mode by navigating to edit route
 */
export const handleEdit = (store: AllStandardChargesStore) =>
  action((rowData: ContractChargeEntity) => {
    // Navigate to the edit route (will auto-enter edit mode)
    // The drawer will load the charge based on the standardChargeId param
    store.ui.navigate({
      to: ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_EDIT,
      params: {
        standardChargeId: rowData.id
      }
    })
  })

/**
 * Handler for sharing a standard charge
 * TODO: Implement share functionality
 */
export const handleShare = action(
  (_store: AllStandardChargesStore) => (rowData: ContractChargeEntity) => {
    // TODO: Implement share functionality
    console.log('Share charge:', rowData)
  }
)

/**
 * Handler for deleting a standard charge
 * Opens the delete confirmation modal
 */
export const handleDelete = createHandleDelete
