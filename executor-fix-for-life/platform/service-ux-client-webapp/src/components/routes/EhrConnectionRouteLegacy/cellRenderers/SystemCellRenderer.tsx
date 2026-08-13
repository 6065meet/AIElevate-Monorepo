import type { ICellRendererParams } from 'ag-grid-community'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import DisplayValue from '@/src/components/ui/DisplayValue'
import type { EhrConnectionRowDataLegacy } from '@/src/stores/EhrConnectionStoreLegacy'

/**
 * Cell renderer for the system column
 */
export const SystemCellRenderer = (
  params: ICellRendererParams<EhrConnectionRowDataLegacy>
) => {
  const system = params.data?.system

  return (
    <DisplayValue
      value={system}
      render={system => {
        const className =
          'text-bold bg-[#F5F5F5] dark:bg-[#2A2A2A] text-[#000000] dark:text-[#fff]'
        const tagItem = { id: system, name: system }

        return (
          <BasicTagGroup
            items={[tagItem]}
            className="gap-0"
            aria-label={tagItem.name}
          >
            {item => (
              <BasicTag key={item.id} className={className}>
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>
        )
      }}
    />
  )
}
