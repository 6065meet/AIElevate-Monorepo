import type { ColumnConfig } from '@/src/stores/GridStore'
import type { EhrConnectionRowData } from './EhrConnectionRowData'

type EhrConnectionGridFieldNames = keyof EhrConnectionRowData

/**
 * Master column configuration - centralized definition of all columns and their default state
 */
export const COLUMNS_CONFIG: ColumnConfig<EhrConnectionGridFieldNames>[] = [
  {
    id: 'name',
    defaultVisible: true,
    canHide: false,
    defaultOrder: 0,
    defaultPinned: 'left'
  },
  {
    id: 'system',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 10,
    defaultPinned: 'left'
  },
  {
    id: 'status',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 20,
    defaultPinned: 'left'
  },
  {
    id: 'updatedAt',
    defaultVisible: false,
    canHide: true,
    defaultOrder: 30
  },
  {
    id: 'lastProcessedAt',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 40
  },
  {
    id: 'description',
    defaultVisible: false,
    canHide: true,
    defaultOrder: 50
  },
  {
    id: 'frequency',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 60
  },
  {
    id: 'admins',
    defaultVisible: false,
    canHide: true,
    defaultOrder: 70
  },
  {
    id: 'hostPort',
    defaultVisible: false,
    canHide: true,
    defaultOrder: 80
  },
  {
    id: 'database',
    defaultVisible: false,
    canHide: true,
    defaultOrder: 90
  },
  {
    id: 'username',
    defaultVisible: false,
    canHide: true,
    defaultOrder: 100
  },
  {
    id: 'actions',
    defaultVisible: true,
    canHide: false,
    defaultOrder: 110,
    defaultPinned: 'right'
  }
]

/**
 * Type representing valid field names from the column configuration
 */
export type EhrConnectionColumnField = (typeof COLUMNS_CONFIG)[number]['id']

/**
 * Default column visibility derived from the column configuration
 */
export const DEFAULT_COLUMN_VISIBILITY: Record<
  EhrConnectionGridFieldNames,
  boolean
> = COLUMNS_CONFIG.reduce(
  (acc, column) => {
    acc[column.id] = column.defaultVisible
    return acc
  },
  // Cast is the standard reduce-accumulator pattern: TypeScript cannot verify
  // that iterating COLUMNS_CONFIG populates every EhrConnectionGridFieldNames
  // key, and a Partial<> accumulator would force consumers to handle a
  // `boolean | undefined` that never occurs at runtime.
  {} as Record<EhrConnectionGridFieldNames, boolean>
)

/**
 * Default column order derived from the column configuration
 */
export const DEFAULT_COLUMN_ORDER = [...COLUMNS_CONFIG]
  .sort((a, b) => a.defaultOrder - b.defaultOrder)
  .map(column => column.id)

/**
 * Storage key for persisting EhrConnectionStore table state in localStorage
 */
export const STORAGE_KEY = 'ehrConnection_tableState'

/**
 * Default page size for the EHR connection table
 */
export const DEFAULT_PAGE_SIZE = 10
