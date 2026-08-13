import type { NavigateOptions } from '@tanstack/react-router'
import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import { createHandleDelete } from '../../shared/standardChargeHandlers'

export const STANDARD_CHARGES_ROUTE_CLIENT_ID =
  'contract-standard-charges-route'

/**
 * Handles row click events on the standard charges grid
 * Navigates to the charge detail drawer
 * Uses setTimeout to defer operations and prevent blocking the UI thread
 */
export const handleRowClick = action(
  (
    drawerStore: DrawerStore<ContractChargeEntity>,
    navigate: (options: NavigateOptions) => void,
    contractId: string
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

        // Navigate to the drawer route (summary tab by default)
        navigate({
          to: ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY,
          params: {
            contractId,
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
    store: ContractChargesStore,
    drawerStore: DrawerStore<ContractChargeEntity>
  ) =>
    (rowData: ContractChargeEntity) => {
      if (!store.contractId) return

      // Store the selected charge in the drawer
      drawerStore.setData(rowData)

      // Navigate to the drawer route (summary tab by default)
      store.navigate({
        to: ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY,
        params: {
          contractId: store.contractId,
          standardChargeId: rowData.id
        }
      })
    }
)

/**
 * Handler for editing a standard charge
 * Opens the edit drawer
 */
export const handleEdit = action(
  (
    store: ContractChargesStore,
    drawerStore: DrawerStore<ContractChargeEntity>
  ) =>
    (rowData: ContractChargeEntity) => {
      if (!store.contractId) return

      // Store the selected charge in the drawer
      drawerStore.setData(rowData)

      // Enter edit mode in the charges store
      store.enterEditMode(rowData)

      // Navigate to the drawer route
      store.navigate({
        to: ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY,
        params: {
          contractId: store.contractId,
          standardChargeId: rowData.id
        }
      })
    }
)

/**
 * Handler for duplicating a standard charge
 * Opens the duplicate drawer with pre-populated data
 */
export const handleDuplicate = action(
  (
    store: ContractChargesStore,
    drawerStore: DrawerStore<ContractChargeEntity>,
    toast: (options: {
      title: string
      description: string
      variant: 'destructive' | 'success'
    }) => void
  ) =>
    async (rowData: ContractChargeEntity) => {
      if (!store.contractId) return

      // Store the selected charge in the drawer
      drawerStore.setData(rowData)

      // Enter duplicate mode in the charges store
      store.enterDuplicateMode(rowData)

      // Navigate to the duplicate route
      store.navigate({
        to: ROUTES.TRUE_PAY_DUPLICATE_STANDARD_CHARGE,
        params: {
          contractId: store.contractId,
          standardChargeId: rowData.id
        }
      })
    }
)

/**
 * Handler for deleting a standard charge
 * Opens the delete confirmation modal
 */
export const handleDelete = createHandleDelete
