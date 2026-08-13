import { DollarSignIcon, PercentIcon } from 'lucide-react'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { cn } from '@/src/libs/utils'

/**
 * Gets the color for a unit type (percentage or dollar)
 */
export const getUnitColor = (unit: 'percentage' | 'dollar'): string => {
  return unit === 'percentage'
    ? 'var(--tokens-chart-violet-line, #BB4C9C)'
    : 'var(--tokens-chart-blue-line, #00B1E5)'
}

/**
 * Cell renderer for the unit icon column displaying percentage or dollar icon
 * with color coding: violet for percentage, blue for dollar
 */
export const UnitIconCellRenderer = ({
  data,
  iconSize = 16,
  iconColor = getUnitColor(data.amountUnit),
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
      {data.amountUnit === 'percentage' ? (
        <PercentIcon size={iconSize} style={{ color: iconColor }} />
      ) : (
        <DollarSignIcon size={iconSize} style={{ color: iconColor }} />
      )}
    </div>
  )
}
