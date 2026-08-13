import type { ICellRendererParams } from 'ag-grid-community'
import { Info } from 'lucide-react'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import DisplayValue from '@/src/components/ui/DisplayValue'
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
    const errorCode = params.data?.errorCode

    return (
      <DisplayValue
        value={status}
        name="status"
        render={status => {
          const className = ehrConnectionStore.getStatusClasses(status)
          const tagItem = {
            id: status,
            name: ehrConnectionStore.getStatusLabel(status)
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
                  >
                    <span className="inline-flex gap-2 items-center">
                      {item.name}
                      {status === 'error' && errorCode && <Info size={16} />}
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
