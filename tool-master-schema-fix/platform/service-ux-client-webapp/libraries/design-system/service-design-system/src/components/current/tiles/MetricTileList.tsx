import type React from 'react'
import { MetricTileSelectors } from '@/service-design-system/selectors/components'
import {
  TileListBase,
  type TileListBaseProps,
  type TileListColumns
} from './TileListBase'

export type MetricTileListColumns = TileListColumns

export interface MetricTileListProps extends Omit<TileListBaseProps, 'testId'> {
  children?: React.ReactNode
  columns?: MetricTileListColumns
  mdColumns?: MetricTileListColumns
  lgColumns?: MetricTileListColumns
  testId?: string
}

function MetricTileList({
  children,
  className,
  columns = 1,
  mdColumns = 2,
  lgColumns = 3,
  gap = 'var(--spacing-double-16,1rem)',
  style,
  testId,
  testIdKey,
  ...props
}: MetricTileListProps) {
  return (
    <TileListBase
      testId={testId ?? MetricTileSelectors.list}
      testIdKey={testIdKey}
      className={className}
      columns={columns}
      mdColumns={mdColumns}
      lgColumns={lgColumns}
      gap={gap}
      style={style}
      {...props}
    >
      {children}
    </TileListBase>
  )
}

export { MetricTileList }
