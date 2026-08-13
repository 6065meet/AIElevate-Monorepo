import type { ICellRendererParams } from 'ag-grid-community'
import { FileDown } from 'lucide-react'
import DisplayValue from '@/src/components/ui/DisplayValue'
import type { EhrConnectionRowDataLegacy } from '@/src/stores/EhrConnectionStoreLegacy'

/**
 * Cell renderer for the updatedAt column
 */
export const UpdatedAtCellRenderer = (
  params: ICellRendererParams<EhrConnectionRowDataLegacy>
) => {
  const org = params.data
  const formattedDate = org?.getFormattedUpdatedAt()

  return (
    <DisplayValue
      value={formattedDate}
      render={formattedDate => (
        <div className="inline-flex items-center w-full">
          <span>
            <FileDown size={20} className="mr-2" />
          </span>
          <span className="truncate flex-1">{formattedDate}</span>
        </div>
      )}
    />
  )
}
