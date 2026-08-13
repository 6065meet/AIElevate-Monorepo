import { observer } from 'mobx-react-lite'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface ContractNameDisplayProps {
  contract?: ContractDomain.Contract
  contractId?: string
  className?: string
  'data-testid'?: string
  'data-testid-key'?: string
}

/**
 * Observer component that displays a contract name.
 * Resolves contract data from ContractsStore when a contractId is provided,
 * but relies on existing cached data and does not initiate loading itself.
 */
export const ContractNameDisplay = observer(
  ({
    contract,
    contractId,
    className,
    'data-testid': dataTestId,
    'data-testid-key': dataTestIdKey
  }: ContractNameDisplayProps) => {
    const { contractsStore } = useStores()
    const { warn } = useDebugLog()
    const { t } = useTypedI18n()

    // Warn if neither contract nor contractId is provided
    if (!contract && !contractId) {
      warn(
        'ContractNameDisplay: Neither contract nor contractId prop was provided'
      )
    }

    // If contract is provided directly, use it
    // Otherwise, look up contract by ID from the store
    const resolvedContract =
      contract ||
      (contractId ? contractsStore.getContractById(contractId) : undefined)

    return (
      <span
        className={className}
        data-testid={dataTestId}
        data-testid-key={dataTestIdKey}
      >
        {resolvedContract ? (
          <span className="truncate">{resolvedContract.contract_name}</span>
        ) : (
          <span className="truncate text-muted-foreground">
            {t('common.unknownContractName')}
          </span>
        )}
      </span>
    )
  }
)
