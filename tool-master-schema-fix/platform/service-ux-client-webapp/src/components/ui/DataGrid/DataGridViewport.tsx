import type { CSSProperties, ReactNode } from 'react'

const DEFAULT_DATA_GRID_VIEWPORT_HEIGHT = 560

interface DataGridViewportProps {
  children: ReactNode
  height?: CSSProperties['height']
}

/**
 * Fixed-height viewport for DataGrid instances rendered inside non-full-height layouts.
 * This keeps route components free of repeated ad-hoc sizing classes.
 */
export function DataGridViewport({
  children,
  height = DEFAULT_DATA_GRID_VIEWPORT_HEIGHT
}: DataGridViewportProps) {
  return <div style={{ height, minHeight: 0 }}>{children}</div>
}
