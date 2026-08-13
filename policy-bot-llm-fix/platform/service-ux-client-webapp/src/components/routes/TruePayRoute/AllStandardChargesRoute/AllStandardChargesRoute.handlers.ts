import type { NavigateOptions } from '@tanstack/react-router'
import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import { createHandleDelete } from '../shared/standardChargeHandlers'

/**
 * Handles row click events on the all standard charges grid
 * Navigates to the charge detail drawer
 * Uses setTimeout to defer operations and prevent blocking the UI thread
 */
export const handleRowClick = action(
  (
    drawerStore: DrawerStore<ContractChargeEntity>,
    navigate: (options: NavigateOptions) => void
  ) =>
    (event: RowClickedEvent<ContractChargeEntity>) => {
      const charge = event.data
      if (!charge) return

      // Use setTimeout(0) to defer this work to the next event loop tick
      // so any remaining synchronous handlers and microtasks can complete
      // before running the heavier MobX action and navigation logic
      setTimeout(() => {
        // Store the selected charge in the drawer
        drawerStore.setData(charge)

        // Navigate to the drawer route (summary view)
        navigate({
          to: ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_SUMMARY,
          params: {
            standardChargeId: charge.id
          }
        })
      }, 0)
    }
)

/**
 * Handler for viewing a standard charge
 * Opens the charge detail drawer
 */
export const handleView = action(
  (
    store: AllStandardChargesStore,
    drawerStore: DrawerStore<ContractChargeEntity>
  ) =>
    (rowData: ContractChargeEntity) => {
      // Store the selected charge in the drawer
      drawerStore.setData(rowData)

      // Navigate to the drawer route (summary view)
      store.navigate({
        to: ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_SUMMARY,
        params: {
          standardChargeId: rowData.id
        }
      })
    }
)

/**
 * Handler for editing a standard charge
 * Opens the drawer in edit mode
 */
export const handleEdit = action(
  (
    store: AllStandardChargesStore,
    drawerStore: DrawerStore<ContractChargeEntity>
  ) =>
    (rowData: ContractChargeEntity) => {
      // Store the selected charge in the drawer
      drawerStore.setData(rowData)

      // Enter edit mode in the charges store
      store.enterEditMode(rowData)

      // Navigate to the drawer route (summary view)
      store.navigate({
        to: ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_SUMMARY,
        params: {
          standardChargeId: rowData.id
        }
      })
    }
)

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
