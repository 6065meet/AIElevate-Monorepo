/** Represents a data point in the chart **/
export interface ChartDataPoint {
  /** Unique identifier for the data point **/
  key: string
  /** Tick label for the data point **/
  tick: string
  /**
   * Original ISO date string (e.g. "2025-01-05") for the data point, when the
   * x-axis represents dates. Used by selectXAxisTickKeys to distribute ticks
   * evenly across calendar time rather than by data-point index.
   */
  dateKey?: string
  /** Values for each series in the chart **/
  [seriesKey: string]: string | number | undefined
}
