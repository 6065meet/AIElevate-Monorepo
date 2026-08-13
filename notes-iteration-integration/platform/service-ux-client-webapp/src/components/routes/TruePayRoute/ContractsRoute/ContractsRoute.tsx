import { useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { createPayerFilterOptionRenderer } from '../shared/PayerFilterRenderer'
import { createColumnDefinitions } from './ContractsColumnDefinitions'
import { renderStatusFilterOption } from './ContractsFilterRenderers'
import { handleCreateContract, handleRowClick } from './ContractsRoute.handlers'
import type { ContractFilterKey } from './schemas'

const ContractsRouteSelectors = TestSelectors.pages.ContractsRouteSelectors

export const ContractsRoute = observer(() => {
  const { t } = useTypedI18n()
  const { contractsStore, rbacStore, payersStore } = useStores()
  const urlState = useSearch({ from: ROUTES.TRUE_PAY_CONTRACTS })

  /**
   * Type-safe filter UI overrides for contracts
   * Maps filter keys to their UI customizations
   */
  const filterUIOverrides: Partial<Record<ContractFilterKey, FilterUIConfig>> =
    useMemo(
      () => ({
        payer: {
          renderOption: createPayerFilterOptionRenderer(),
          renderLabel: (value: string, label: string) => label // Use the payer name for the active filter label
        },
        status: {
          renderOption: renderStatusFilterOption
        }
      }),
      []
    )

  const canCreateContract = rbacStore.userCanAccessRoute(
    ROUTES.TRUE_PAY_CREATE_CONTRACT
  )

  return (
    <DataGrid
      store={contractsStore}
      createColumnDefinitions={t => createColumnDefinitions(t, contractsStore)}
      onRowClicked={handleRowClick(contractsStore)}
      filterUIOverrides={filterUIOverrides}
      customActions={
        canCreateContract && (
          <Button
            testIdKey={ContractsRouteSelectors.toolbar.createButtonKey}
            variant="default"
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
