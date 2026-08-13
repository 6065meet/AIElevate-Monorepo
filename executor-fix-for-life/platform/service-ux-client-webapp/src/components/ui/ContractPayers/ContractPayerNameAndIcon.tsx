import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Paragraph } from '@/service-design-system'
import type { PayerEntity } from '@/src/entities/PayerEntity'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { cn } from '@/src/libs/utils'
import { ContextHelp } from '../ContextHelp'
import DisplayValue from '../DisplayValue'
import { ContractPayerIcon } from './ContractPayerIcon'

interface ContractPayerNameAndIconProps {
  payer?: PayerEntity
  payerId?: string
  testId?: string // generally, just pass testIdKey instead so that the testId is consistent with other components in the same context
  testIdKey?: string
  showTooltip?: boolean
  className?: string
}

/**
 * Displays payer icon/avatar with name.
 * - Shows icon + name if payer is found in PayersStore
 * - Shows "Unknown" text (no icon) if payer is not found
 */
export const ContractPayerNameAndIcon = observer(
  ({
    payer,
    payerId,
    showTooltip = false,
    className,
    testId,
    testIdKey
  }: ContractPayerNameAndIconProps) => {
    const { payersStore } = useStores()
    const { warn } = useDebugLog()

    // Warn if neither payer nor payerId is provided
    if (!payer && !payerId) {
      warn('ContractPayerNameAndIcon: No payer or payerId was provided')
    }

    // If payer is provided directly, use it
    // Otherwise, look up payer by ID from the store
    const resolvedPayer =
      payer || (payerId ? payersStore.getPayerById(payerId) : undefined)
    const wrapperClassName = cn('flex items-center gap-2', className)
    const wrapperTestId =
      testId ?? TestSelectors.webapp.ContractPayerNameAndIconSelectors.root
    const wrapperTestIdKey = testIdKey
    return (
      <DisplayValue
        value={resolvedPayer}
        render={resolvedPayer => (
          <ContextHelp
            content={resolvedPayer.name}
            data-testid={wrapperTestId}
            data-testid-key={wrapperTestIdKey}
            className={wrapperClassName}
            isDisabled={!showTooltip}
          >
            <span
              className={wrapperClassName}
              data-testid={wrapperTestId}
              data-testid-key={wrapperTestIdKey}
            >
              <span className="flex-shrink-0">
                <ContractPayerIcon
                  parentPayer={resolvedPayer.parentPayer}
                  payerName={resolvedPayer.name}
                />
              </span>
              <Paragraph className="flex-1 truncate">
                {resolvedPayer.name}
              </Paragraph>
            </span>
          </ContextHelp>
        )}
        fallback={
          <Paragraph className="flex-1 truncate text-muted-foreground">
            {payersStore.t('common.unknown')}
          </Paragraph>
        }
      />
    )
  }
)
