import { useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useStores } from '@/src/hooks/useStores'
import type { ChartConfig } from '../chart'
import { chartColors, grayChartColor } from './chartColors'
import { createChartClickHandler } from './chartNavigationHandlers'
import type { ChartDataPoint } from './interfaces'

type SegmentState = {
  dataKey: string
  index: number
} | null

const RESERVED_KEYS = ['key', 'tick'] as const

const isDataKey = (key: string): boolean =>
  !(RESERVED_KEYS as readonly string[]).includes(key)

export const sanitizeKeyForGradientId = (key: string): string =>
  key.replace(/[^a-zA-Z0-9]/g, '_')

export const getColorIndex = (
  denialCode: string,
  top5Codes: string[]
): number => top5Codes.indexOf(denialCode) % chartColors.length

export const useStackedBarChartData = (
  data: ChartDataPoint[],
  top5DenialCodesProp: string[] | undefined,
  enableClickNavigation: boolean
) => {
  const navigate = useNavigate()
  const { dashboardStore } = useStores()
  const chartId = useId()
  const [hoveredSegment, setHoveredSegment] = useState<SegmentState>(null)
  const [tooltipData, setTooltipData] = useState<SegmentState>(null)

  const chartRef = useRef<HTMLDivElement>(null)
  const handleClickRef = useRef<((event: Event) => void) | null>(null)

  // Create stable click handler once that will be reused across all effect runs
  const stableClickHandlerRef = useRef<((event: Event) => void) | null>(null)
  if (!stableClickHandlerRef.current) {
    stableClickHandlerRef.current = (event: Event) => {
      handleClickRef.current?.(event)
    }
  }

  // Create the click handler using the factory function
  const handleSegmentClick = useMemo(
    () => createChartClickHandler(navigate, dashboardStore),
    [navigate, dashboardStore]
  )

  const hasData = data && data.length > 0

  // Collect all data keys and calculate totals in a single pass
  const denialCodeTotals = useMemo(() => {
    if (!hasData) return new Map<string, number>()

    const totals = new Map<string, number>()
    data.forEach(dataPoint => {
      Object.keys(dataPoint).forEach(key => {
        if (isDataKey(key)) {
          const value = dataPoint[key]
          if (typeof value === 'number') {
            totals.set(key, (totals.get(key) || 0) + value)
          }
        }
      })
    })
    return totals
  }, [data, hasData])

  // Determine top 5 denial codes (use provided or calculate from totals)
  const top5DenialCodes = useMemo(
    () =>
      top5DenialCodesProp && top5DenialCodesProp.length > 0
        ? top5DenialCodesProp
        : Array.from(denialCodeTotals.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([code]) => code),
    [top5DenialCodesProp, denialCodeTotals]
  )

  const top5Set = useMemo(() => new Set(top5DenialCodes), [top5DenialCodes])

  // Sort all keys by their total amount descending
  const sortedKeys = useMemo(
    () =>
      Array.from(denialCodeTotals.keys()).sort((a, b) => {
        const totalA = denialCodeTotals.get(a) || 0
        const totalB = denialCodeTotals.get(b) || 0
        return totalB - totalA
      }),
    [denialCodeTotals]
  )

  // Build chart configuration and color mappings
  const { chartConfig, colorMap } = useMemo(() => {
    const config: ChartConfig = {}
    const colors = new Map<string, string>()

    // Assign colors: top 5 get gradient colors, others get gray
    sortedKeys.forEach(code => {
      const isTop5 = top5Set.has(code)
      const color = isTop5
        ? chartColors[getColorIndex(code, top5DenialCodes)].line
        : grayChartColor

      colors.set(code, color)
      config[code] = { label: code, color }
    })

    return { chartConfig: config, colorMap: colors }
  }, [sortedKeys, top5Set, top5DenialCodes])

  // Transform data to have consistent key ordering for each payer
  const transformedData = useMemo(
    () =>
      hasData
        ? data.map(dataPoint => {
            const { key, tick, ...values } = dataPoint
            const newDataPoint: ChartDataPoint = { key, tick }

            // Add all codes in sorted order, filling in 0 for missing ones
            sortedKeys.forEach(code => {
              const value = values[code]
              newDataPoint[code] = typeof value === 'number' ? value : 0
            })

            return newDataPoint
          })
        : [],
    [data, hasData, sortedKeys]
  )

  // Define click handler outside useEffect to avoid stale closures
  const handleClick = useCallback(
    (event: Event) => {
      const target = event.currentTarget as SVGPathElement
      const dataCellInfo = target.getAttribute('data-cell-info')

      if (dataCellInfo) {
        try {
          const cellData = JSON.parse(dataCellInfo) as {
            payer: string
            denialCode: string
          }

          // Navigate to claim-flow with filters
          handleSegmentClick({
            denialCode: cellData.denialCode,
            payer: cellData.payer
          })
        } catch (err) {
          console.error('Failed to parse cell data:', err)
        }
      }
    },
    [handleSegmentClick]
  )

  // Update the ref whenever handleClick changes
  useEffect(() => {
    handleClickRef.current = handleClick
  }, [handleClick])

  // Attach click handlers to DOM elements since Recharts doesn't support onClick for gradient segments
  useEffect(() => {
    if (!enableClickNavigation || !stableClickHandlerRef.current) {
      return
    }

    const stableClickHandler = stableClickHandlerRef.current

    const attachListeners = () => {
      if (!chartRef.current) return false

      const rectangles = chartRef.current.querySelectorAll<SVGPathElement>(
        'g.recharts-bar-rectangle > path'
      )

      if (rectangles.length === 0) return false

      rectangles.forEach(rect => {
        rect.addEventListener('click', stableClickHandler)
        rect.style.cursor = 'pointer'
      })

      return true
    }

    // Try to attach immediately
    let attached = attachListeners()

    // If not attached, wait for Recharts to finish rendering
    let rafId: number | undefined
    let timerId: ReturnType<typeof setTimeout> | undefined

    if (!attached) {
      rafId = requestAnimationFrame(() => {
        attached = attachListeners()
        if (!attached) {
          timerId = setTimeout(() => {
            attachListeners()
          }, 50)
        }
      })
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      if (timerId) clearTimeout(timerId)
      if (chartRef.current) {
        const rectangles = chartRef.current.querySelectorAll<SVGPathElement>(
          'g.recharts-bar-rectangle > path'
        )
        rectangles.forEach(rect => {
          rect.removeEventListener('click', stableClickHandler)
        })
      }
    }
  }, [transformedData, enableClickNavigation])

  return {
    chartId,
    chartRef,
    hasData,
    hoveredSegment,
    setHoveredSegment,
    tooltipData,
    setTooltipData,
    top5DenialCodes,
    top5Set,
    sortedKeys,
    chartConfig,
    colorMap,
    transformedData
  }
}
