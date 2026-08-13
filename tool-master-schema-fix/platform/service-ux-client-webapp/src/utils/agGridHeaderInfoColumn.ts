import type { ColDef } from 'ag-grid-community'
import {
  DataGridColumnHeaderWithInfo,
  type DataGridColumnHeaderWithInfoProps
} from '@/src/components/ui/DataGrid/DataGridColumnHeaderWithInfo'

type ColumnHeaderInfoParams = Pick<
  DataGridColumnHeaderWithInfoProps,
  'infoContent' | 'infoTestIdKey'
>

/**
 * Builds the ColDef fragment that installs DataGridColumnHeaderWithInfo as the
 * column's inner header (keeping default sorting/resizing/menu behaviour) and
 * makes the info button keyboard-reachable.
 *
 * AG Grid's default header Tab handling navigates straight to the next header
 * cell, skipping focusable content inside the header. Suppression is scoped to
 * the one case that needs it — forward Tab while the header cell wrapper
 * itself is focused — so the browser's native tab order lands on the info
 * button. Every other Tab stays grid-managed: Tab off the info button and
 * Shift+Tab both go through AG Grid's own navigation, which calls
 * ensureColumnVisible and therefore keeps working when the target header cell
 * is virtualized out of the DOM (native tabbing cannot reach unrendered
 * cells). All other keys (arrows, Enter for sorting) also stay grid-managed.
 */
export const headerWithInfoColumn = (
  params: ColumnHeaderInfoParams
): Pick<ColDef, 'headerComponentParams' | 'suppressHeaderKeyboardEvent'> => ({
  headerComponentParams: {
    innerHeaderComponent: DataGridColumnHeaderWithInfo,
    innerHeaderComponentParams: params satisfies ColumnHeaderInfoParams
  },
  suppressHeaderKeyboardEvent: suppressParams => {
    const { event } = suppressParams

    // AG Grid's roving header focus sits on the .ag-header-cell element, so a
    // Tab keydown targeting that element is the "about to enter the header
    // content" case; a Tab pressed while the info button is focused bubbles up
    // with the button as its target and must stay grid-managed.
    return (
      event.key === 'Tab' &&
      !event.shiftKey &&
      event.target instanceof HTMLElement &&
      event.target.classList.contains('ag-header-cell')
    )
  }
})
