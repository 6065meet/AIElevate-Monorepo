import { useNavigate, useSearch } from '@tanstack/react-router'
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
import { createPayerFilterOptionRenderer } from '../../shared/PayerFilterRenderer'
import { createColumnDefinitions } from './ContractProvisionsColumnDefinitions'
import type { ContractProvisionFilterKey } from './schemas'

const ContractProvisionsRouteSelectors =
  TestSelectors.webapp.ContractProvisionsRouteSelectors

interface ContractProvisionsRouteProps {
  contractId: string
}

export const ContractProvisionsRoute = observer(
  ({ contractId }: ContractProvisionsRouteProps) => {
    const { t } = useTypedI18n()
    const { contractsStore, payersStore } = useStores()
    const navigate = useNavigate()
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

    const handleCreateProvision = () => {
      navigate({
        to: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS_NEW,
        params: { contractId }
      })
    }

    const contractIdKey = contractId

    return (
      <DataGrid
        store={contractProvisionsStore}
        createColumnDefinitions={t =>
          createColumnDefinitions(t, contractProvisionsStore)
        }
        filterUIOverrides={filterUIOverrides}
        testIdKey={contractIdKey}
        customActions={
          <Button
            testIdKey={ContractProvisionsRouteSelectors.createButtonKey}
            variant="outline"
            subVariant="primary"
            iconBefore={<Plus size={16} />}
            onClick={handleCreateProvision}
          >
            {t(
              'routes.truePay.contractDetails.contractId.provisions.toolbar.createButton'
            )}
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
