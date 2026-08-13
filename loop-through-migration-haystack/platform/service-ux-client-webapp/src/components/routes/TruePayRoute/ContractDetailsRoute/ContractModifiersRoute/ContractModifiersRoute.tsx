import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { createModifiersFilterOverrides } from '../../shared/createModifiersFilterOverrides'
import { createColumnDefinitions } from './ContractModifiersColumnDefinitions'

interface ContractModifiersRouteProps {
  contractId: string
}

export const ContractModifiersRoute = observer(
  ({ contractId }: ContractModifiersRouteProps) => {
    const { contractsStore } = useStores()
    const contractModifiersStore = contractsStore.getModifiersStore(contractId)
    const urlState = useSearch({
      from: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS
    })

    // Create filter UI overrides with store instance
    const filterUIOverrides = useMemo(
      () => createModifiersFilterOverrides(contractModifiersStore),
      [contractModifiersStore]
    )

    return (
      <DataGrid
        store={contractModifiersStore}
        createColumnDefinitions={createColumnDefinitions}
        filterUIOverrides={filterUIOverrides}
        urlSync={{
          routePattern: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS,
          urlState,
          routeParams: { contractId }
        }}
      />
    )
  }
)
