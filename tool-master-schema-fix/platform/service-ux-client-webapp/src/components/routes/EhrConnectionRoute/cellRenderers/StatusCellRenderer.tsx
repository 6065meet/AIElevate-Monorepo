import type { ICellRendererParams } from 'ag-grid-community'
import { BasicTag, BasicTagGroup, DisplayValue } from '@/service-design-system'
import { ErrorStatusBadgeWithTooltip } from '@/src/components/ui/ErrorStatusBadgeWithTooltip'
import type {
  EhrConnectionRowData,
  EhrConnectionStore
} from '@/src/stores/EhrConnectionStore'

/**
 * Props for the status cell renderer factory
 */
interface CreateStatusCellRendererProps {
  ehrConnectionStore: EhrConnectionStore
}

/**
 * Cell renderer factory for the status column
 */
export const createStatusCellRenderer = ({
  ehrConnectionStore
}: CreateStatusCellRendererProps) => {
  return (params: ICellRendererParams<EhrConnectionRowData>) => {
    const status = params.data?.status

    return (
      <DisplayValue
        value={status}
        name="status"
        render={rowStatus => {
          const className = ehrConnectionStore.getStatusClasses(rowStatus)
          const tagItem = {
            id: rowStatus,
            name: ehrConnectionStore.getStatusLabel(rowStatus)
          }

          if (rowStatus === 'error') {
            // No inline tooltipContent on purpose: the error message shows
            // as the CELL's tooltip (column tooltipValueGetter — hover via
            // ag-grid, keyboard focus via the DataGrid focus tooltip), so
            // the badge itself adds no unreachable tab stop.
            return <ErrorStatusBadgeWithTooltip label={tagItem.name} />
          }

          return (
            <div className="flex items-center gap-2">
              <BasicTagGroup
                items={[tagItem]}
                className="gap-0 relative"
                aria-label={tagItem.name}
              >
                {item => (
                  <BasicTag
                    key={item.id}
                    className={className}
                    textValue={item.name}
                    shape="pill"
                  >
                    <span className="inline-flex gap-2 items-center">
                      {item.name}
                    </span>
                  </BasicTag>
                )}
              </BasicTagGroup>
            </div>
          )
        }}
      />
    )
  }
}
