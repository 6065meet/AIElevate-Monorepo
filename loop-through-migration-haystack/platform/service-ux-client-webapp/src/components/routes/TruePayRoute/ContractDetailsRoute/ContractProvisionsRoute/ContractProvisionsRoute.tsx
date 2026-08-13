import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { createPayerFilterOptionRenderer } from '../../shared/PayerFilterRenderer'
import { createColumnDefinitions } from './ContractProvisionsColumnDefinitions'
import type { ContractProvisionFilterKey } from './schemas'

interface ContractProvisionsRouteProps {
  contractId: string
}

export const ContractProvisionsRoute = observer(
  ({ contractId }: ContractProvisionsRouteProps) => {
    const { contractsStore, payersStore } = useStores()
    const contractProvisionsStore =
      contractsStore.getProvisionsStore(contractId)
    const urlState = useSearch({
      from: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS
    })

    /**
     * Type-safe filter UI overrides for contract provisions
     * Maps filter keys to their UI customizations
     */
    const filterUIOverrides: Partial<
      Record<ContractProvisionFilterKey, FilterUIConfig>
    > = useMemo(
      () => ({
        payer: {
          renderOption: createPayerFilterOptionRenderer(),
          renderLabel: (value: string, label: string) => label // Use the payer name for the active filter label
        }
      }),
      []
    )

    return (
      <DataGrid
        store={contractProvisionsStore}
        createColumnDefinitions={createColumnDefinitions}
        filterUIOverrides={filterUIOverrides}
        urlSync={{
          routePattern: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS,
          urlState,
          routeParams: { contractId }
        }}
      />
    )
  }
)
