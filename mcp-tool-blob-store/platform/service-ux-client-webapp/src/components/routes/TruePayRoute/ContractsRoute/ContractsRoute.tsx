import { useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { Button } from '@/service-design-system'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { createColumnDefinitions } from './ContractsColumnDefinitions'
import { handleCreateContract, handleRowClick } from './ContractsRoute.handlers'

export const ContractsRoute = observer(() => {
  const { t } = useTypedI18n()
  const { contractsStore, userStore } = useStores()
  const urlState = useSearch({ from: ROUTES.TRUE_PAY_CONTRACTS })

  const canCreateContract = userStore.currentUserCanAccessRoute(
    ROUTES.TRUE_PAY_CREATE_CONTRACT
  )

  return (
    <DataGrid
      store={contractsStore}
      createColumnDefinitions={createColumnDefinitions}
      onRowClicked={handleRowClick(contractsStore)}
      customActions={
        canCreateContract && (
          <Button
            variant="outline"
            subVariant="primary"
            iconBefore={<Plus className="h-4 w-4" />}
            onClick={handleCreateContract(contractsStore)}
          >
            {t('routes.truePay.contracts.toolbar.createButton')}
          </Button>
        )
      }
      urlSync={{
        routePattern: ROUTES.TRUE_PAY_CONTRACTS,
        urlState,
        routeParams: {}
      }}
    />
  )
})
