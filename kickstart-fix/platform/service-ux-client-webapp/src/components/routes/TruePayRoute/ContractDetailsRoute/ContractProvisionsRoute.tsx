import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import { ServerSideAgGrid } from '@/src/components/ui/ServerSideAgGrid'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { createColumnDefinitions } from './ContractProvisionsColumnDefinitions'

interface ContractProvisionsRouteProps {
  contractId: string
}

export const ContractProvisionsRoute = observer(
  ({ contractId }: ContractProvisionsRouteProps) => {
    const { t } = useTypedI18n()
    const { contractsStore } = useStores()
    const contractProvisionsStore =
      contractsStore.getProvisionsStore(contractId)

    /**
     * Column definitions
     */
    const columnDefs = useMemo(() => createColumnDefinitions(t), [t])

    return (
      <ServerSideAgGrid
        columnDefs={columnDefs}
        createDatasource={() => contractProvisionsStore.createDatasource()}
        getRowId={params => params.data.id}
        error={contractProvisionsStore.error}
        fetchError={contractProvisionsStore.fetchError}
        clearFetchError={() => contractProvisionsStore.clearFetchError()}
        loading={contractProvisionsStore.isLoading}
        isInitialLoadComplete={contractProvisionsStore.isInitialLoadComplete}
      />
    )
  }
)
