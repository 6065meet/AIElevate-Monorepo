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
const TRANS_BASE = 'routes.truePay.allStandardCharges.contractNameCell' as const

// Paragraph's Text base always sets its own font-family, so the ag-grid
// cell-fixed-width-value class (applied via the ColDef's cellClass) can't
// reach this text through inheritance alone; override it directly, matching
// the mechanism DisplayValue uses internally for its `name="code"` styling.
const FIXED_WIDTH_TEXT_STYLE = {
  fontFamily: 'var(--font-family-code)'
} as const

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
          variant="caption"
          truncate
          style={FIXED_WIDTH_TEXT_STYLE}
          data-testid={
            TestSelectors.pages.AllStandardChargesRouteSelectors
              .contractNameCell.noContractKey
          }
        >
          {t(`${TRANS_BASE}.noContract`)}
        </Paragraph>
      )
    }

    if (loader?.isLoading) {
      return (
        <Paragraph
          variant="caption"
          tone="muted"
          truncate
          style={FIXED_WIDTH_TEXT_STYLE}
          data-testid={
            TestSelectors.pages.AllStandardChargesRouteSelectors
              .contractNameCell.loadingKey
          }
        >
          <em>{t(`${TRANS_BASE}.loadingContract`)}</em>
        </Paragraph>
      )
    }

    return (
      <Paragraph
        variant="caption"
        tone={loader?.isError ? 'error' : 'default'}
        truncate
        style={FIXED_WIDTH_TEXT_STYLE}
        data-testid={
          TestSelectors.pages.AllStandardChargesRouteSelectors.contractNameCell
            .containerKey
        }
        data-testid-key={contractId}
      >
        {contractName ?? contractId}
      </Paragraph>
    )
  }
)
