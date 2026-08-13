import type { CustomInnerHeaderProps } from 'ag-grid-react'
import { InfoIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { TextAndInfoTooltip } from '@/src/components/common/TextAndInfoTooltip'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

// Smaller than TextAndInfoTooltip's 18px default so the trigger's 2px
// focus-visible ring fits inside the header cell instead of being clipped.
const HEADER_INFO_ICON_SIZE = 14

export interface DataGridColumnHeaderWithInfoProps
  extends CustomInnerHeaderProps {
  /** Tooltip body describing the column, provided via innerHeaderComponentParams */
  infoContent: ReactNode
  /** testIdKey for the info trigger and its overlay, unique per column */
  infoTestIdKey: string
}

/**
 * AG Grid inner header component that renders the column label alongside the
 * app-standard info icon (TextAndInfoTooltip) whose tooltip explains what the
 * column represents. Registered via colDef.headerComponentParams
 * .innerHeaderComponent so the default header behaviour (sorting, resizing,
 * column menu) is preserved.
 */
export function DataGridColumnHeaderWithInfo({
  displayName,
  infoContent,
  infoTestIdKey
}: DataGridColumnHeaderWithInfoProps) {
  const { t } = useTypedI18n()

  return (
    <TextAndInfoTooltip
      // Truncating span keeps the label shrinkable (matching AG Grid's native
      // header ellipsis) so a narrow column squeezes the text, never the info
      // button or its focus ring.
      label={<span className="truncate">{displayName}</span>}
      tooltip={infoContent}
      testIdKey={infoTestIdKey}
      // AG Grid wraps the inner header in .ag-header-cell-text, which has
      // overflow:hidden and hugs this component, clipping the info button's
      // focus ring (a box-shadow). The padding keeps the clip boundary clear
      // of the ring (left stays unpadded so the label keeps its alignment
      // with the other column headers), and max-w-full makes the container
      // shrink into the truncating label instead of overflowing on the
      // button side when the column is narrow.
      className="max-w-full py-1 pr-1"
      infoTooltipProps={{
        icon: <InfoIcon size={HEADER_INFO_ICON_SIZE} aria-hidden />,
        // Slight padding so the focus-visible ring surrounds the icon with a
        // gap instead of sitting directly on its edge.
        className: 'p-0.5',
        openOnHover: true,
        // Without this, clicking the info icon would also toggle the column sort.
        stopClickPropagation: true,
        ariaLabel: t('components.dataGrid.columnHeaderInfoAriaLabel', {
          column: displayName
        })
      }}
    />
  )
}
