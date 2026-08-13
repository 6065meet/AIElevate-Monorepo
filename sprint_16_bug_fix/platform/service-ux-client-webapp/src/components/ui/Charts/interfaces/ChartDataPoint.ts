/** Represents a data point in the chart **/
export interface ChartDataPoint {
  /** Unique identifier for the data point **/
  key: string
  /** Tick label for the data point **/
  tick: string
  /** Values for each series in the chart **/
  [seriesKey: string]: string | number
}
