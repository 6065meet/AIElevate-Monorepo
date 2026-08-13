import type React from 'react'
import { AgentTileSelectors } from '@/service-design-system/selectors/components'
import {
  TileListBase,
  type TileListBaseProps,
  type TileListColumns
} from './TileListBase'

export type AgentTileListColumns = TileListColumns

export interface AgentTileListProps extends Omit<TileListBaseProps, 'testId'> {
  children?: React.ReactNode
  columns?: AgentTileListColumns
  mdColumns?: AgentTileListColumns
  lgColumns?: AgentTileListColumns
  testId?: string
}

function AgentTileList({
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
}: AgentTileListProps) {
  return (
    <TileListBase
      testId={testId ?? AgentTileSelectors.list}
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

export { AgentTileList }
