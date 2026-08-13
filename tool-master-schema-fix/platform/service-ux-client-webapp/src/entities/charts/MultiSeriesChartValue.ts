export interface MultiSeriesChartValue {
  key: string
  tick: string
  /**
   * Original ISO date string (e.g. "2025-01-05"), preserved from the raw backend
   * key before it is formatted into a human-readable display string. Used for
   * time-aware x-axis tick distribution in charts.
   */
  dateKey?: string
  series: Record<string, number>
}
