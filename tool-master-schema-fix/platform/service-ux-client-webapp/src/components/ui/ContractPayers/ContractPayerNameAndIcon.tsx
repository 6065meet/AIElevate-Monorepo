import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  DisplayValue,
  Paragraph,
  type ParagraphVariant
} from '@/service-design-system'
import { PayerEntity } from '@/src/entities/PayerEntity'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { cn } from '@/src/libs/utils'
import { ContextHelp } from '../ContextHelp'
import { ContractPayerIcon } from './ContractPayerIcon'

interface ContractPayerNameAndIconProps {
  payer?: PayerEntity
  payerId?: string
  payerName?: string | null
  testId?: string // generally, just pass testIdKey instead so that the testId is consistent with other components in the same context
  testIdKey?: string
  showTooltip?: boolean
  className?: string
  /** Controls the text size of the payer name. Defaults to 'caption' for compact contexts (filters, drawers).
   *  Pass 'body' when used inside AG Grid cells to match the standard cell font size.
   */
  textVariant?: ParagraphVariant
}

/**
 * Displays payer icon/avatar with name.
 * - Shows icon + name if payer is found in PayersStore
 * - Shows payerName as text (no icon) if payer is not found in store but payerName is provided
 * - Shows "Unknown" text if neither payer nor payerName is available
 */
export const ContractPayerNameAndIcon = observer(
  ({
    payer,
    payerId,
    payerName,
    showTooltip = false,
    className,
    testId,
    testIdKey,
    textVariant = 'caption'
  }: ContractPayerNameAndIconProps) => {
    const { payersStore } = useStores()
    const { warn } = useDebugLog()

    // Warn if none of payer, payerId, or payerName is provided
    if (!payer && !payerId && !payerName) {
      warn(
        'ContractPayerNameAndIcon: No payer, payerId, or payerName was provided'
      )
    }

    // When payerName is present, derive parentPayer locally — no store lookup needed.
    // Fall back to getPayerById only when we have payerId but no payerName
    // (e.g. contracts grid, provisions grid where the entity has no payerName field).
    const resolvedPayer = !payerName
      ? payer || (payerId ? payersStore.getPayerById(payerId) : undefined)
      : payer
    const wrapperClassName = cn('flex items-center gap-2', className)
    const wrapperTestId =
      testId ?? TestSelectors.webapp.ContractPayerNameAndIconSelectors.root
    const wrapperTestIdKey = testIdKey
    const displayName = payerName ?? resolvedPayer?.name
    const parentPayer = payerName
      ? PayerEntity.getParentPayerFromName(payerName)
      : resolvedPayer?.parentPayer
    return (
      <DisplayValue
        value={displayName}
        render={name => (
          <ContextHelp
            content={name}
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
                <ContractPayerIcon parentPayer={parentPayer} payerName={name} />
              </span>
              <Paragraph grow truncate variant={textVariant}>
                {name}
              </Paragraph>
            </span>
          </ContextHelp>
        )}
        fallback={
          <Paragraph grow truncate tone="muted" variant={textVariant}>
            {payersStore.t('common.unknown')}
          </Paragraph>
        }
      />
    )
  }
)
