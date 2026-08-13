import type React from 'react'
import type { ComponentProps } from 'react'
import { cn } from '@/src/libs/utils'
import type { ChartConfig, ChartLegendContent } from '../chart'

// Custom ChartLegendContent that accepts a config prop to override the context
export const FormattedChartLegendContent = ({
  config: overrideConfig,
  payload,
  nameKey,
  swatchClassName,
  className,
  hideIcon = false,
  verticalAlign = 'bottom',
  ref
}: ComponentProps<typeof ChartLegendContent> & {
  config?: ChartConfig
  ref?: React.Ref<HTMLDivElement>
}) => {
  // Helper function to get item config - same as in the original ChartLegendContent
  const getPayloadConfig = (item: any, key: string) => {
    if (overrideConfig) {
      return overrideConfig[key] || {}
    }
    // Fallback to original behavior if no override config
    return {}
  }

  if (!payload?.length) {
    return null
  }

  return (
    <div
      ref={ref}
      className={cn(
        'flex items-center justify-center gap-4',
        verticalAlign === 'top' ? 'pb-3' : 'pt-3',
        className
      )}
    >
      {payload.map(item => {
        const key = `${nameKey || item.dataKey || 'value'}`
        const itemConfig = getPayloadConfig(item, key)

        return (
          <div
            key={item.value}
            className={cn(
              'flex items-center text-left leading-tight gap-1.5 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-muted-foreground'
            )}
          >
            {itemConfig?.icon && !hideIcon ? (
              <itemConfig.icon />
            ) : (
              <div
                className={cn(
                  'h-2 w-2 shrink-0 rounded-[2px]',
                  swatchClassName
                )}
                style={{
                  backgroundColor: item.color
                }}
              />
            )}
            {itemConfig?.label}
          </div>
        )
      })}
    </div>
  )
}
