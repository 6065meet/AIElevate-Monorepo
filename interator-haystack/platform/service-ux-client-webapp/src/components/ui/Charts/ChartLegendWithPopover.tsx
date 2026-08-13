import { useCallback, useEffect, useRef, useState } from 'react'
import type { LegendProps } from 'recharts'
import type { Payload } from 'recharts/types/component/DefaultLegendContent'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Button,
  Popover,
  PopoverDialog,
  PopoverTrigger,
  Tooltip,
  TooltipTrigger
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import type { ChartConfig as UIChartConfig } from '../chart'

/*
 * Props for the ChartLegendWithPopover component
 */
interface ChartLegendWithPopoverProps
  extends Pick<LegendProps, 'payload' | 'verticalAlign'> {
  className?: string
  hideIcon?: boolean
  nameKey?: string
  swatchClassName?: string
  config: UIChartConfig
  maxWidth?: 'auto' | number
  labelMaxWidth?: 'none' | number
  popoverLabelMaxWidth?: 'none' | number
}

/**
 * Get the configuration for a specific item from the chart config
 * @param config - The chart configuration object
 * @param key - The key of the item to retrieve
 * @returns The configuration for the specified item
 */
function getPayloadConfigFromChartConfig(config: UIChartConfig, key: string) {
  return config[key] || {}
}

/*
 * ChartLegendWithPopover component
 */
