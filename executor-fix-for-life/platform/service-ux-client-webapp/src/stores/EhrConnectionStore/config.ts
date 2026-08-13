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
    defaultOrder: 1,
    defaultPinned: 'left'
  },
  {
    id: 'status',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 2,
    defaultPinned: 'left'
  },
  {
    id: 'updatedAt',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 3
  },
  {
    id: 'description',
    defaultVisible: false,
    canHide: true,
    defaultOrder: 4
  },
  {
    id: 'frequency',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 5
  },
  {
    id: 'admins',
    defaultVisible: false,
    canHide: true,
    defaultOrder: 6
  },
  {
    id: 'hostPort',
    defaultVisible: false,
    canHide: true,
    defaultOrder: 8
  },
  {
    id: 'database',
    defaultVisible: false,
    canHide: true,
    defaultOrder: 9
  },
  {
    id: 'username',
    defaultVisible: false,
    canHide: true,
    defaultOrder: 10
  },
  {
    id: 'actions',
    defaultVisible: true,
    canHide: false,
    defaultOrder: 11,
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
