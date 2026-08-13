import { TestSelectors } from '@/library-common-resources/testing'
import { UNKNOWN_DENIAL_CODE } from '@/src/components/routes/ClaimFlowRoute/constants'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { cn } from '@/src/libs/utils'

const TRANS_BASE_FILTERS = 'routes.claimFlow.1.filters'
const TRANS_BASE_DASHBOARD = 'routes.dashboard.widget.denial_codes'

/**
 * Props for enhanced chart tooltip with count and amount
 */
interface ColoredChartTooltipProps {
  active?: boolean
  // biome-ignore lint/suspicious/noExplicitAny: Recharts payload is complex
  payload?: any
  // biome-ignore lint/suspicious/noExplicitAny: Recharts uses any for for TooltipProps, which is where this comes from
  label?: any
  color: string
  countData?: Record<string, number>
  labelText?: string
  countLabel?: TranslationKeysWithoutInterpolations
}

/**
 * Generic custom tooltip for charts showing labeled data with counts and amounts
 * Can be used for denial codes, payers, or any other categorized data
 */
export const ColoredChartTooltip = ({
  active,
  payload,
  label,
  color,
  countData,
  labelText,
  countLabel = 'common.numberOfClaims'
}: ColoredChartTooltipProps) => {
  const { t } = useTypedI18n()

  if (!active || !payload || payload.length === 0) {
    return null
  }

  const entry = payload[0]
  const amount = entry.value
  const displayLabel = labelText || label
  const displayLabelKey =
    typeof displayLabel === 'string' ? displayLabel : String(displayLabel)
  const count = countData?.[displayLabelKey]

  return (
    <div
      className={cn(
        'rounded-lg border border-[color-mix(in_srgb,var(--tokens-base-border)_50%,transparent)] bg-token-base-tooltip-bg py-2.5 shadow-xl',
        'min-w-[220px]'
      )}
      style={{ paddingLeft: '10px', paddingRight: '12px' }}
      data-testid={TestSelectors.webapp.ColoredChartTooltipSelectors.container}
    >
      <div className="flex items-stretch gap-2.5">
        <div
          className="shrink-0 rounded"
          style={{ backgroundColor: color, width: '5px' }}
          data-testid={
            TestSelectors.webapp.ColoredChartTooltipSelectors.colorBar
          }
        />
        <div
          className="flex flex-1 flex-col gap-2"
          data-testid={
            TestSelectors.webapp.ColoredChartTooltipSelectors.content
          }
        >
          <div
            className="font-bold"
            style={{
              fontSize: '14px',
              fontWeight: 700,
              color: 'var(--tokens-nav-text-sub)'
            }}
            data-testid={
              TestSelectors.webapp.ColoredChartTooltipSelectors.label
            }
          >
            {displayLabel === UNKNOWN_DENIAL_CODE
              ? t(`${TRANS_BASE_FILTERS}.denialCodes.unknownDenialCode`)
              : displayLabel}
          </div>
          <div
            className="flex items-center justify-between gap-3"
            data-testid={
              TestSelectors.webapp.ColoredChartTooltipSelectors.amountRow
            }
          >
            <span
              style={{
                fontSize: '12px',
                fontWeight: 400,
                color: 'var(--tokens-nav-text-sub)'
              }}
              data-testid={
                TestSelectors.webapp.ColoredChartTooltipSelectors.amountLabel
              }
            >
              {t('common.amount')}
            </span>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: 'var(--tokens-nav-text-sub)'
              }}
              data-testid={
                TestSelectors.webapp.ColoredChartTooltipSelectors.amountValue
              }
            >
              {t('common.currency', { amount: Number(amount) })}
            </span>
          </div>
          {count !== undefined && (
            <div
              className="flex items-center justify-between gap-3"
              data-testid={
                TestSelectors.webapp.ColoredChartTooltipSelectors.countRow
              }
            >
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 400,
                  color: 'var(--tokens-nav-text-sub)'
                }}
                data-testid={
                  TestSelectors.webapp.ColoredChartTooltipSelectors.countLabel
                }
              >
                {t(countLabel)}
              </span>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: 'var(--tokens-nav-text-sub)'
                }}
                data-testid={
                  TestSelectors.webapp.ColoredChartTooltipSelectors.countValue
                }
              >
                {count.toLocaleString()}
              </span>
            </div>
          )}
          {displayLabel === UNKNOWN_DENIAL_CODE && (
            <div
              style={{
                fontSize: '11px',
                fontWeight: 400,
                color: 'var(--tokens-nav-text-sub)',
                marginTop: '6px',
                fontStyle: 'italic'
              }}
              data-testid={
                TestSelectors.webapp.ColoredChartTooltipSelectors.unknownNote
              }
            >
              {t(`${TRANS_BASE_DASHBOARD}.unknownCarcTooltipNote`)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
