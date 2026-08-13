import {
  CalendarIcon,
  DollarSignIcon,
  FileTextIcon,
  HelpCircleIcon,
  PercentIcon
} from 'lucide-react'
import type { z } from 'zod'
import type { Schemas } from '@/library-common-resources/schemas'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { cn } from '@/src/libs/utils'

type Methodology = z.infer<
  typeof Schemas.validators.contractStandardCharge
>['methodology']

/**
 * Gets the color for a methodology type
 */
export const getMethodologyColor = (methodology: Methodology): string => {
  switch (methodology) {
    case 'percent of total billed charges':
      return 'var(--tokens-chart-violet-line, #BB4C9C)'
    case 'fee schedule':
      return 'var(--tokens-chart-blue-line, #00B1E5)'
    case 'case rate':
      return 'var(--tokens-chart-green-line, #00C896)'
    case 'per diem':
      return 'var(--tokens-chart-orange-line, #FF8C42)'
    case 'other':
      return 'var(--tokens-chart-gray-line, #6B7280)'
    default:
      return 'var(--tokens-chart-gray-line, #6B7280)'
  }
}

/**
 * Gets the icon component for a methodology type
 */
const getMethodologyIcon = (methodology: Methodology) => {
  switch (methodology) {
    case 'percent of total billed charges':
      return PercentIcon
    case 'fee schedule':
      return FileTextIcon
    case 'case rate':
      return DollarSignIcon
    case 'per diem':
      return CalendarIcon
    case 'other':
      return HelpCircleIcon
    default:
      return HelpCircleIcon
  }
}

/**
 * Cell renderer for the methodology icon column
 * Displays an icon with color coding based on the methodology type:
 * - Percent of total billed charges: Violet (percent icon)
 * - Fee schedule: Blue (file text icon)
 * - Case rate: Green (dollar sign icon)
 * - Per diem: Orange (calendar icon)
 * - Other: Gray (help circle icon)
 */
export const ContractStandardChargeMethodologyCellRenderer = ({
  data,
  iconSize = 16,
  iconColor = getMethodologyColor(data.methodology),
  padding = 4,
  className
}: {
  data: ContractChargeEntity
  iconSize?: number
  iconColor?: string
  padding?: number
  className?: string
}) => {
  const circleSize = iconSize + padding * 2
  const IconComponent = getMethodologyIcon(data.methodology)

  return (
    <div
      className={cn('flex items-center justify-center rounded-full', className)}
      style={{
        backgroundColor: `color-mix(in srgb, ${iconColor} 10%, transparent)`,
        width: `${circleSize}px`,
        height: `${circleSize}px`,
        padding: `${padding}px`
      }}
    >
      <IconComponent size={iconSize} style={{ color: iconColor }} />
    </div>
  )
}
