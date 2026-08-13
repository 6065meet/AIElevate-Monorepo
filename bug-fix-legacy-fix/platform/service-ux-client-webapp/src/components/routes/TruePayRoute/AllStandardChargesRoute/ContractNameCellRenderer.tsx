import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Paragraph } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'

interface ContractNameCellRendererProps {
  contractId: string | null | undefined
  allStandardChargesStore: AllStandardChargesStore
}

/**
 * Cell renderer for displaying contract name
 * Retrieves contract data from the singleton ContractsStore via useStores
 * Triggers loading via AllStandardChargesStore to ensure data is available
 */
export const ContractNameCellRenderer = observer(
  ({ contractId, allStandardChargesStore }: ContractNameCellRendererProps) => {
    const { contractsStore } = useStores()
    const { t } = useTypedI18n()

    // Get contract name from the singleton ContractsStore (observable)
    const contractName = contractId
      ? contractsStore.getContractById(contractId)?.contract_name
      : null

    // Get loader store for this contract (observable, will trigger re-render when loading state changes)
    const loader = contractId
      ? allStandardChargesStore.getContractLoader(contractId)
      : null

    useEffect(() => {
      if (!contractId) {
        return
      }

      // Ensure contract name is loaded (store handles caching logic)
      allStandardChargesStore.ensureContractNameLoaded(contractId)
    }, [contractId, allStandardChargesStore])

    if (!contractId) {
      return (
        <Paragraph
          variant="b3"
          data-testid={
            TestSelectors.pages.AllStandardChargesRouteSelectors
              .contractNameCell.noContractKey
          }
        >
          {t('routes.truePay.allStandardCharges.contractNameCell.noContract')}
        </Paragraph>
      )
    }

    if (loader?.isLoading) {
      return (
        <Paragraph
          variant="b3"
          className="text-muted-foreground italic"
          data-testid={
            TestSelectors.pages.AllStandardChargesRouteSelectors
              .contractNameCell.loadingKey
          }
        >
          {t(
            'routes.truePay.allStandardCharges.contractNameCell.loadingContract'
          )}
        </Paragraph>
      )
    }

    return (
      <Paragraph
        variant="b3"
        data-testid={
          TestSelectors.pages.AllStandardChargesRouteSelectors.contractNameCell
            .containerKey
        }
        data-testid-key={contractId}
        className={loader?.isError ? 'text-error' : ''}
        title={
          loader?.isError ? `Error loading contract: ${contractId}` : undefined
        }
      >
        {contractName ?? contractId}
      </Paragraph>
    )
  }
)
