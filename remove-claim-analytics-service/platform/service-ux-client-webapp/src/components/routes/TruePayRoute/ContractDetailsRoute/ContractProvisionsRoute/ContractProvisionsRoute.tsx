import { observer } from 'mobx-react-lite'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { createColumnDefinitions } from './ContractProvisionsColumnDefinitions'

interface ContractProvisionsRouteProps {
  contractId: string
}

export const ContractProvisionsRoute = observer(
  ({ contractId }: ContractProvisionsRouteProps) => {
    const { contractsStore } = useStores()
    const contractProvisionsStore =
      contractsStore.getProvisionsStore(contractId)

    return (
      <DataGrid
        store={contractProvisionsStore}
        createColumnDefinitions={createColumnDefinitions}
      />
    )
  }
)
