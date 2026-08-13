import { describe, expect, it } from 'vitest'
import { ChartConfiguration } from '../ChartConfiguration'

describe('ChartConfiguration', () => {
  describe('curveType', () => {
    it('should default to "monotone"', () => {
      const config = new ChartConfiguration()
      expect(config.curveType).toBe('monotone')
    })

    it('should accept override values', () => {
      const config = new ChartConfiguration({
        curveType: 'linear'
      })
      expect(config.curveType).toBe('linear')
    })

    it('should accept "natural" override', () => {
      const config = new ChartConfiguration({
        curveType: 'natural'
      })
      expect(config.curveType).toBe('natural')
    })

    it('should maintain other default values when curveType is overridden', () => {
      const config = new ChartConfiguration({
        curveType: 'step'
      })

      // Verify other defaults are still intact
      expect(config.showYAxis).toBe(false)
      expect(config.showXAxis).toBe(true)
      expect(config.legendZeroHandling).toBe('hide')
      expect(config.tooltipZeroHandling).toBe('smart')
    })
  })

  describe('legendLabelFormat', () => {
    it('should default to "label"', () => {
      const config = new ChartConfiguration()
      expect(config.legendLabelFormat).toBe('label')
    })

    it('should accept "labelWithValue" override', () => {
      const config = new ChartConfiguration({
        legendLabelFormat: 'labelWithValue'
      })
      expect(config.legendLabelFormat).toBe('labelWithValue')
    })

    it('should accept "label" override', () => {
      const config = new ChartConfiguration({
        legendLabelFormat: 'label'
      })
      expect(config.legendLabelFormat).toBe('label')
    })

    it('should maintain other default values when legendLabelFormat is overridden', () => {
      const config = new ChartConfiguration({
        legendLabelFormat: 'labelWithValue'
      })

      // Verify other defaults are still intact
      expect(config.showYAxis).toBe(false)
      expect(config.showXAxis).toBe(true)
      expect(config.legendZeroHandling).toBe('hide')
      expect(config.tooltipZeroHandling).toBe('smart')
    })

    it('should work with yAxisUnit configuration', () => {
      const config = new ChartConfiguration({
        legendLabelFormat: 'labelWithValue',
        yAxisUnit: 'currency'
      })

      expect(config.legendLabelFormat).toBe('labelWithValue')
      expect(config.yAxisUnit).toBe('currency')
    })
  })

  describe('noDataBehavior', () => {
    it('should default to "empty-chart"', () => {
      const config = new ChartConfiguration()
      expect(config.noDataBehavior).toBe('empty-chart')
    })

    it('should accept "no-data-message" override', () => {
      const config = new ChartConfiguration({
        noDataBehavior: 'no-data-message'
      })
      expect(config.noDataBehavior).toBe('no-data-message')
    })

    it('should accept "empty-chart" override', () => {
      const config = new ChartConfiguration({
        noDataBehavior: 'empty-chart'
      })
      expect(config.noDataBehavior).toBe('empty-chart')
    })

    it('should maintain other default values when noDataBehavior is overridden', () => {
      const config = new ChartConfiguration({
        noDataBehavior: 'no-data-message'
      })

      // Verify other defaults are still intact
      expect(config.showYAxis).toBe(false)
      expect(config.showXAxis).toBe(true)
      expect(config.legendZeroHandling).toBe('hide')
      expect(config.tooltipZeroHandling).toBe('smart')
    })
  })

  describe('xAxisPadding', () => {
    it('should default to undefined', () => {
      const config = new ChartConfiguration()
      expect(config.xAxisPadding).toBeUndefined()
    })

    it('should accept override values', () => {
      const config = new ChartConfiguration({
        xAxisPadding: { left: 20, right: 20 }
      })

      expect(config.xAxisPadding).toEqual({ left: 20, right: 20 })
    })

    it('should maintain other default values when xAxisPadding is overridden', () => {
      const config = new ChartConfiguration({
        xAxisPadding: { left: 12 }
      })

      expect(config.showYAxis).toBe(false)
      expect(config.showXAxis).toBe(true)
      expect(config.legendZeroHandling).toBe('hide')
      expect(config.tooltipZeroHandling).toBe('smart')
    })
  })
})
