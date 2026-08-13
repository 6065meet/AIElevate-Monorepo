import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import { ServerSideAgGrid } from '@/src/components/ui/ServerSideAgGrid'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { createColumnDefinitions } from './ContractStandardChargesColumnDefinitions'

interface ContractStandardChargesRouteProps {
  contractId: string
}

export const ContractStandardChargesRoute = observer(
  ({ contractId }: ContractStandardChargesRouteProps) => {
    const { t } = useTypedI18n()
    const { contractsStore } = useStores()
    const contractChargesStore = contractsStore.getChargesStore(contractId)

    /**
     * Column definitions
     */
    const columnDefs = useMemo(() => createColumnDefinitions(t), [t])

    return (
      <ServerSideAgGrid
        columnDefs={columnDefs}
        createDatasource={() => contractChargesStore.createDatasource()}
        getRowId={params => params.data.id}
        error={contractChargesStore.error}
        fetchError={contractChargesStore.fetchError}
        clearFetchError={() => contractChargesStore.clearFetchError()}
        loading={contractChargesStore.isLoading}
        isInitialLoadComplete={contractChargesStore.isInitialLoadComplete}
      />
    )
  }
)
