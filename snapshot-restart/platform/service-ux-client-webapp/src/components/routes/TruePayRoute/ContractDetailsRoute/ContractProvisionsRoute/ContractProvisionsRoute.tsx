import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { createPayerFilterOptionRenderer } from '../../shared/PayerFilterRenderer'
import { createColumnDefinitions } from './ContractProvisionsColumnDefinitions'
import {
  handleCreate,
  handleRowClick
} from './ContractProvisionsRoute.handlers'
import type { ContractProvisionFilterKey } from './schemas'

const ContractProvisionsRouteSelectors =
  TestSelectors.webapp.ContractProvisionsRouteSelectors

interface ContractProvisionsRouteProps {
  contractId: string
}

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.provisions.toolbar' as const

export const ContractProvisionsRoute = observer(
  ({ contractId }: ContractProvisionsRouteProps) => {
    const { t } = useTypedI18n()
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
    > = {
      payerId: {
        renderOption: createPayerFilterOptionRenderer(),
        renderLabel: (value: string, label: string) => label // Use the payer name for the active filter label
      }
    }

    const contractIdKey = contractId

    return (
      <DataGrid
        store={contractProvisionsStore}
        createColumnDefinitions={t =>
          createColumnDefinitions(t, contractProvisionsStore)
        }
        filterUIOverrides={filterUIOverrides}
        onRowClicked={handleRowClick(contractProvisionsStore)}
        testIdKey={contractIdKey}
        customActions={
          <Button
            testIdKey={ContractProvisionsRouteSelectors.createButtonKey}
            iconBefore={<StandardIcon type="create" />}
            onClick={handleCreate(contractProvisionsStore)}
          >
            {t(`${TRANS_BASE}.createButton`)}
          </Button>
        }
        urlSync={{
          routePattern: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS,
          urlState,
          routeParams: { contractId }
        }}
      />
    )
  }
)
