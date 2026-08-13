import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { PayerFilterKey } from '@/src/stores/PayersStore'
import { createColumnDefinitions } from './PayersColumnDefinitions'
import { handleFirstDataRendered, handleRowClick } from './PayersRoute.handlers'

/**
 * Type-safe filter UI overrides for payers
 * Maps filter keys to their UI customizations
 */
const filterUIOverrides: Partial<Record<PayerFilterKey, FilterUIConfig>> = {}

export default observer(function PayersRoute() {
  const { payersStore } = useStores()
  const urlState = useSearch({ from: ROUTES.TRUE_PAY_PAYERS })
  const { t } = useTypedI18n()

  return (
    <DataGrid
      store={payersStore}
      createColumnDefinitions={() => createColumnDefinitions(t)}
      onRowClicked={handleRowClick(payersStore)}
      filterUIOverrides={filterUIOverrides}
      urlSync={{
        routePattern: ROUTES.TRUE_PAY_PAYERS,
        urlState,
        routeParams: {}
      }}
      onFirstDataRendered={handleFirstDataRendered}
    />
  )
})
