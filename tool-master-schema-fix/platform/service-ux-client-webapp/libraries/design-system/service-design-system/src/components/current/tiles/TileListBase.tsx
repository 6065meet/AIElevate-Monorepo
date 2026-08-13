import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'

export type TileListColumns = 1 | 2 | 3 | 4 | 5 | 6

const BASE_COLS_CLASS: Record<TileListColumns, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6'
}

const MD_COLS_CLASS: Record<TileListColumns, string> = {
  1: 'md:grid-cols-1',
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-3',
  4: 'md:grid-cols-4',
  5: 'md:grid-cols-5',
  6: 'md:grid-cols-6'
}

const LG_COLS_CLASS: Record<TileListColumns, string> = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
  6: 'lg:grid-cols-6'
}

export interface TileListBaseProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode
  columns?: TileListColumns
  mdColumns?: TileListColumns
  lgColumns?: TileListColumns
  gap?: string
  testId?: string
  testIdKey?: string
}

function TileListBase({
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
}: TileListBaseProps) {
  return (
    <div
      data-testid={testId}
      data-testid-key={testIdKey}
      className={cn(
        'grid',
        BASE_COLS_CLASS[columns],
        MD_COLS_CLASS[mdColumns],
        LG_COLS_CLASS[lgColumns],
        className
      )}
      style={{ ...(style ?? {}), gap }}
      {...props}
    >
      {children}
    </div>
  )
}

export { TileListBase }
