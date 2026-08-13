import { useNavigate, useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { createModifiersFilterOverrides } from '../../shared/createModifiersFilterOverrides'
import { createColumnDefinitions } from './ContractModifiersColumnDefinitions'

const ContractModifiersRouteSelectors =
  TestSelectors.webapp.ContractModifiersRouteSelectors

interface ContractModifiersRouteProps {
  contractId: string
}

export const ContractModifiersRoute = observer(
  ({ contractId }: ContractModifiersRouteProps) => {
    const { t } = useTypedI18n()
    const { contractsStore } = useStores()
    const navigate = useNavigate()
    const contractModifiersStore = contractsStore.getModifiersStore(contractId)
    const urlState = useSearch({
      from: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS
    })

    // Create filter UI overrides with store instance
    const filterUIOverrides = useMemo(
      () => createModifiersFilterOverrides(contractModifiersStore),
      [contractModifiersStore]
    )

    const handleCreateModifier = () => {
      navigate({
        to: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS_NEW,
        params: { contractId }
      })
    }

    return (
      <DataGrid
        store={contractModifiersStore}
        createColumnDefinitions={createColumnDefinitions}
        filterUIOverrides={filterUIOverrides}
        customActions={
          <Button
            testIdKey={ContractModifiersRouteSelectors.createButtonKey}
            variant="outline"
            subVariant="primary"
            iconBefore={<Plus size={16} />}
            onClick={handleCreateModifier}
          >
            {t(
              'routes.truePay.contractDetails.contractId.modifiers.toolbar.createButton'
            )}
          </Button>
        }
        urlSync={{
          routePattern: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS,
          urlState,
          routeParams: { contractId }
        }}
      />
    )
  }
)
