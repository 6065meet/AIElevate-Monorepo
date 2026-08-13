import {
  CalendarIcon,
  DollarSignIcon,
  FileTextIcon,
  HelpCircleIcon,
  type LucideIcon,
  PercentIcon
} from 'lucide-react'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'

/**
 * Mapping of methodology types to their corresponding Lucide icons
 */
const METHODOLOGY_ICON_MAP: Record<
  ContractDomain.ContractMethodologyEnum,
  LucideIcon
> = {
  'percent of total billed charges': PercentIcon,
  'fee schedule': FileTextIcon,
  'case rate': DollarSignIcon,
  'per diem': CalendarIcon,
  other: HelpCircleIcon
}

/**
 * Gets the color for a methodology type
 */
const METHODOLOGY_COLOR_MAP: Record<
  ContractDomain.ContractMethodologyEnum,
  string
> = {
  'percent of total billed charges': 'var(--tokens-chart-violet-line, #BB4C9C)',
  'fee schedule': 'var(--tokens-chart-blue-line, #00B1E5)',
  'case rate': 'var(--tokens-chart-green-line, #00C896)',
  'per diem': 'var(--tokens-chart-orange-line, #FF8C42)',
  other: 'var(--tokens-chart-gray-line, #6B7280)'
}

interface StandardChargeMethodologyIconProps {
  methodology: ContractDomain.ContractMethodologyEnum | undefined | null
  size?: number
  className?: string
  showBackground?: boolean
  padding?: number
}

/**
 * Renders an icon for a given methodology type with optional colored background
 * Can be used standalone or within other components
 */
export const StandardChargeMethodologyIcon = ({
  methodology,
  size = 16,
  className,
  showBackground = true,
  padding = 4
}: StandardChargeMethodologyIconProps) => {
  if (!methodology) return null

  const IconComponent = METHODOLOGY_ICON_MAP[methodology]
  const color = METHODOLOGY_COLOR_MAP[methodology]

  if (!IconComponent) return null

  if (!showBackground) {
    return <IconComponent size={size} className={className} style={{ color }} />
  }

  const circleSize = size + padding * 2

  return (
    <div
      className={className}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '50%',
        backgroundColor: `color-mix(in srgb, ${color} 10%, transparent)`,
        width: `${circleSize}px`,
        height: `${circleSize}px`,
        padding: `${padding}px`,
        flexShrink: 0
      }}
    >
      <IconComponent size={size} style={{ color }} />
    </div>
  )
}
