import { TrendingUp } from 'lucide-react'
import { TestSelectors } from '@/library-common-resources/testing'
import { DisplayValue, Stack, Text } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

// success/icon per the Claim Flow Figma bindings — deliberately a step
// stronger than the success/text the amount uses.
const TRENDING_UP_ICON_SUCCESS_COLOR_CLASS = 'text-token-success-icon'
const TRENDING_UP_ICON_NEUTRAL_COLOR_CLASS = 'text-token-base-text'
// De-emphasised amount + icon, e.g. an expired claim's row. Neutral (not the
// lighter disabled token) so it stays AA-readable — the row is still clickable.
const DIMMED_ICON_COLOR_CLASS = 'text-token-neutral-text'

export interface PotentialRevenueValueProps {
  /** The potential revenue amount. Bold and green with a trending-up icon when > 0, non-bold neutral with the icon when 0, bold neutral (no icon) when < 0. */
  value: number | null | undefined
  /** Disambiguates the testid when this component is rendered more than once on a page (e.g. once per grid row). */
  testIdKey?: string
  /** Renders the amount and its icon in the disabled tone, keeping the value's scale — for de-emphasised rows (e.g. expired claims). */
  dimmed?: boolean
}

/**
 * Standardized display for potential revenue amounts, shared across every
 * surface (grids, cards, widgets) that renders this value so the styling
 * stays consistent: bold text, colored green with a trending-up icon when
 * the amount is positive; non-bold neutral text with the same icon when
 * zero, so it doesn't draw attention; bold neutral text with no icon when
 * negative.
 */
export function PotentialRevenueValue({
  value,
  testIdKey,
  dimmed = false
}: PotentialRevenueValueProps) {
  const { t } = useTypedI18n()

  return (
    <DisplayValue
      value={value}
      testId={TestSelectors.webapp.PotentialRevenueValueSelectors.container}
      testIdKey={testIdKey}
      render={resolvedValue => {
        const isPositive = resolvedValue > 0
        const isZero = resolvedValue === 0
        // Dimmed amounts drop the emphasis entirely — a bold, de-prioritised
        // value is contradictory — so they render at the same size but non-bold
        // (sub-text) in the neutral tone. Otherwise the value's own weighting
        // stands: bold success/strong, non-bold normal.
        const variant = dimmed
          ? 'sub-text'
          : isPositive
            ? 'success'
            : isZero
              ? 'normal'
              : 'strong'
        const currencyString = t('common.unitsFull.currency', {
          count: resolvedValue
        })

        return (
          <Stack
            component="span"
            direction="row"
            spacing={0.5}
            alignItems="center"
            testId={
              TestSelectors.webapp.PotentialRevenueValueSelectors.container
            }
            testIdKey={testIdKey}
          >
            {(isPositive || isZero) && (
              <TrendingUp
                size={14}
                aria-hidden
                className={
                  dimmed
                    ? DIMMED_ICON_COLOR_CLASS
                    : isPositive
                      ? TRENDING_UP_ICON_SUCCESS_COLOR_CLASS
                      : TRENDING_UP_ICON_NEUTRAL_COLOR_CLASS
                }
              />
            )}
            <Text variant={variant} tone={dimmed ? 'neutral' : undefined}>
              {currencyString}
            </Text>
          </Stack>
        )
      }}
    />
  )
}
