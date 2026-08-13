import type { Schemas } from '@/library-common-resources/schemas'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { Button, Tooltip, TooltipTrigger } from '@/service-design-system'
import { EMPTY_VALUE_DISPLAY } from '@/src/components/ui/DisplayValue'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import MetricTag from './MetricTag'

interface ClaimDetailAmountsProps {
  data: Schemas.PaymentBreakdown
  isNested: boolean
  hidePotentialAmount?: boolean
  adjustedAmount?: number
}

export default function ClaimDetailAmounts({
  data,
  isNested,
  hidePotentialAmount,
  adjustedAmount
}: ClaimDetailAmountsProps) {
  const { t } = useTypedI18n()
  return (
    <div
      className={`flex flex-row border-[#CACACA] dark:border-gray-500 ${isNested ? 'border-y -mx-4' : 'border rounded-[6px] mb-6'}`}
    >
      {[
        {
          key: 'billedAmount' as const,
          tooltipKey: 'billedAmountTooltip' as const,
          value: data.billed_amount ?? EMPTY_VALUE_DISPLAY,
          iconVariant: 'landmark' as const
        },
        {
          key: 'allowedAmount' as const,
          tooltipKey: 'allowedAmountTooltip' as const,
          value: data.allowed_amount ?? EMPTY_VALUE_DISPLAY,
          iconVariant: 'file-check' as const
        },
        {
          key: 'paidAmount' as const,
          tooltipKey: 'paidAmountTooltip' as const,
          value: data.paid_amount ?? EMPTY_VALUE_DISPLAY,
          variant: 'positive' as const,
          iconVariant: 'check' as const
        },
        ...(adjustedAmount !== undefined
          ? [
              {
                key: 'adjustedAmount' as const,
                tooltipKey: 'adjustedAmountTooltip' as const,
                value: adjustedAmount ?? EMPTY_VALUE_DISPLAY,
                variant: 'warning' as const,
                iconVariant: 'settings2' as const
              }
            ]
          : []),
        {
          key: 'deniedAmount' as const,
          tooltipKey: 'deniedAmountTooltip' as const,
          value: data.denied_amount ?? EMPTY_VALUE_DISPLAY,
          variant: 'negative' as const,
          iconVariant: 'ban' as const
        },
        ...(!hidePotentialAmount &&
        data.potential_amount &&
        data.potential_amount > 0
          ? [
              {
                key: 'potentialAmount' as const,
                tooltipKey: 'potentialAmountTooltip' as const,
                value: data.potential_amount ?? EMPTY_VALUE_DISPLAY,
                variant: 'positive' as const,
                iconVariant: 'trending-up' as const
              }
            ]
          : [])
      ].map((metric, index) => (
        <div
          key={metric.key}
          className={`flex-1 flex flex-col items-start justify-center ${index ? 'border-l border-[#CACACA] dark:border-gray-500' : ''}`}
        >
          <TooltipTrigger>
            <Button
              variant="ghost"
              className="w-full h-auto p-4 justify-start font-normal"
              aria-label={`metric-${metric.key}`}
            >
              <div
                className="text-xs mb-2 opacity-80 w-full text-left"
                data-testid={ClaimFlowRouteSelectors.metricAmountLabel}
                data-testid-key={metric.key}
              >
                {t(`routes.claimFlow.claim.metrics.${metric.key}`)}
              </div>
              <div className="flex items-center justify-start w-full">
                {typeof metric.value === 'number' && (
                  <MetricTag
                    currency={true}
                    value={metric.value}
                    variant={metric.variant}
                    iconVariant={metric.iconVariant}
                    data-testid={ClaimFlowRouteSelectors.metricAmountValue}
                    data-testid-key={metric.key}
                  />
                )}
              </div>
            </Button>
            <Tooltip>
              {t(`routes.claimFlow.claim.metrics.${metric.tooltipKey}`)}
            </Tooltip>
          </TooltipTrigger>
        </div>
      ))}
    </div>
  )
}
