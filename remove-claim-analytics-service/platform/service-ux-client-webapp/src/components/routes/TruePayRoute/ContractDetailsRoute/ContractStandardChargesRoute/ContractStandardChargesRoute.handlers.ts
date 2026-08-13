import type { NavigateOptions } from '@tanstack/react-router'
import type { RowClickedEvent } from 'ag-grid-community'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { DrawerStore } from '@/src/stores/DrawerStore'

export const STANDARD_CHARGES_ROUTE_CLIENT_ID =
  'contract-standard-charges-route'

/**
 * Handles row click events on the standard charges grid
 * Navigates to the charge detail drawer
 * Uses setTimeout to defer operations and prevent blocking the UI thread
 */
export const handleRowClick =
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
