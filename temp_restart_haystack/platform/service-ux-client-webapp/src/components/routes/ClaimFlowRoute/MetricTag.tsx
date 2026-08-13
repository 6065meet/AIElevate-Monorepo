import {
  BanIcon,
  CheckIcon,
  FileCheckIcon,
  LandmarkIcon,
  Settings2,
  TrendingUpIcon
} from 'lucide-react'
import type React from 'react'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import { cn } from '@/src/libs/utils'

export interface MetricTagProps {
  /** The metric value to display */
  value: number | string | undefined
  /** The variant determines the styling/color scheme */
  variant?: 'positive' | 'negative' | 'neutral' | 'warning'
  /** Optional icon to display */
  icon?: React.ReactNode
  /** Optional icon variant to avoid needing to pass a ReactNode icon */
  iconVariant?:
    | 'default'
    | 'landmark'
    | 'file-check'
    | 'check'
    | 'ban'
    | 'trending-up'
    | 'settings2'
  /** Additional CSS classes */
  className?: string
  /** Whether to show currency formatting */
  currency?: boolean
  /** Optional label for the metric */
  label?: string
  /** optional styling */
  isSquare?: boolean
  /** Test ID for the component */
  'data-testid'?: string
  /** Test ID key for the component */
  'data-testid-key'?: string
}

export interface MetricTagGroupProps {
  /** Array of metrics to display */
  metrics: MetricTagProps[]
  /** Additional CSS classes */
  className?: string
}

// Memoized currency formatter to avoid creating new instances on each render
const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

/**
 * Format the value with optional currency formatting
 */
const formatValue = (val: string | number | undefined, currency = false) => {
  if (currency && typeof val === 'number') {
    return currencyFormatter.format(val)
  }
  return val ? val.toString() : undefined
}

/**
 * Get the default icon for a variant
 */
const getDefaultIcon = (icon: React.ReactNode, iconVariant = 'default') => {
  if (icon) {
    return icon
  }
  const iconSize = 16
  switch (iconVariant) {
    case 'landmark':
      return <LandmarkIcon size={iconSize} />
    case 'file-check':
      return <FileCheckIcon size={iconSize} />
    case 'file':
      return <BanIcon size={iconSize} />
    case 'check':
      return <CheckIcon size={iconSize} />
    case 'ban':
      return <BanIcon size={iconSize} />
    case 'trending-up':
      return <TrendingUpIcon size={iconSize} />
    case 'settings2':
      return <Settings2 size={iconSize} />
    default:
      return null
  }
}

/**
 * Get variant-specific styles - centralized styling logic
 */
const getVariantStyles = (variant?: string) => {
  switch (variant) {
    case 'positive':
      return 'text-[#077D56] bg-[#DDF8DE] dark:text-[#DDF8DE] dark:bg-[#0F3B24]'
    case 'negative':
      return 'text-[#DC2626] bg-[#FDF6F6] dark:text-[#FDE6E6] dark:bg-[#5F0D0D]'
    case 'warning':
      return 'text-[#505050] bg-[#FFF6CE] dark:text-[#F8F8DD] dark:bg-[#665C36]'
    default:
      return 'text-[#252525] bg-[#F5F5F5] dark:text-[#F5F5F5] dark:bg-[#202020]'
  }
}

/**
 * Render metric content - shared between MetricTag and MetricTagGroup
 */
const MetricContent: React.FC<{
  value: string | number | undefined
  currency?: boolean
  label?: string
  icon?: React.ReactNode
}> = ({ value, currency, label, icon }) => (
  <>
    {icon && <span className="flex-shrink-0">{icon}</span>}
    <div className="flex flex-col text-sm font-bold leading-tight">
      {label && <span className="opacity-75">{label}</span>}
      <span>{formatValue(value, currency)}</span>
    </div>
  </>
)

/**
 * MetricTag - Displays a single metric value with appropriate styling
 * Can be used standalone or within a MetricTagGroup
 */
const MetricTag: React.FC<MetricTagProps> = ({
  value,
  variant = 'neutral',
  icon,
  iconVariant,
  className,
  currency = false,
  label,
  isSquare,
  ...props
}) => {
  const displayIcon = icon || getDefaultIcon(icon, iconVariant)

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 px-2 py-1 text-sm',
        isSquare ? 'rounded-[2px]' : 'rounded-full',
        getVariantStyles(variant),
        className
      )}
      {...props}
    >
      <MetricContent
        value={value}
        currency={currency}
        label={label}
        icon={displayIcon}
      />
    </div>
  )
}

/**
 * MetricTagGroup - Groups multiple MetricTag components using design system BasicTagGroup
 */
export const MetricTagGroup: React.FC<MetricTagGroupProps> = ({
  metrics,
  className,
  ...restProps
}) => {
  // Convert metrics to the format expected by BasicTagGroup
  const tagItems = metrics.map((metric, index) => ({
    id: `metric-${index}`,
    name: metric.value?.toString(),
    ...metric
  }))

  // Only pass props that BasicTagGroup actually supports
  // Exclude spacing and other props that might cause warnings
  return (
    <BasicTagGroup items={tagItems} className={className}>
      {item => {
        const displayIcon =
          item.icon || getDefaultIcon(item.icon, item.iconVariant)

        return (
          <BasicTag
            key={item.id}
            textValue={String(item.value)}
            className={cn(
              'text-sm transition-all duration-200',
              getVariantStyles(item.variant),
              item.className
            )}
          >
            <div className="flex items-center gap-2 px-4 py-2 rounded-full">
              <MetricContent
                value={item.value}
                currency={item.currency}
                label={item.label}
                icon={displayIcon}
              />
            </div>
          </BasicTag>
        )
      }}
    </BasicTagGroup>
  )
}

export default MetricTag
