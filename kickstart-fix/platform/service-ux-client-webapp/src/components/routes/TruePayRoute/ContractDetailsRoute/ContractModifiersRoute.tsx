import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import { ServerSideAgGrid } from '@/src/components/ui/ServerSideAgGrid'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { createColumnDefinitions } from './ContractModifiersColumnDefinitions'

interface ContractModifiersRouteProps {
  contractId: string
}

export const ContractModifiersRoute = observer(
  ({ contractId }: ContractModifiersRouteProps) => {
    const { t } = useTypedI18n()
    const { contractsStore } = useStores()
    const contractModifiersStore = contractsStore.getModifiersStore(contractId)

    /**
     * Column definitions
     */
    const columnDefs = useMemo(() => createColumnDefinitions(t), [t])

    return (
      <ServerSideAgGrid
        columnDefs={columnDefs}
        createDatasource={() => contractModifiersStore.createDatasource()}
        getRowId={params => params.data.id}
        error={contractModifiersStore.error}
        fetchError={contractModifiersStore.fetchError}
        clearFetchError={() => contractModifiersStore.clearFetchError()}
        loading={contractModifiersStore.isLoading}
        isInitialLoadComplete={contractModifiersStore.isInitialLoadComplete}
      />
    )
  }
)
