import { describe, expect, it } from 'vitest'
import type { ChartBucketData } from '../chartLabelUtils'
import { determineChartLabels } from '../chartLabelUtils'

describe('chartLabelUtils', () => {
  describe('determineChartLabels', () => {
    it('should format daily buckets', () => {
      const data: ChartBucketData[] = [
        {
          bucketLabel: '2025-11-11T00:00:00Z',
          bucketLabelStartDate: '2025-11-11T00:00:00Z',
          bucketLabelEndDate: '2025-11-11T23:59:59Z'
        },
        {
          bucketLabel: '2025-11-12T00:00:00Z',
          bucketLabelStartDate: '2025-11-12T00:00:00Z',
          bucketLabelEndDate: '2025-11-12T23:59:59Z'
        },
        {
          bucketLabel: '2025-11-13T00:00:00Z',
          bucketLabelStartDate: '2025-11-13T00:00:00Z',
          bucketLabelEndDate: '2025-11-13T23:59:59Z'
        }
      ]

      const result = determineChartLabels(data, 'DAILY')

      expect(result.labels).toHaveLength(3)
      expect(result.labels[0]).toBe('11/11/25')
      expect(result.labels[1]).toBe('11/12/25')
      expect(result.labels[2]).toBe('11/13/25')
    })

    it('should format weekly buckets as date ranges for FULL_MONTH type', () => {
      const data: ChartBucketData[] = [
        {
          bucketLabel: '2025-11-01T00:00:00Z',
          bucketLabelStartDate: '2025-11-01T00:00:00Z',
          bucketLabelEndDate: '2025-11-07T23:59:59Z'
        },
        {
          bucketLabel: '2025-11-08T00:00:00Z',
          bucketLabelStartDate: '2025-11-08T00:00:00Z',
          bucketLabelEndDate: '2025-11-14T23:59:59Z'
        },
        {
          bucketLabel: '2025-11-15T00:00:00Z',
          bucketLabelStartDate: '2025-11-15T00:00:00Z',
          bucketLabelEndDate: '2025-11-21T23:59:59Z'
        }
      ]

      const result = determineChartLabels(data, 'FULL_MONTH')

      expect(result.labels).toHaveLength(3)
      expect(result.labels[0]).toBe('11/1/25 - 11/7/25')
      expect(result.labels[1]).toBe('11/8/25 - 11/14/25')
      expect(result.labels[2]).toBe('11/15/25 - 11/21/25')
    })

    it('should format full month buckets as month names for FULL_MONTH type', () => {
      const data: ChartBucketData[] = [
        {
          bucketLabel: '2025-08-01T00:00:00Z',
          bucketLabelStartDate: '2025-08-01T00:00:00Z',
          bucketLabelEndDate: '2025-08-31T23:59:59Z'
        },
        {
          bucketLabel: '2025-09-01T00:00:00Z',
          bucketLabelStartDate: '2025-09-01T00:00:00Z',
          bucketLabelEndDate: '2025-09-30T23:59:59Z'
        },
        {
          bucketLabel: '2025-10-01T00:00:00Z',
          bucketLabelStartDate: '2025-10-01T00:00:00Z',
          bucketLabelEndDate: '2025-10-31T23:59:59Z'
        }
      ]

      const result = determineChartLabels(data, 'FULL_MONTH')

      expect(result.labels).toHaveLength(3)
      expect(result.labels[0]).toBe('Aug 2025')
      expect(result.labels[1]).toBe('Sep 2025')
      expect(result.labels[2]).toBe('Oct 2025')
    })

    it('should format full month buckets as month names for QUARTER type', () => {
      const data: ChartBucketData[] = [
        {
          bucketLabel: '2025-01-01T00:00:00Z',
          bucketLabelStartDate: '2025-01-01T00:00:00Z',
          bucketLabelEndDate: '2025-01-31T23:59:59Z'
        },
        {
          bucketLabel: '2025-02-01T00:00:00Z',
          bucketLabelStartDate: '2025-02-01T00:00:00Z',
          bucketLabelEndDate: '2025-02-28T23:59:59Z'
        },
        {
          bucketLabel: '2025-03-01T00:00:00Z',
          bucketLabelStartDate: '2025-03-01T00:00:00Z',
          bucketLabelEndDate: '2025-03-31T23:59:59Z'
        }
      ]

      const result = determineChartLabels(data, 'QUARTER')

      expect(result.labels).toHaveLength(3)
      expect(result.labels[0]).toBe('Jan 2025')
      expect(result.labels[1]).toBe('Feb 2025')
      expect(result.labels[2]).toBe('Mar 2025')
    })

    it('should format full quarter buckets as quarter labels for QUARTER type', () => {
      const data: ChartBucketData[] = [
        {
          bucketLabel: '2025-01-01T00:00:00Z',
          bucketLabelStartDate: '2025-01-01T00:00:00Z',
          bucketLabelEndDate: '2025-03-31T23:59:59Z'
        },
        {
          bucketLabel: '2025-04-01T00:00:00Z',
          bucketLabelStartDate: '2025-04-01T00:00:00Z',
          bucketLabelEndDate: '2025-06-30T23:59:59Z'
        },
        {
          bucketLabel: '2025-07-01T00:00:00Z',
          bucketLabelStartDate: '2025-07-01T00:00:00Z',
          bucketLabelEndDate: '2025-09-30T23:59:59Z'
        },
        {
          bucketLabel: '2025-10-01T00:00:00Z',
          bucketLabelStartDate: '2025-10-01T00:00:00Z',
          bucketLabelEndDate: '2025-12-31T23:59:59Z'
        }
      ]

      const result = determineChartLabels(data, 'QUARTER')

      expect(result.labels).toHaveLength(4)
      expect(result.labels[0]).toBe('Q1 2025')
      expect(result.labels[1]).toBe('Q2 2025')
      expect(result.labels[2]).toBe('Q3 2025')
      expect(result.labels[3]).toBe('Q4 2025')
    })

    it('should format full year buckets as year for FULL_YEAR type', () => {
      const data: ChartBucketData[] = [
        {
          bucketLabel: '2023-01-01T00:00:00Z',
          bucketLabelStartDate: '2023-01-01T00:00:00Z',
          bucketLabelEndDate: '2023-12-31T23:59:59Z'
        },
        {
          bucketLabel: '2024-01-01T00:00:00Z',
          bucketLabelStartDate: '2024-01-01T00:00:00Z',
          bucketLabelEndDate: '2024-12-31T23:59:59Z'
        },
        {
          bucketLabel: '2025-01-01T00:00:00Z',
          bucketLabelStartDate: '2025-01-01T00:00:00Z',
          bucketLabelEndDate: '2025-12-31T23:59:59Z'
        }
      ]

      const result = determineChartLabels(data, 'FULL_YEAR')

      expect(result.labels).toHaveLength(3)
      expect(result.labels[0]).toBe('2023')
      expect(result.labels[1]).toBe('2024')
      expect(result.labels[2]).toBe('2025')
    })

    it('should format month buckets as month names for FULL_YEAR type', () => {
      const data: ChartBucketData[] = [
        {
          bucketLabel: '2025-01-01T00:00:00Z',
          bucketLabelStartDate: '2025-01-01T00:00:00Z',
          bucketLabelEndDate: '2025-02-28T23:59:59Z'
        },
        {
          bucketLabel: '2025-03-01T00:00:00Z',
          bucketLabelStartDate: '2025-03-01T00:00:00Z',
          bucketLabelEndDate: '2025-04-30T23:59:59Z'
        }
      ]

      const result = determineChartLabels(data, 'FULL_YEAR')

      expect(result.labels).toHaveLength(2)
      // Two-month buckets should show as date ranges
      expect(result.labels[0]).toContain('-')
      expect(result.labels[1]).toContain('-')
    })

    it('should intelligently format FIVE_BUCKETS based on actual bucket size', () => {
      const data: ChartBucketData[] = [
        {
          bucketLabel: '2025-01-01T00:00:00Z',
          bucketLabelStartDate: '2025-01-01T00:00:00Z',
          bucketLabelEndDate: '2025-01-31T23:59:59Z'
        },
        {
          bucketLabel: '2025-02-01T00:00:00Z',
          bucketLabelStartDate: '2025-02-01T00:00:00Z',
          bucketLabelEndDate: '2025-02-28T23:59:59Z'
        }
      ]

      const result = determineChartLabels(data, 'FIVE_BUCKETS')

      expect(result.labels).toHaveLength(2)
      // Full month buckets should show as month names
      expect(result.labels[0]).toBe('Jan 2025')
      expect(result.labels[1]).toBe('Feb 2025')
    })

    it('should handle empty data', () => {
      const result = determineChartLabels([], 'FIVE_BUCKETS')

      expect(result.labels).toHaveLength(0)
    })

    it('should handle invalid dates gracefully', () => {
      const data: ChartBucketData[] = [
        {
          bucketLabel: 'invalid',
          bucketLabelStartDate: 'invalid',
          bucketLabelEndDate: 'invalid'
        }
      ]

      const result = determineChartLabels(data, 'FIVE_BUCKETS')

      expect(result.labels).toHaveLength(1)
      // Should fallback to bucketLabel
      expect(result.labels[0]).toBe('invalid')
    })
  })
})
