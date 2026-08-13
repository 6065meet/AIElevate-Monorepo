export interface ChartDataPoint {
  /** Epoch milliseconds (UTC midnight) for the data point's date. */
  date: number
  /** Original YYYY-MM-DD string, retained for tooltip rendering. */
  dateStr: string
  /**
   * True for synthetic edge points injected by `extendDataToDomain` to fill
   * the gap between real data and the axis domain boundary. These points exist
   * only to keep the area curve flush with the chart edges and must never
   * trigger a tooltip.
   */
  synthetic?: true
  [seriesKey: string]: string | number | true | undefined
}

export interface ServiceLinePickerOption {
  id: string
  name: string
  /**
   * Plain-text label used by BasicPicker's `getOptionTextValue` for search
   * matching and accessibility.
   */
  stringLabel: string
  /** Pre-built ReactNode (swatch + label) rendered inside the BasicPicker dropdown. */
  nameWithSwatch: React.ReactNode
  /** 0-based palette slot index - used to derive the chart series CSS variable. */
  colorSlot: number
}

/** A single service line's contribution to a claim, shown in the claim tooltip. */
export interface ClaimServiceLineAmount {
  id: string
  label: string
  color: string
  recoveredAmount: number
}

/** An active dot drawn on a series at the hovered claim's date. */
export interface HoveredClaimDot {
  key: string
  x: number
  y: number
  color: string
  radius: number
}
