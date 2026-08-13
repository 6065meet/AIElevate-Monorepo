import type { RowClassParams } from 'ag-grid-community'
import { EMPTY_VALUE_DISPLAY } from '@/service-design-system'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { isNumber } from '@/src/utils/typeGuards'

const TRANS_BASE = 'routes.claimFlow.2' as const

type TranslateFn = UseTypedI18n['t']

/** Days-until-due values below this threshold render with urgent styling. */
export const CLAIM_FLOW_V2_DAYS_UNTIL_DUE_URGENT_THRESHOLD = 14

/**
 * The slice of a claim flow v2 grid row the expired-row treatment reads. Every
 * claim/encounter/service entity exposes `daysUntilDue`, so the row-class hook
 * and the dimmed cell renderers constrain to this instead of casting `data`.
 */
export interface ClaimFlowV2DaysUntilDueRow {
  daysUntilDue: number | null
}

/**
 * A claim/encounter/service is expired once its appeal deadline is in the past,
 * i.e. the days-until-due count has gone negative. Zero means "due today", which
 * is urgent but still actionable, so it is deliberately not expired.
 */
export function isClaimFlowV2Expired(daysUntilDue: unknown): boolean {
  return isNumber(daysUntilDue) && daysUntilDue < 0
}

/**
 * The single source of truth for the Days Until Due display string, shared by
 * the cell renderer and the cell tooltip so the two can never drift.
 * Expired rows read "Expired 14 days ago" rather than the raw "-14 days", which
 * users had to mentally translate.
 */
export function formatClaimFlowV2DaysUntilDue(
  value: unknown,
  t: TranslateFn
): string {
  if (!isNumber(value)) {
    return EMPTY_VALUE_DISPLAY
  }

  if (isClaimFlowV2Expired(value)) {
    return t(`${TRANS_BASE}.expired.cellValue`, { count: Math.abs(value) })
  }

  return t('common.unitsFull.days', { count: value })
}

// Expired rows are de-emphasised so users triage the still-actionable rows
// first. Dimmed text uses the neutral token (#676369) — visibly muted but still
// WCAG AA (~5.9:1), not the lighter disabled token, because these rows stay
// clickable and their data stays readable. Plain inheriting cells (Claim ID,
// Date of Service) pick it up from the row; the payer logo is desaturated and
// faded, matching the Figma dimmed payer cell.
//
// Cells that set their own colour can't inherit this, so they opt in explicitly:
// Potential Revenue via its `dimmed` prop (Text tone="neutral"), while the Days
// Until Due cell deliberately keeps its red "Expired" treatment.
const CLAIM_FLOW_V2_EXPIRED_ROW_CLASS = [
  'text-token-neutral-text',
  '[&_img]:grayscale',
  '[&_img]:opacity-50'
].join(' ')

/**
 * Row class hook shared by every claim flow v2 grid that surfaces a
 * days-until-due value, so expired rows are dimmed identically everywhere.
 * Reads the same `daysUntilDue < 0` rule the cell renderer uses.
 */
export function getClaimFlowV2ExpiredRowClass<
  TData extends ClaimFlowV2DaysUntilDueRow
>(params: Pick<RowClassParams<TData>, 'data'>): string {
  return isClaimFlowV2Expired(params.data?.daysUntilDue)
    ? CLAIM_FLOW_V2_EXPIRED_ROW_CLASS
    : ''
}
