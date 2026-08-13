import type { ICellRendererParams } from 'ag-grid-community'
import { DisplayValue } from '@/service-design-system'
import type { EhrConnectionRowData } from '@/src/stores/EhrConnectionStore'

/**
 * Cell renderer for the lastProcessedAt column (SQL/NextGen connection last_processed_at)
 */
export const LastProcessedAtCellRenderer = (
  params: ICellRendererParams<EhrConnectionRowData>
) => {
  const org = params.data
  const formattedDate = org?.getFormattedLastProcessedAt()

  return <DisplayValue value={formattedDate} />
}
