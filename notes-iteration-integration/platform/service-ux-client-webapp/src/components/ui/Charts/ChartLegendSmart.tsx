import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { LegendProps } from 'recharts'
import { TestSelectors } from '@/library-common-resources/testing'
import { cn } from '@/src/libs/utils'
import type { ChartConfig as UIChartConfig } from '../chart'
import { ChartLegendContent } from '../chart'

/*
 * Props for the ChartLegendSmart component
 */
interface ChartLegendSmartProps
  extends Pick<LegendProps, 'payload' | 'verticalAlign'> {
  className?: string
  hideIcon?: boolean
  nameKey?: string
  swatchClassName?: string
  config: UIChartConfig
  maxWidth?: 'auto' | number
  labelMaxWidth?: 'none' | number
  ref?: React.Ref<HTMLDivElement>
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
 * ChartLegendSmart component - shows legend only if all items fit, otherwise hides it completely
 */
export const ChartLegendSmart = ({
  className,
  hideIcon = false,
  payload,
  verticalAlign = 'bottom',
  nameKey,
  swatchClassName,
  config,
  maxWidth = 'auto', // Default to auto-detection
  labelMaxWidth = 100, // Default max width for labels
  ref
}: ChartLegendSmartProps) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [shouldShowLegend, setShouldShowLegend] = useState(true)

  // Merge external ref with internal ref
  useEffect(() => {
    if (ref && containerRef.current) {
      if (typeof ref === 'function') {
        ref(containerRef.current)
      } else if (ref && 'current' in ref) {
        ref.current = containerRef.current
      }
    }
  }, [ref])

  const checkIfAllItemsFit = useCallback(() => {
    if (!payload?.length || !containerRef.current) {
      setShouldShowLegend(true)
      return
    }

    // Get container's available width
    const containerWidth = containerRef.current.offsetWidth
    const availableWidth =
      maxWidth === 'auto' ? containerWidth : Math.min(containerWidth, maxWidth)

    if (availableWidth <= 0) {
      // Container not yet rendered, assume they fit for now
      setShouldShowLegend(true)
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

    let totalWidth = 0

    // Measure each legend item
    payload.forEach((item, index) => {
      const key = `${nameKey || item.dataKey || 'value'}`
      const itemConfig = getPayloadConfigFromChartConfig(config, key)

      const itemElement = document.createElement('div')
      itemElement.style.display = 'flex'
      itemElement.style.alignItems = 'center'
      itemElement.style.gap = '0.375rem' // gap-1.5 equivalent
      itemElement.style.whiteSpace = 'nowrap'

      // Add swatch (only if not hideIcon)
      if (!hideIcon) {
        const swatch = document.createElement('div')
        swatch.style.width = '0.5rem' // w-2
        swatch.style.height = '0.5rem' // h-2
        swatch.style.flexShrink = '0'
        swatch.style.borderRadius = '2px'
        swatch.style.backgroundColor = item.color || '#000000'
        itemElement.appendChild(swatch)
      }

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
      const itemWidth = itemElement.offsetWidth
      const gapWidth = index > 0 ? 16 : 0 // gap-4 equivalent
      totalWidth += gapWidth + itemWidth
      tempContainer.removeChild(itemElement)
    })

    document.body.removeChild(tempContainer)

    // Show legend only if all items fit
    setShouldShowLegend(totalWidth <= availableWidth)
  }, [payload, config, nameKey, maxWidth, labelMaxWidth, hideIcon])

  useEffect(() => {
    checkIfAllItemsFit()
  }, [checkIfAllItemsFit])

  // Recalculate on resize
  useEffect(() => {
    const resizeObserver = new ResizeObserver(() => {
      checkIfAllItemsFit()
    })

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current)
    }

    return () => {
      resizeObserver.disconnect()
    }
  }, [checkIfAllItemsFit])

  // If legend should not be shown, render an invisible container for measurement
  if (!shouldShowLegend) {
    return (
      <div
        ref={containerRef}
        className="w-full h-0 overflow-hidden"
        style={{ visibility: 'hidden' }}
        data-testid={
          TestSelectors.webapp.ChartLegendSmartSelectors.hiddenContainer
        }
      />
    )
  }

  return (
    <div
      ref={containerRef}
      className={cn('w-full', className)}
      data-testid={TestSelectors.webapp.ChartLegendSmartSelectors.container}
    >
      <ChartLegendContent
        payload={payload}
        verticalAlign={verticalAlign}
        hideIcon={hideIcon}
        nameKey={nameKey}
        swatchClassName={swatchClassName}
        className={cn('gap-4')}
      />
    </div>
  )
}
