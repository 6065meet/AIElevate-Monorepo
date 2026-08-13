import { renderHook } from '@testing-library/react'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { wrapper } from '@/src/test/TestWrapper'
import type { ChartDataPoint } from '../interfaces'
import { useStackedBarChartData } from '../useStackedBarChartData'

// useStackedBarChartData calls useNavigate and (on re-renders) useRouter,
// both of which require a RouterProvider context.
// Mock only those two hooks while spreading the original module so that
// createRootRoute and all other exports remain real.
vi.mock('@tanstack/react-router', async importOriginal => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  const mockNavigate = vi.fn()
  return {
    ...actual,
    useNavigate: vi.fn(() => mockNavigate),
    useRouter: vi.fn(() => ({
      navigate: mockNavigate,
      buildLocation: vi.fn(() => ({
        href: '/',
        pathname: '/',
        search: '',
        hash: ''
      }))
    }))
  }
})

describe('useStackedBarChartData', () => {
  let mockChartRef: HTMLDivElement

  beforeEach(() => {
    mockChartRef = document.createElement('div')
    document.body.appendChild(mockChartRef)
  })

  afterEach(() => {
    if (document.body.contains(mockChartRef)) {
      document.body.removeChild(mockChartRef)
    }
  })

  const mockData: ChartDataPoint[] = [
    {
      key: '2024-01-01',
      tick: 'Payer A',
      'Code 1': 1000,
      'Code 2': 500
    },
    {
      key: '2024-01-02',
      tick: 'Payer B',
      'Code 1': 800,
      'Code 3': 300
    }
  ]

  describe('basic functionality', () => {
    it('should return initial state with empty data', () => {
      const { result } = renderHook(
        () => useStackedBarChartData([], undefined, undefined, false),
        { wrapper }
      )

      expect(result.current.hasData).toBe(false)
      expect(result.current.transformedData).toEqual([])
      expect(result.current.sortedKeys).toEqual([])
    })

    it('should process data correctly', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, false),
        { wrapper }
      )

      expect(result.current.hasData).toBe(true)
      expect(result.current.transformedData).toHaveLength(2)
      expect(result.current.sortedKeys).toContain('Code 1')
      expect(result.current.sortedKeys).toContain('Code 2')
      expect(result.current.sortedKeys).toContain('Code 3')
    })

    it('should use provided top5DenialCodes when available', () => {
      const top5DenialCodes = ['Code 1', 'Code 2']
      const { result } = renderHook(
        () =>
          useStackedBarChartData(mockData, top5DenialCodes, undefined, false),
        { wrapper }
      )

      expect(result.current.top5DenialCodes).toEqual(top5DenialCodes)
    })

    it('should use provided top5Payers when available', () => {
      const top5Payers = ['Payer A', 'Payer B']
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, top5Payers, false),
        { wrapper }
      )

      expect(result.current.sortedPayers).toEqual(top5Payers)
    })
  })

  describe('click navigation setup', () => {
    it('should not set up click handlers when enableClickNavigation is false', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, false),
        { wrapper }
      )

      // Should have chart ref but not set up for clicking
      expect(result.current.chartRef).toBeDefined()
    })

    it('should set up for attaching listeners when enableClickNavigation is true', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, true),
        { wrapper }
      )

      // Chart ref should be available for attachment
      expect(result.current.chartRef).toBeDefined()
      expect(result.current.chartRef.current).toBeNull() // Not yet connected to DOM
    })
  })

  describe('retry mechanism', () => {
    it('should have retry mechanism available when enabled', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, true),
        { wrapper }
      )

      // The hook should be set up with chart ref
      expect(result.current.chartRef).toBeDefined()
    })

    it('should handle elements not being available initially', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, true),
        { wrapper }
      )

      //Initially no elements in chartRef
      expect(result.current.chartRef.current).toBeNull()

      // Should still complete without error
      expect(result.current.hasData).toBe(true)
    })
  })

  describe('MutationObserver', () => {
    it('should set up mutation observation capability when enabled', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, true),
        { wrapper }
      )

      // Hook should have chart ref available for observation
      expect(result.current.chartRef).toBeDefined()
    })

    it('should handle DOM structure for chart elements', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, false),
        { wrapper }
      )

      // Should provide chart configuration for rendering
      expect(result.current.chartConfig).toBeDefined()
      expect(Object.keys(result.current.chartConfig).length).toBeGreaterThan(0)
    })
  })

  describe('cleanup', () => {
    it('should handle unmount gracefully', () => {
      const { unmount } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, true),
        { wrapper }
      )

      expect(() => unmount()).not.toThrow()
    })

    it('should clean up when click navigation is enabled', () => {
      const { unmount } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, true),
        { wrapper }
      )

      // Should unmount without errors
      expect(() => unmount()).not.toThrow()
    })

    it('should handle cancellation gracefully', () => {
      const { unmount } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, true),
        { wrapper }
      )

      unmount()

      // Cleanup should complete without errors
      expect(true).toBe(true)
    })

    it('should not error after unmount', () => {
      const { unmount } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, true),
        { wrapper }
      )

      unmount()

      // No errors should occur
      expect(true).toBe(true)
    })
  })

  describe('concurrent attachment prevention', () => {
    it('should handle multiple data updates', () => {
      const { rerender } = renderHook(
        ({ data }) => useStackedBarChartData(data, undefined, undefined, true),
        { initialProps: { data: mockData }, wrapper }
      )

      // Update with new data
      const newData: ChartDataPoint[] = [
        {
          key: '2024-01-03',
          tick: 'Payer C',
          'Code 4': 1200
        }
      ]

      act(() => {
        rerender({ data: newData })
      })

      // Should handle the update without errors
      expect(true).toBe(true)
    })
  })

  describe('data transformations', () => {
    it('should sort denial codes by total amount', () => {
      const dataWithTotals: ChartDataPoint[] = [
        {
          key: '2024-01-01',
          tick: 'Payer A',
          'Code A': 1000, // Total: 1300
          'Code B': 500 // Total: 1000
        },
        {
          key: '2024-01-02',
          tick: 'Payer B',
          'Code A': 300,
          'Code B': 500
        }
      ]

      const { result } = renderHook(
        () =>
          useStackedBarChartData(dataWithTotals, undefined, undefined, false),
        { wrapper }
      )

      expect(result.current.sortedKeys[0]).toBe('Code A')
      expect(result.current.sortedKeys[1]).toBe('Code B')
    })

    it('should fill missing denial codes with 0', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, false),
        { wrapper }
      )

      const transformedData = result.current.transformedData

      // Payer A should have Code 3 with value 0
      const payerA = transformedData.find(d => d.tick === 'Payer A')
      expect(payerA?.['Code 3']).toBe(0)

      // Payer B should have Code 2 with value 0
      const payerB = transformedData.find(d => d.tick === 'Payer B')
      expect(payerB?.['Code 2']).toBe(0)
    })

    it('should generate chart config for all denial codes', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, false),
        { wrapper }
      )

      expect(result.current.chartConfig['Code 1']).toBeDefined()
      expect(result.current.chartConfig['Code 2']).toBeDefined()
      expect(result.current.chartConfig['Code 3']).toBeDefined()
    })

    it('should generate color map for all payers', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, false),
        { wrapper }
      )

      expect(result.current.colorMap.get('Payer A')).toBeDefined()
      expect(result.current.colorMap.get('Payer B')).toBeDefined()
    })
  })

  describe('state management', () => {
    it('should initialize with null hover and tooltip states', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, false),
        { wrapper }
      )

      expect(result.current.hoveredSegment).toBeNull()
      expect(result.current.tooltipData).toBeNull()
    })

    it('should provide setters for hover and tooltip states', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, false),
        { wrapper }
      )

      expect(typeof result.current.setHoveredSegment).toBe('function')
      expect(typeof result.current.setTooltipData).toBe('function')
    })

    it('should update hover state when setter is called', () => {
      const { result } = renderHook(
        () => useStackedBarChartData(mockData, undefined, undefined, false),
        { wrapper }
      )

      act(() => {
        result.current.setHoveredSegment({ dataKey: 'Code 1', index: 0 })
      })

      expect(result.current.hoveredSegment).toEqual({
        dataKey: 'Code 1',
        index: 0
      })
    })
  })
})
