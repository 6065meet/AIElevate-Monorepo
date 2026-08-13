import { useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useStores } from '@/src/hooks/useStores'
import type { ChartConfig } from '../chart'
import { chartColors } from './chartColors'
import { createChartClickHandler } from './chartNavigationHandlers'
import { isDataKey } from './chartUtils'
import type { ChartDataPoint } from './interfaces'

type SegmentState = {
  dataKey: string
  index: number
} | null

export const sanitizeKeyForGradientId = (key: string): string =>
  key.replace(/[^a-zA-Z0-9]/g, '_')

export const getColorIndex = (payer: string, payers: string[]): number =>
  payers.indexOf(payer) % chartColors.length

export const useStackedBarChartData = (
  data: ChartDataPoint[],
  top5DenialCodesProp: string[] | undefined,
  top5PayersProp: string[] | undefined,
  enableClickNavigation: boolean
) => {
  const navigate = useNavigate()
  const { dashboardStore, rbacStore } = useStores()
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
    () => createChartClickHandler(navigate, dashboardStore, rbacStore),
    [navigate, dashboardStore, rbacStore]
  )

  const hasData = data && data.length > 0

  // Use provided top5Payers if available, otherwise calculate from data
  const sortedPayers = useMemo(() => {
    // If top5Payers is provided and has data, use it directly
    if (top5PayersProp && top5PayersProp.length > 0) {
      return top5PayersProp
    }

    // Otherwise, calculate from data
    if (!hasData) return []

    const payerTotals = new Map<string, number>()
    data.forEach(dataPoint => {
      const payer = dataPoint.tick
      if (typeof payer !== 'string') return

      let payerTotal = 0
      Object.keys(dataPoint).forEach(key => {
        if (isDataKey(key)) {
          const value = dataPoint[key]
          if (typeof value === 'number') {
            payerTotal += value
          }
        }
      })
      payerTotals.set(payer, payerTotal)
    })

    return Array.from(payerTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([payer]) => payer)
  }, [data, hasData, top5PayersProp])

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
  // Config uses denial codes (matching Bar dataKey), colors map payers to colors
  const { chartConfig, colorMap } = useMemo(() => {
    const config: ChartConfig = {}
    const colors = new Map<string, string>()

    // Map payers to colors for the gradient rendering
    sortedPayers.forEach((payer, index) => {
      const colorIndex = index % chartColors.length
      const color = chartColors[colorIndex].line
      colors.set(payer, color)
    })

    // Config uses denial codes as keys (matching the Bar dataKey in rendering)
    sortedKeys.forEach(code => {
      config[code] = {
        label: code,
        color: chartColors[0].line // Default color, actual color determined by payer in Cell
      }
    })

    return { chartConfig: config, colorMap: colors }
  }, [sortedPayers, sortedKeys])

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
      const target = event.currentTarget

      // Listeners are only attached to SVG path elements; narrow instead of casting
      if (!(target instanceof Element)) return

      const dataCellInfo = target.getAttribute('data-cell-info')

      if (!dataCellInfo) return

      try {
        const cellData: unknown = JSON.parse(dataCellInfo)

        if (
          typeof cellData !== 'object' ||
          cellData === null ||
          !('payer' in cellData) ||
          typeof cellData.payer !== 'string' ||
          !('denialCode' in cellData) ||
          typeof cellData.denialCode !== 'string'
        ) {
          return
        }

        // Navigate to claim-flow with filters
        handleSegmentClick({
          denialCode: cellData.denialCode,
          payer: cellData.payer
        })
      } catch (err) {
        console.error('Failed to parse cell data:', err)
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
    let cleanedUp = false
    let mutationObserver: MutationObserver | null = null
    let retryTimeouts: ReturnType<typeof setTimeout>[] = []
    let rafId: number | undefined
    let mutationDebounceTimer: ReturnType<typeof setTimeout> | undefined
    let isAttaching = false // Flag to prevent concurrent attachment attempts

    const attachListeners = () => {
      if (cleanedUp || !chartRef.current || isAttaching) return false

      isAttaching = true

      const rectangles = chartRef.current.querySelectorAll<SVGPathElement>(
        'g.recharts-bar-rectangle > path'
      )

      if (rectangles.length === 0) {
        isAttaching = false
        return false
      }

      // Remove any existing listeners first to avoid duplicates
      rectangles.forEach(rect => {
        rect.removeEventListener('click', stableClickHandler)
        rect.addEventListener('click', stableClickHandler)
        rect.style.cursor = 'pointer'
      })

      isAttaching = false
      return true
    }

    const tryAttachWithRetry = (maxRetries = 10, delay = 50) => {
      let attempt = 0

      const retry = () => {
        if (cleanedUp) return

        const attached = attachListeners()

        if (attached) {
          // Successfully attached - clear any pending retries
          if (rafId !== undefined) {
            cancelAnimationFrame(rafId)
            rafId = undefined
          }
          retryTimeouts.forEach(timeoutId => clearTimeout(timeoutId))
          retryTimeouts = []
        } else if (attempt < maxRetries) {
          attempt++
          const timeoutId = setTimeout(
            retry,
            delay * 2 ** Math.min(attempt - 1, 3)
          ) // Exponential backoff: 50ms, 100ms, 200ms, 400ms, 400ms...
          retryTimeouts.push(timeoutId)
        }
      }

      // Try immediately
      const attached = attachListeners()

      // If not attached, start retry mechanism
      if (!attached) {
        // Use requestAnimationFrame for next frame
        rafId = requestAnimationFrame(() => {
          if (!cleanedUp) {
            retry()
          }
        })
      }
    }

    // Set up MutationObserver to detect when chart elements are added
    if (chartRef.current) {
      mutationObserver = new MutationObserver(() => {
        if (cleanedUp) return

        // Debounce the mutation callback to avoid excessive calls during rendering
        if (mutationDebounceTimer) {
          clearTimeout(mutationDebounceTimer)
        }

        mutationDebounceTimer = setTimeout(() => {
          if (!cleanedUp) {
            attachListeners()
          }
        }, 100) // Wait 100ms after last mutation before attaching
      })

      mutationObserver.observe(chartRef.current, {
        childList: true,
        subtree: true
      })
    }

    // Start the attachment process
    tryAttachWithRetry()

    return () => {
      cleanedUp = true

      // Cancel pending animation frame
      if (rafId !== undefined) {
        cancelAnimationFrame(rafId)
      }

      // Clear mutation debounce timer
      if (mutationDebounceTimer) {
        clearTimeout(mutationDebounceTimer)
      }

      // Clear all retry timeouts
      retryTimeouts.forEach(timeoutId => clearTimeout(timeoutId))

      // Disconnect mutation observer
      if (mutationObserver) {
        mutationObserver.disconnect()
      }

      // Remove all listeners
      if (chartRef.current) {
        const rectangles = chartRef.current.querySelectorAll<SVGPathElement>(
          'g.recharts-bar-rectangle > path'
        )
        rectangles.forEach(rect => {
          rect.removeEventListener('click', stableClickHandler)
          rect.style.cursor = ''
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
    transformedData,
    sortedPayers
  }
}
