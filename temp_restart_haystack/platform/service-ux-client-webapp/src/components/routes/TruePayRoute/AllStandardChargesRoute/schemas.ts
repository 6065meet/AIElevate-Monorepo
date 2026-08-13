import type { ColDef } from 'ag-grid-enterprise'
import { z } from 'zod'
import { SortOrderEnumSchema } from '@/library-common-resources/validators/domains/Common/entities/sort'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import {
  type ALL_STANDARD_CHARGES_ALL_COLUMNS,
  type ALL_STANDARD_CHARGES_FILTER_KEYS,
  ALL_STANDARD_CHARGES_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'

/**
 * Valid filter keys for AllStandardChargesStore
 * Includes contractId and payerId filters that aren't in ContractChargesStore
 * Derived from the common library filter configurations
 */
export type AllStandardChargeFilterKey =
  (typeof ALL_STANDARD_CHARGES_FILTER_KEYS)[number]

/**
 * Default filter visibility configuration for all standard charges
 * Controls which filters are visible by default in the UI
 */
export const DEFAULT_FILTER_VISIBILITY: Record<
  AllStandardChargeFilterKey,
  boolean
> = {
  id: false,
  methodology: false,
  codeType: true,
  code: true,
  contractedRate: false,
  estimatedAmount: false,
  plan: true,
  description: false,
  payerId: false,
  payerName: true,
  grossCharge: false,
  discountedCash: false,
  minimumCharge: false,
  maximumCharge: false,
  contractId: true, // Visible in all charges view
  setting: false,
  standardChargePercentage: false,
  standardChargeAlgorithm: false,
  drugUnitOfMeasurement: false,
  drugTypeOfMeasurement: false,
  additionalGenericNotes: false,
  additionalPayerNotes: false,
  modifiers: false
}

/**
 * Union type of valid column field names for AllStandardCharges
 * These are the actual properties that should be used as grid columns
 * Derived from the common library column definitions
 */
export type AllStandardChargeColumnField =
  (typeof ALL_STANDARD_CHARGES_ALL_COLUMNS)[number]

/**
 * Type for column definitions with restricted field names
 */
export type AllStandardChargeColDef = ColDef<ContractChargeEntity> & {
  field?: AllStandardChargeColumnField
}

/**
 * Enum of sortable fields for all standard charges
 * Derived from the common library sortable columns
 */
export const AllStandardChargeSortFieldEnumSchema = z.enum(
  ALL_STANDARD_CHARGES_SORTABLE_COLUMNS
)

/**
 * URL search parameter schema for all standard charges route
 * Extends contract charges schema with contractId filter for cross-contract filtering
 */
export const allStandardChargesSearchSchema = z.object({
  // Sorting - server-side, uses common SortOrderEnumSchema
  // No defaults to allow saved state restoration
  sort: AllStandardChargeSortFieldEnumSchema.optional(),
  sortOrder: SortOrderEnumSchema.optional(),

  // Filters - arrays to allow multi-select
  codes: z.array(z.string()).optional(),
  // Description
  description: z.array(z.string()).optional(),
  // Use the code type enum from the common schema
  codeType: z
    .array(ContractDomain.validators.ContractCodeTypeEnumSchema)
    .optional(),
  // Use the methodology enum from the common schema
  methodology: z
    .array(ContractDomain.validators.ContractMethodologyEnumSchema)
    .optional(),
  // Use the plan type enum from the common schema
  plan: z
    .array(ContractDomain.validators.ContractPlanTypeEnumSchema)
    .optional(),
  // Use the setting enum from the common schema
  setting: z
    .array(ContractDomain.validators.ContractSettingEnumSchema)
    .optional(),
  // Payer IDs - available in all charges view
  payers: z.array(z.string()).optional(),
  // Contract IDs - available in all charges view
  contracts: z.array(z.string()).optional(),
  // Modifiers
  modifiers: z.array(z.string()).optional(),
  // Drug Unit of Measurement
  drugUnitOfMeasurement: z.array(z.string()).optional(),
  // Use the drug type of measurement enum from the common schema
  drugTypeOfMeasurement: z
    .array(ContractDomain.validators.ContractDrugTypeOfMeasurementEnumSchema)
    .optional(),
  // Numeric filters (format: "operator:value" e.g. "gte:100.50", or range "min-max", or single number "12345")
  // Coerce numbers to strings to handle URL parameters like ?contractedRate=50000
  contractedRate: z
    .union([z.string(), z.number()])
    .transform(String)
    .optional(),
  estimatedAmount: z
    .union([z.string(), z.number()])
    .transform(String)
    .optional(),
  grossCharge: z.union([z.string(), z.number()]).transform(String).optional(),
  discountedCash: z
    .union([z.string(), z.number()])
    .transform(String)
    .optional(),
  minimumCharge: z.union([z.string(), z.number()]).transform(String).optional(),
  maximumCharge: z.union([z.string(), z.number()]).transform(String).optional(),
  standardChargePercentage: z
    .union([z.string(), z.number()])
    .transform(String)
    .optional(),
  // Standard Charge Algorithm
  standardChargeAlgorithm: z.array(z.string()).optional()
})

export type AllStandardChargesUrlState = z.infer<
  typeof allStandardChargesSearchSchema
>

/**
 * Union type of sortable column field names
 * Derived directly from the sort enum in the search schema
 */
export type SortableAllStandardChargeColumn = NonNullable<
  AllStandardChargesUrlState['sort']
>
