import type { ColDef } from 'ag-grid-community'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'

/**
 * Union type of valid column field names for ContractModifierEntity
 * These are the actual properties that should be used as grid columns
 */
export type ContractModifierColumnField =
  | 'modifier'
  | 'licenseNumber'
  | 'payer'
  | 'plan'
  | 'description'

/**
 * Type for column definitions with restricted field names
 */
export type ContractModifierColDef = ColDef<ContractModifierEntity> & {
  field?: ContractModifierColumnField
}

/**
 * Sortable field values - single source of truth for sortable columns
 * Note: Backend doesn't support sorting yet, but we define this for future client-side sorting
 */
export const sortableModifierFields = [
  'modifier',
  'licenseNumber',
  'payer',
  'plan',
  'description'
] as const

/**
 * TypeScript type for sortable modifier fields
 */
export type SortableModifierField = (typeof sortableModifierFields)[number]

/**
 * Filter keys - single source of truth for filter configuration
 */
export const modifierFilterKeys = [
  'modifier',
  'licenseNumber',
  'payer',
  'plan',
  'description'
] as const

/**
 * TypeScript type for modifier filter keys
 */
export type ContractModifierFilterKey = (typeof modifierFilterKeys)[number]

/**
 * URL state schema for contract modifiers route
 */
export interface ContractModifiersUrlState {
  sort?: SortableModifierField
  sortOrder?: 'asc' | 'desc'
  modifier?: string[]
  licenseNumber?: string[]
  payer?: string[]
  plan?: string[]
  description?: string[]
}
