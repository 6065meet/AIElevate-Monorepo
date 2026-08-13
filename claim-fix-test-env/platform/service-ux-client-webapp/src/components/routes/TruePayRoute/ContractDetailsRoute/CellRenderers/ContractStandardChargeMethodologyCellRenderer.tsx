import {
  CalendarIcon,
  ClipboardCheckIcon,
  DollarSignIcon,
  EllipsisIcon,
  PercentIcon
} from 'lucide-react'
import { match } from 'ts-pattern'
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
  return match(methodology)
    .with('case rate', () => 'var(--tokens-chart-blue-line, #00B1E5)')
    .with(
      'percent of total billed charges',
      () => 'var(--tokens-chart-violet-line, #BB4C9C)'
    )
    .with('fee schedule', () => 'var(--tokens-chart-green-line, #2A9D90)')
    .with('per diem', () => 'var(--tokens-chart-purple-line, #8266AC)')
    .with('other', () => 'var(--tokens-chart-orange-line, #E76E50)')
    .exhaustive()
}

/**
 * Gets the icon component for a methodology type
 */
const getMethodologyIcon = (methodology: Methodology) => {
  return match(methodology)
    .with('case rate', () => DollarSignIcon)
    .with('percent of total billed charges', () => PercentIcon)
    .with('fee schedule', () => ClipboardCheckIcon)
    .with('per diem', () => CalendarIcon)
    .with('other', () => EllipsisIcon)
    .exhaustive()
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
