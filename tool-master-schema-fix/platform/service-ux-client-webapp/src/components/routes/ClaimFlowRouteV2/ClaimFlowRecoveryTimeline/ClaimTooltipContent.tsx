import type { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import { Stack, Text } from '@/service-design-system'
import type { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { TRANS_BASE } from './recoveryTimelineConstants'
import type { ClaimServiceLineAmount } from './recoveryTimelineTypes'
import { formatTooltipDateLabel } from './recoveryTimelineUtils'

interface ClaimTooltipContentProps {
  claim: RecoveryTimelineDomain.RecoveryTimelineClaim
  /** Per-service-line amounts for this claim (breakdown mode). */
  serviceLineAmounts?: ReadonlyArray<ClaimServiceLineAmount>
  /** When true, show per-service breakdown instead of billed/denied/recovered. */
  showBreakdown: boolean
  currencyFormatter: (amount: number) => string
  t: ReturnType<typeof useTypedI18n>['t']
  displayId: string
}

/**
 * Shared tooltip content for claim reference lines and claim tags.
 *
 * Two modes:
 * - Aggregate (showBreakdown=false): Billed / Denied / Recovered
 * - Breakdown (showBreakdown=true): per-service-line recovered + Total Recovered
 *
 * Color tokens:
 * - Claim ID: Text variant="strong" (--tokens-base-text, bold)
 * - Date: custom --tokens-nav-text-sub
 * - Labels (Billed, Denied, service names): Text variant="normal" (--tokens-nav-head)
 * - Billed amount: Text variant="strong" (--tokens-base-text, bold)
 * - Denied amount: Text variant="error" (--tokens-error-base, bold)
 * - Recovered / green amounts: Text variant="success" (--tokens-success-base, bold)
 */
export function ClaimTooltipContent({
  claim,
  serviceLineAmounts,
  showBreakdown,
  currencyFormatter,
  t,
  displayId
}: ClaimTooltipContentProps) {
  const dateLabel = formatTooltipDateLabel(claim.date, t)

  // The breakdown total sums only the service lines actually shown (the selected
  // ones), so it always matches the rows above it even when the picker hides some.
  const breakdownTotal =
    serviceLineAmounts?.reduce((sum, line) => sum + line.recoveredAmount, 0) ??
    0

  return (
    <div className="flex flex-col gap-1.5 px-1 py-0.5">
      {/* Header: Claim ID + Date */}
      <Stack direction="row" spacing={1.5} alignItems="baseline">
        <Text variant="strong" className="text-base">
          {displayId}
        </Text>
        <Text variant="sub-text" className="text-token-nav-text-sub">
          {dateLabel}
        </Text>
      </Stack>

      {showBreakdown && serviceLineAmounts ? (
        /* Breakdown mode: per-service-line recovered amounts */
        <>
          <Stack spacing={0.5}>
            {serviceLineAmounts.map(line => (
              <Stack
                key={line.id}
                direction="row"
                spacing={1}
                alignItems="center"
                className="justify-between"
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: line.color }}
                  />
                  <Text variant="normal">{line.label}</Text>
                </Stack>
                <Text variant="success" className="tabular-nums">
                  {currencyFormatter(line.recoveredAmount)}
                </Text>
              </Stack>
            ))}
          </Stack>

          {/* Separator + Total */}
          <div
            className="border-t pt-1.5"
            style={{ borderTopColor: 'var(--tokens-base-border)' }}
          >
            <Stack
              direction="row"
              alignItems="center"
              className="justify-between"
            >
              <Text variant="strong">
                {t(`${TRANS_BASE}.chart.tooltip.totalRecovered`)}
              </Text>
              <Text variant="success" className="tabular-nums">
                {currencyFormatter(breakdownTotal)}
              </Text>
            </Stack>
          </div>
        </>
      ) : (
        /* Aggregate mode: Billed / Denied / Recovered */
        <Stack spacing={0.5}>
          <Stack
            direction="row"
            alignItems="center"
            className="justify-between"
          >
            <Text variant="normal">
              {t(`${TRANS_BASE}.chart.tooltip.billed`)}
            </Text>
            <Text variant="strong" className="tabular-nums">
              {currencyFormatter(claim.billedAmount)}
            </Text>
          </Stack>
          <Stack
            direction="row"
            alignItems="center"
            className="justify-between"
          >
            <Text variant="normal">
              {t(`${TRANS_BASE}.chart.tooltip.denied`)}
            </Text>
            <Text variant="error" className="tabular-nums">
              {currencyFormatter(claim.deniedAmount)}
            </Text>
          </Stack>
          <Stack
            direction="row"
            alignItems="center"
            className="justify-between"
          >
            <Text variant="normal">
              {t(`${TRANS_BASE}.chart.tooltip.recovered`)}
            </Text>
            <Text variant="success" className="tabular-nums">
              {currencyFormatter(claim.recoveredAmount)}
            </Text>
          </Stack>
        </Stack>
      )}
    </div>
  )
}
