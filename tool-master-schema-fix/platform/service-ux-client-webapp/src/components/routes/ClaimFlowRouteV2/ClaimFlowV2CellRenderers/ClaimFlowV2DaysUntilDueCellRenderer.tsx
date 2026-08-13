import type { ICellRendererParams } from 'ag-grid-community'
import { EMPTY_VALUE_DISPLAY } from '@/service-design-system'
import { ClaimFlowV2DaysUntilDueValue } from './ClaimFlowV2DaysUntilDueValue'

/**
 * Grid cell renderer for the Days Until Due column: shows the localized day
 * count with urgency styling, or the empty placeholder when no value exists.
 */
export function ClaimFlowV2DaysUntilDueCellRenderer(
  params: ICellRendererParams
) {
  // No due date (no appeal deadline / service end date) → show the site-wide
  // empty placeholder instead of a fabricated "0 days", matching the runtime
  // field which has no value for these rows.
  if (typeof params.value !== 'number' || Number.isNaN(params.value)) {
    return <span>{EMPTY_VALUE_DISPLAY}</span>
  }

  return <ClaimFlowV2DaysUntilDueValue value={params.value} />
}
