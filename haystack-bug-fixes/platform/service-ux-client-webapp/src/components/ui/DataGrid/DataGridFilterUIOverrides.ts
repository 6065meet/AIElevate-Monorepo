import type { DataGridFilterUIConfig } from './DataGridFilterUIConfig'

/**
 * Type-safe mapping of filter UI overrides based on actual filter keys
 * Use this helper to create type-safe filterUIOverrides from your store's filter configs
 * @template TEntity - The entity type for the grid
 */

export type DataGridFilterUIOverrides<TEntity extends object> = Partial<
  Record<string, DataGridFilterUIConfig>
>
