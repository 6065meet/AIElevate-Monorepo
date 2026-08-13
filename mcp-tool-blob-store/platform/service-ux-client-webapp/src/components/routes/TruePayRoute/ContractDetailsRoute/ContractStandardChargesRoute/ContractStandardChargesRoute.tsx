import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { renderCodeTypeFilterOption } from './ContractChargesFilterRenderers'
import { createColumnDefinitions } from './ContractStandardChargesColumnDefinitions'
import type { ContractChargeFilterKey } from './schemas'

interface ContractStandardChargesRouteProps {
  contractId: string
}

/**
 * Type-safe filter UI overrides for contract charges
 * Maps filter keys to their UI customizations
 */
const filterUIOverrides: Partial<
  Record<ContractChargeFilterKey, FilterUIConfig>
> = {
  codeType: {
    renderOption: renderCodeTypeFilterOption
  }
}

export const ContractStandardChargesRoute = observer(
  ({ contractId }: ContractStandardChargesRouteProps) => {
    const { contractsStore } = useStores()
    const contractChargesStore = contractsStore.getChargesStore(contractId)
    const urlState = useSearch({
      from: ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES
    })

    return (
      <DataGrid
        store={contractChargesStore}
        createColumnDefinitions={createColumnDefinitions}
        filterUIOverrides={filterUIOverrides}
        urlSync={{
          routePattern: ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES,
          urlState,
          routeParams: { contractId }
        }}
      />
    )
  }
)
