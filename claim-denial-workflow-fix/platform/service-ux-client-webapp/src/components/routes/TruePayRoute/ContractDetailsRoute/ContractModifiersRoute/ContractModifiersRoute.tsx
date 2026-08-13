import { observer } from 'mobx-react-lite'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { createColumnDefinitions } from './ContractModifiersColumnDefinitions'

interface ContractModifiersRouteProps {
  contractId: string
}

export const ContractModifiersRoute = observer(
  ({ contractId }: ContractModifiersRouteProps) => {
    const { contractsStore } = useStores()
    const contractModifiersStore = contractsStore.getModifiersStore(contractId)

    return (
      <DataGrid
        store={contractModifiersStore}
        createColumnDefinitions={createColumnDefinitions}
      />
    )
  }
)
