import { observer } from 'mobx-react-lite'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { renderCodeTypeFilterOption } from './ContractChargesFilterRenderers'
import { createColumnDefinitions } from './ContractStandardChargesColumnDefinitions'

interface ContractStandardChargesRouteProps {
  contractId: string
}

const filterUIOverrides: Record<string, FilterUIConfig> = {
  codeType: {
    renderOption: renderCodeTypeFilterOption
  }
}

export const ContractStandardChargesRoute = observer(
  ({ contractId }: ContractStandardChargesRouteProps) => {
    const { contractsStore } = useStores()
    const contractChargesStore = contractsStore.getChargesStore(contractId)

    return (
      <DataGrid
        store={contractChargesStore}
        createColumnDefinitions={createColumnDefinitions}
        filterUIOverrides={filterUIOverrides}
      />
    )
  }
)
