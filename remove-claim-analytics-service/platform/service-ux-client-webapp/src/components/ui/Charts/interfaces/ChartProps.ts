import type { ChartDataBaseEntity } from '@/src/entities/charts/ChartDataBaseEntity'
import type { ChartConfiguration } from '../ChartConfiguration'

export interface ChartProps {
  // Chart data entity (required)
  chart: ChartDataBaseEntity
  // Optional className for the wrapper
  className?: string
  // Optional configuration - if not provided, defaults will be used
  config?: ChartConfiguration
  // Optional test ID override for testing purposes
  testId?: string
  // Optional test ID key for testing purposes
  testIdKey?: string
  /**
   * When true, shows a loading skeleton instead of the chart
   * Defaults to false
   */
  isLoading?: boolean
}