export const ChartLegendWithPopover = ({
  className,
  hideIcon = false,
  payload,
  verticalAlign = 'bottom',
  nameKey,
  swatchClassName,
  config,
  maxWidth = 'auto', // Default to auto-detection
  labelMaxWidth = 100, // Default max width for labels
  popoverLabelMaxWidth = 400 // Default max width for popover labels
}: ChartLegendWithPopoverProps) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [showPopover, setShowPopover] = useState(false)
  const [visibleItems, setVisibleItems] = useState<Payload[]>([])
  const [hiddenItems, setHiddenItems] = useState<Payload[]>([])
  const { t } = useTypedI18n()

  const calculateItemFit = useCallback(() => {
    if (!payload?.length || !containerRef.current) {
      setVisibleItems(payload || [])
      setHiddenItems([])
      setShowPopover(false)
      return
    }

    // Get container's available width
    const containerWidth = containerRef.current.offsetWidth
    const availableWidth =
      maxWidth === 'auto' ? containerWidth : Math.min(containerWidth, maxWidth)

    if (availableWidth <= 0) {
      // Container not yet rendered, show all items for now
      setVisibleItems(payload || [])
      setHiddenItems([])
      setShowPopover(false)
      return
    }

    // Create a temporary container to measure items
    const tempContainer = document.createElement('div')
    tempContainer.style.position = 'absolute'
    tempContainer.style.visibility = 'hidden'
    tempContainer.style.whiteSpace = 'nowrap'
    tempContainer.style.display = 'flex'
    tempContainer.style.alignItems = 'center'
    tempContainer.style.gap = '1rem' // gap-4 equivalent
    tempContainer.style.fontSize = getComputedStyle(
      containerRef.current
    ).fontSize
    tempContainer.style.fontFamily = getComputedStyle(
      containerRef.current
    ).fontFamily
    document.body.appendChild(tempContainer)

    const itemWidths: number[] = []

    // Measure each legend item
    payload.forEach((item, index) => {
      const key = `${nameKey || item.dataKey || 'value'}`
      const itemConfig = getPayloadConfigFromChartConfig(config, key)

      const itemElement = document.createElement('div')
      itemElement.style.display = 'flex'
      itemElement.style.alignItems = 'center'
      itemElement.style.gap = '0.375rem' // gap-1.5 equivalent
      itemElement.style.whiteSpace = 'nowrap'

      // Add swatch
      const swatch = document.createElement('div')
      swatch.style.width = '0.5rem' // w-2
      swatch.style.height = '0.5rem' // h-2
      swatch.style.flexShrink = '0'
      swatch.style.borderRadius = '2px'
      swatch.style.backgroundColor = item.color || '#000000'
      itemElement.appendChild(swatch)

      // Add label
      const label = document.createElement('span')
      if (labelMaxWidth !== 'none') label.style.maxWidth = `${labelMaxWidth}px`
      label.style.overflow = 'hidden'
      label.style.textOverflow = 'ellipsis'
      label.style.whiteSpace = 'nowrap'
      const labelText =
        typeof itemConfig?.label === 'string'
          ? itemConfig.label
          : typeof itemConfig?.label === 'number'
            ? String(itemConfig.label)
            : `Item ${index + 1}`
      label.textContent = labelText
      itemElement.appendChild(label)

      tempContainer.appendChild(itemElement)
      itemWidths.push(itemElement.offsetWidth)
      tempContainer.removeChild(itemElement)
    })

    document.body.removeChild(tempContainer)

    // Calculate which items can fit
    const moreButtonWidth = 50 // Approximate width of "More +X" button
    let totalWidth = 0
    let visibleCount = 0

    for (let i = 0; i < itemWidths.length; i++) {
      const itemWidth = itemWidths[i]
      const gapWidth = i > 0 ? 16 : 0 // gap-4 equivalent
      const newTotalWidth = totalWidth + gapWidth + itemWidth

      // If we have more items after this one, reserve space for the "More" button
      const needsMoreButton = i < itemWidths.length - 1
      const totalWithMoreButton =
        newTotalWidth + (needsMoreButton ? 16 + moreButtonWidth : 0)

      if (totalWithMoreButton > availableWidth) {
        break
      }

      totalWidth = newTotalWidth
      visibleCount++
    }

    // If we can't fit all items, show popover
    if (visibleCount < payload.length && visibleCount > 0) {
      setVisibleItems(payload.slice(0, visibleCount))
      setHiddenItems(payload.slice(visibleCount))
      setShowPopover(true)
    } else if (visibleCount === 0) {
      // If we can't fit even one item, show just the popover button
      setVisibleItems([])
      setHiddenItems(payload)
      setShowPopover(true)
    } else {
      setVisibleItems(payload)
      setHiddenItems([])
      setShowPopover(false)
    }
  }, [payload, config, nameKey, maxWidth])

  useEffect(() => {
    calculateItemFit()
  }, [calculateItemFit])

  // Recalculate on resize
  useEffect(() => {
    const resizeObserver = new ResizeObserver(() => {
      calculateItemFit()
    })

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current)
    }

    return () => {
      resizeObserver.disconnect()
    }
  }, [calculateItemFit])

  if (!payload?.length) {
    return null
  }

  const renderLegendItem = (item: Payload, isInPopover = false) => {
    const key = `${nameKey || item.dataKey || 'value'}`
    const itemConfig = getPayloadConfigFromChartConfig(config, key)
    const labelText = String(itemConfig?.label || 'Unknown')
    const maxWidth = isInPopover ? popoverLabelMaxWidth : labelMaxWidth

    return (
      <div
        key={`${item.value}-${isInPopover ? 'popover' : 'main'}`}
        className={cn(
          'flex items-center gap-1.5 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-muted-foreground',
          isInPopover ? 'justify-start' : ''
        )}
        data-testid={
          isInPopover
            ? TestSelectors.webapp.ChartLegendWithPopoverSelectors.popoverItem
            : TestSelectors.webapp.ChartLegendWithPopoverSelectors.visibleItem
        }
      >
        {itemConfig?.icon && !hideIcon ? (
          <itemConfig.icon />
        ) : (
          <div
            className={cn('h-2 w-2 shrink-0 rounded-[2px]', swatchClassName)}
            style={{
              backgroundColor: item.color
            }}
            data-testid={
              TestSelectors.webapp.ChartLegendWithPopoverSelectors
                .colorIndicator
            }
          />
        )}
        <span
          className="truncate"
          style={maxWidth ? { maxWidth: `${maxWidth}px` } : {}}
          title={labelText}
          data-testid={
            TestSelectors.webapp.ChartLegendWithPopoverSelectors.label
          }
        >
          {labelText}
        </span>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex items-center justify-center gap-4',
        verticalAlign === 'top' ? 'pb-3' : 'pt-3',
        className
      )}
      style={maxWidth === 'auto' ? {} : { maxWidth: `${maxWidth}px` }}
      data-testid={
        TestSelectors.webapp.ChartLegendWithPopoverSelectors.container
      }
    >
      {visibleItems.map(item => renderLegendItem(item))}

      {showPopover && hiddenItems.length > 0 && (
        <PopoverTrigger>
          <TooltipTrigger>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs font-normal shrink-0"
              aria-label={t('components.chartLegend.showMoreAriaLabel', {
                count: hiddenItems.length
              })}
              data-testid={
                TestSelectors.webapp.ChartLegendWithPopoverSelectors.moreButton
              }
            >
              <span className="ml-1">+{hiddenItems.length}</span>
            </Button>
            <Tooltip>{t('components.chartLegend.showMoreTooltip')}</Tooltip>
          </TooltipTrigger>
          <Popover
            className="overflow-auto"
            data-testid={
              TestSelectors.webapp.ChartLegendWithPopoverSelectors.popover
            }
          >
            <PopoverDialog className="w-auto p-3">
              <div className="space-y-2 min-w-[120px]">
                {hiddenItems.map(item => renderLegendItem(item, true))}
              </div>
            </PopoverDialog>
          </Popover>
        </PopoverTrigger>
      )}
    </div>
  )
}

ChartLegendWithPopover.displayName = 'ChartLegendWithPopover'
