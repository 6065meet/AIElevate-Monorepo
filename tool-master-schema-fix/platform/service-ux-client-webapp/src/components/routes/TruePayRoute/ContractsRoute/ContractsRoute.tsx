import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { createPayerNameFilterOptionRenderer } from '../shared/PayerFilterRenderer'
import { createColumnDefinitions } from './ContractsColumnDefinitions'
import { renderStatusFilterOption } from './ContractsFilterRenderers'
import { handleCreateContract, handleRowClick } from './ContractsRoute.handlers'
import type { ContractFilterKey } from './schemas'

const ContractsRouteSelectors = TestSelectors.pages.ContractsRouteSelectors

export const ContractsRoute = observer(() => {
  const { t } = useTypedI18n()
  const { contractsStore, rbacStore, payersStore } = useStores()
  const urlState = useSearch({ from: '/true-pay/contracts' })

  // Initialize payersStore to ensure payer data is loaded for tooltips
  useEffect(() => {
    void payersStore.init()
  }, [payersStore])

  /**
   * Type-safe filter UI overrides for contracts
   * Maps filter keys to their UI customizations
   */
  const filterUIOverrides: Partial<Record<ContractFilterKey, FilterUIConfig>> =
    {
      payerName: {
        renderOption: createPayerNameFilterOptionRenderer(),
        // Value IS the payer name — return it directly as the active filter chip label
        renderLabel: (value: string) => value
      },
      status: {
        renderOption: renderStatusFilterOption
      }
    }

  const canCreateContract = rbacStore.userCanAccessRoute(
    '/true-pay/create-contract'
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
            iconBefore={<StandardIcon type="create" className="h-4 w-4" />}
            onClick={handleCreateContract(contractsStore)}
          >
            {t('routes.truePay.contracts.toolbar.createButton')}
          </Button>
        )
      }
      urlSync={{
        routePattern: '/true-pay/contracts',
        urlState,
        routeParams: {}
      }}
    />
  )
})
