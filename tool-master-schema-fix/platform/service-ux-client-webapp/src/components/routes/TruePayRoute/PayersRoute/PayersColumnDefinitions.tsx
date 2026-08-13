import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { Paragraph } from '@/service-design-system'
import type { PayerEntity } from '@/src/entities/PayerEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { PayersStore } from '@/src/stores/PayersStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode, ID_COLUMN_PROPS } from '@/src/utils/agGridCellTextMode'
import {
  ContractPayerNameAndIconCellRenderer,
  type EntityWithPayerId
} from '../ContractDetailsRoute/CellRenderers'
import { PAYER_COLUMN_WIDTHS } from '../shared/columnSizing'

// Paragraph's Text base always sets its own font-family, so the ag-grid
// cell-fixed-width-value class (applied via ID_COLUMN_PROPS' cellClass) can't
// reach this text through inheritance alone; override it directly, matching
// ContractNameCellRenderer's FIXED_WIDTH_TEXT_STYLE.
const FIXED_WIDTH_TEXT_STYLE = {
  fontFamily: 'var(--font-family-code)'
} as const

/**
 * Creates column definitions for the payers grid
 * Uses PayersStore.processColumnDefinitions().
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t']
): ColDef<PayerEntity>[] => {
  const columnDefs: ColDef<PayerEntity>[] = [
    {
      field: 'name',
      // headerName set by processColumnDefinitions
      pinned: null,
      width: PAYER_COLUMN_WIDTHS.name,
      sort: 'asc',
      cellRenderer: ContractPayerNameAndIconCellRenderer<EntityWithPayerId>,
      // Transform PayerEntity to EntityWithPayerId for type-safe rendering
      cellRendererParams: (params: ICellRendererParams<PayerEntity>) => ({
        data: { payerId: params.data?.id }
      }),
      ...cellTextMode('ellipsis'),
      tooltipValueGetter: params => params.data?.name ?? ''
    },
    {
      field: 'externalPayerId',
      // headerName set by processColumnDefinitions ("Payer Id")
      pinned: null,
      // Design keeps Payer narrow and lets Payer Id absorb the leftover width
      // (it sits left of the not-yet-built Contracts/Policies columns).
      minWidth: PAYER_COLUMN_WIDTHS.externalPayerId,
      flex: 1,
      ...ID_COLUMN_PROPS,
      // Matches Payer Name's font-size (ID_COLUMN_PROPS only sets font-family)
      cellRenderer: (params: ICellRendererParams<PayerEntity>) => (
        <Paragraph variant="body" style={FIXED_WIDTH_TEXT_STYLE}>
          {params.value}
        </Paragraph>
      ),
      tooltipValueGetter: params => params.data?.externalPayerId ?? ''
    },
    {
      ...actionsColumn<PayerEntity>({
        t,
        cellRenderer: () => null
      })
    }
  ]

  return PayersStore.processColumnDefinitions(columnDefs, t)
}
