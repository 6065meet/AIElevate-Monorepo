/** Represents a tooltip payload item from Recharts */

import type { ReactNode } from 'react'

// Type definitions for better type safety in tooltip handling
export interface TooltipPayloadItem {
  /** The data key identifying the series this payload item belongs to */
  dataKey?: string
  /** The display name/label for this payload item */
  name?: string | ReactNode
  /** The numeric or string value for this payload item */
  value?: string | number | null
  /** The color used for this payload item */
  color?: string
  /** The fill color for this payload item */
  fill?: string
  /** The stroke color for this payload item */
  stroke?: string
  /** The original data point this payload item represents */
  payload?: Record<string, unknown>
  /** The unit of measurement for this payload item */
  unit?: string
  /** The type of payload item (matches Recharts requirements) */
  type?: 'none'
  /** Whether this payload item is active */
  active?: boolean
  /** Additional chart-specific properties */
  chartType?: string
}

/** Represents the complete tooltip payload */
export type TooltipPayload = TooltipPayloadItem[]
