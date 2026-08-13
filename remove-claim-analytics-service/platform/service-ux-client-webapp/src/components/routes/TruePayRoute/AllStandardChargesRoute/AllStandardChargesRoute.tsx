import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { renderCodeTypeFilterOption } from '../ContractDetailsRoute/ContractStandardChargesRoute/ContractChargesFilterRenderers'
import { createColumnDefinitions } from '../ContractDetailsRoute/ContractStandardChargesRoute/ContractStandardChargesColumnDefinitions'
import type { ContractChargeFilterKey } from '../ContractDetailsRoute/ContractStandardChargesRoute/schemas'

/**
 * Type-safe filter UI overrides for all standard charges
 * Maps filter keys to their UI customizations
 */
const filterUIOverrides: Partial<
  Record<ContractChargeFilterKey, FilterUIConfig>
> = {
  codeType: {
    renderOption: renderCodeTypeFilterOption
  }
}

export const AllStandardChargesRoute = observer(() => {
  const { allStandardChargesStore } = useStores()
  const urlState = useSearch({
    from: ROUTES.TRUE_PAY_STANDARD_CHARGES
  })

  return (
    <DataGrid
      store={allStandardChargesStore}
      createColumnDefinitions={createColumnDefinitions}
      filterUIOverrides={filterUIOverrides}
      urlSync={{
        routePattern: ROUTES.TRUE_PAY_STANDARD_CHARGES,
        urlState,
        routeParams: {}
      }}
    />
  )
})
