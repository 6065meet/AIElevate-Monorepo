/**
 * TruePay Field Mappers
 *
 * Mapper functions to convert between:
 * 1. TruePay ES documents (snake_case) ↔ API response formats (camelCase)
 * 2. API request filters/sorting → ES query fields
 *
 * These mappers ensure accurate field mapping for:
 * - Sorting
 * - Filtering
 * - Search
 * - Response transformation
 */

import type { ContractDomain } from '.'

// Type aliases for cleaner code
type TruepayContractEntity = ContractDomain.TruePayContract
type TruepayPayerEntity = ContractDomain.TruePayPayer
type TruepayStandardChargeEntity = ContractDomain.TruePayStandardChargeEntity
type TruepayProvisionEntity = ContractDomain.TruePayProvision
type TruepayModifierEntity = ContractDomain.TruePayModifier

// ============================================================================
// Field Mapping Definitions
// ============================================================================

/**
 * Contract field mappings: API field name → ES field name
 */
export const CONTRACT_FIELD_MAP = {
  // API field → ES field
  id: 'id',
  contractName: 'contract_name',
  organizationIds: 'organization_ids',
  effectiveDate: 'effective_date_start',
  endDate: 'effective_date_end',
  status: 'status',
  createdAt: 'created_at',
  // CMS nested fields
  'cms.hospitalName': 'cms.hospital_name',
  'cms.hospitalAddress': 'cms.hospital_address',
  'cms.hospitalLocation': 'cms.hospital_location',
  'cms.lastUpdatedOn': 'cms.last_updated_on',
  'cms.version': 'cms.version',
  'cms.licenseInformation.licenseNumber':
    'cms.license_information.license_number',
  'cms.licenseInformation.state': 'cms.license_information.state'
} as const

/**
 * Payer field mappings: API field name → ES field name
 */
export const PAYER_FIELD_MAP = {
  id: 'payer_id',
  name: 'payer_name'
} as const

/**
 * Standard Charge field mappings: API field name → ES field name
 */
export const STANDARD_CHARGE_FIELD_MAP = {
  id: 'id',
  contractId: 'contract_id',
  description: 'description',
  codeType: 'code_type',
  code: 'code',
  setting: 'setting',
  drugUnitOfMeasurement: 'drug_unit_of_measurement',
  drugTypeOfMeasurement: 'drug_type_of_measurement',
  minimumCharge: 'minimum_charge',
  maximumCharge: 'maximum_charge',
  grossCharge: 'gross_charge',
  discountedCash: 'discounted_cash',
  additionalGenericNotes: 'additional_generic_notes',
  payerId: 'payer_id',
  planName: 'plan_name',
  methodology: 'methodology',
  standardChargeDollar: 'standard_charge_dollar',
  standardChargeAlgorithm: 'standard_charge_algorithm',
  standardChargePercentage: 'standard_charge_percentage',
  estimatedAmount: 'estimated_amount',
  additionalPayerNotes: 'additional_payer_notes',
  modifiers: 'modifiers'
} as const

/**
 * Provision field mappings: API field name → ES field name
 */
export const PROVISION_FIELD_MAP = {
  id: 'id',
  contractId: 'contract_id',
  payer: 'payer_id',
  plan: 'plan_name',
  description: 'description'
} as const

/**
 * Modifier field mappings: API field name → ES field name
 */
export const MODIFIER_FIELD_MAP = {
  id: 'id',
  contractId: 'contract_id',
  modifier: 'modifier_code',
  modifierDescription: 'modifier_description',
  licenseNumber: 'license_number',
  payer: 'payer_id',
  plan: 'plan_name',
  description: 'payer_modifier_description'
} as const

// ============================================================================
// ES Document → API Response Mappers
// ============================================================================

/**
 * Map TruePay Contract ES document to API response format
 */
export function mapContractToApiResponse(esDoc: TruepayContractEntity): {
  id: string
  contractName: string
  payer: string
  provider: string
  organizationIds: string[]
  effectiveDate: string
  endDate: string
  status: 'active' | 'draft' | 'expired' | 'inactive'
  createdAt?: string
  _status:
    | 'missingContract'
    | 'uploadInProgress'
    | 'processing'
    | 'draft'
    | 'published'
  _uploadUrl?: string
} {
  return {
    id: esDoc.id,
    contractName: esDoc.contract_name,
    // Payer and provider are resolved separately via payer_id lookup
    payer: '', // To be populated by service layer
    provider: esDoc.cms?.hospital_name || '',
    organizationIds: esDoc.organization_ids || [],
    effectiveDate: esDoc.effective_date_start,
    endDate: esDoc.effective_date_end,
    status: esDoc.status,
    createdAt: esDoc.createdAt,
    _status: esDoc._status || 'draft',
    _uploadUrl: esDoc._uploadUrl
  }
}

/**
 * Map TruePay Payer ES document to API response format
 */
export function mapPayerToApiResponse(esDoc: TruepayPayerEntity): {
  id: string
  name: string
} {
  return {
    id: esDoc.payer_id,
    name: esDoc.payer_name
  }
}

/**
 * Map TruePay Standard Charge ES document to API response format
 */
export function mapStandardChargeToApiResponse(
  esDoc: TruepayStandardChargeEntity
): {
  id: string
  amountUnit: 'dollar' | 'percentage'
  codeType:
    | 'CPT'
    | 'HCPCS'
    | 'ICD'
    | 'DRG'
    | 'MS-DRG'
    | 'R-DRG'
    | 'S-DRG'
    | 'APS-DRG'
    | 'AP-DRG'
    | 'APR-DRG'
    | 'TRIS-DRG'
    | 'APC'
    | 'NDC'
    | 'HIPPS'
    | 'LOCAL'
    | 'EAPG'
    | 'CDT'
    | 'RC'
    | 'CDM'
  code: string
  values: Array<{
    label: string
    value: string | null
    valueType: 'amount' | 'string' | 'string[]'
  }>
  errors?: Array<{
    errorType: 'error' | 'duplicate'
    impactedRows: string[]
    description: string
    note: string
  }>
} {
  // Determine amount unit based on methodology
  const amountUnit: 'dollar' | 'percentage' =
    esDoc.methodology === 'percent of total billed charges'
      ? 'percentage'
      : 'dollar'

  // Build values array from charge fields
  const values: Array<{
    label: string
    value: string | null
    valueType: 'amount' | 'string' | 'string[]'
  }> = []

  // Add charge-related values
  if (esDoc.description !== undefined) {
    values.push({
      label: 'Description',
      value: esDoc.description || null,
      valueType: 'string'
    })
  }
  if (esDoc.setting !== undefined) {
    values.push({
      label: 'Setting',
      value: esDoc.setting || null,
      valueType: 'string'
    })
  }
  if (esDoc.gross_charge !== undefined) {
    values.push({
      label: 'Gross Charge',
      value: esDoc.gross_charge?.toString() || null,
      valueType: 'amount'
    })
  }
  if (esDoc.discounted_cash !== undefined) {
    values.push({
      label: 'Discounted Cash',
      value: esDoc.discounted_cash?.toString() || null,
      valueType: 'amount'
    })
  }
  if (esDoc.minimum_charge !== undefined) {
    values.push({
      label: 'Minimum Charge',
      value: esDoc.minimum_charge?.toString() || null,
      valueType: 'amount'
    })
  }
  if (esDoc.maximum_charge !== undefined) {
    values.push({
      label: 'Maximum Charge',
      value: esDoc.maximum_charge?.toString() || null,
      valueType: 'amount'
    })
  }
  if (esDoc.payer_id !== undefined) {
    values.push({
      label: 'Payer',
      value: esDoc.payer_id || null,
      valueType: 'string'
    })
  }
  if (esDoc.plan_name !== undefined) {
    values.push({
      label: 'Plan',
      value: esDoc.plan_name || null,
      valueType: 'string'
    })
  }
  if (esDoc.methodology !== undefined) {
    values.push({
      label: 'Methodology',
      value: esDoc.methodology || null,
      valueType: 'string'
    })
  }
  if (esDoc.standard_charge_dollar !== undefined) {
    values.push({
      label: 'Standard Charge',
      value: esDoc.standard_charge_dollar?.toString() || null,
      valueType: 'amount'
    })
  }
  if (esDoc.standard_charge_percentage !== undefined) {
    values.push({
      label: 'Standard Charge %',
      value: esDoc.standard_charge_percentage?.toString() || null,
      valueType: 'amount'
    })
  }
  if (esDoc.estimated_amount !== undefined) {
    values.push({
      label: 'Estimated Amount',
      value: esDoc.estimated_amount?.toString() || null,
      valueType: 'amount'
    })
  }
  if (esDoc.modifiers !== undefined && esDoc.modifiers.length > 0) {
    values.push({
      label: 'Modifiers',
      value: esDoc.modifiers.join(', '),
      valueType: 'string[]'
    })
  }
  if (esDoc.additional_generic_notes !== undefined) {
    values.push({
      label: 'Notes',
      value: esDoc.additional_generic_notes || null,
      valueType: 'string'
    })
  }

  return {
    id: esDoc.id || '',
    amountUnit,
    codeType: esDoc.code_type,
    code: esDoc.code,
    values
  }
}

/**
 * Map TruePay Provision ES document to API response format
 */
export function mapProvisionToApiResponse(esDoc: TruepayProvisionEntity): {
  id: string
  payer: string
  plan: 'PPO' | 'HMO' | 'EPO' | 'POS'
  description: string
} {
  return {
    id: esDoc.id || '',
    payer: esDoc.payer_id,
    plan: esDoc.plan_name as 'PPO' | 'HMO' | 'EPO' | 'POS',
    description: esDoc.description
  }
}

/**
 * Map TruePay Modifier ES document to API response format
 */
export function mapModifierToApiResponse(esDoc: TruepayModifierEntity): {
  id: string
  modifier: string
  licenseNumber: string
  payer: string
  plan: 'PPO' | 'HMO' | 'EPO' | 'POS'
  description: string
} {
  return {
    id: esDoc.id || '',
    modifier: esDoc.modifier_code,
    licenseNumber: esDoc.license_number || '',
    payer: esDoc.payer_id,
    plan: esDoc.plan_name as 'PPO' | 'HMO' | 'EPO' | 'POS',
    description: esDoc.payer_modifier_description
  }
}

// ============================================================================
// API Request → ES Query Field Mappers
// ============================================================================

/**
 * Convert API sort field to ES field name for contracts
 */
export function mapContractSortField(apiField: string): string {
  return (
    CONTRACT_FIELD_MAP[apiField as keyof typeof CONTRACT_FIELD_MAP] || apiField
  )
}

/**
 * Convert API sort field to ES field name for standard charges
 */
export function mapStandardChargeSortField(apiField: string): string {
  return (
    STANDARD_CHARGE_FIELD_MAP[
      apiField as keyof typeof STANDARD_CHARGE_FIELD_MAP
    ] || apiField
  )
}

/**
 * Convert API sort field to ES field name for provisions
 */
export function mapProvisionSortField(apiField: string): string {
  return (
    PROVISION_FIELD_MAP[apiField as keyof typeof PROVISION_FIELD_MAP] ||
    apiField
  )
}

/**
 * Convert API sort field to ES field name for modifiers
 */
export function mapModifierSortField(apiField: string): string {
  return (
    MODIFIER_FIELD_MAP[apiField as keyof typeof MODIFIER_FIELD_MAP] || apiField
  )
}

/**
 * Convert API filter field to ES field name for standard charges
 */
export function mapStandardChargeFilterField(apiField: string): string {
  return (
    STANDARD_CHARGE_FIELD_MAP[
      apiField as keyof typeof STANDARD_CHARGE_FIELD_MAP
    ] || apiField
  )
}

// ============================================================================
// API Request → ES Document Mappers (for create/update operations)
// ============================================================================

/**
 * Map API Contract request to TruePay ES document format
 */
export function mapContractFromApiRequest(apiData: {
  contractName: string
  organizationIds?: string[]
  effectiveDate: string
  endDate: string
  status: string
  cms?: {
    hospitalName: string
    hospitalAddress?: string[]
    hospitalLocation?: string[]
    lastUpdatedOn?: string
    version?: string
    licenseInformation?: {
      licenseNumber?: string
      state: string
    }
  }
}): Partial<TruepayContractEntity> {
  return {
    contract_name: apiData.contractName,
    organization_ids: apiData.organizationIds,
    effective_date_start: apiData.effectiveDate,
    effective_date_end: apiData.endDate,
    status: apiData.status as 'active' | 'draft' | 'expired' | 'inactive',
    cms: apiData.cms
      ? {
          hospital_name: apiData.cms.hospitalName,
          hospital_address: apiData.cms.hospitalAddress || [],
          hospital_location: apiData.cms.hospitalLocation || [],
          last_updated_on: apiData.cms.lastUpdatedOn || '',
          version: apiData.cms.version || '',
          license_information: {
            license_number: apiData.cms.licenseInformation?.licenseNumber,
            state: apiData.cms.licenseInformation?.state || ''
          }
        }
      : undefined
  }
}

/**
 * Map API Payer request to TruePay ES document format
 */
export function mapPayerFromApiRequest(apiData: {
  id: string
  name: string
}): TruepayPayerEntity {
  return {
    payer_id: apiData.id,
    payer_name: apiData.name
  }
}

// ============================================================================
// Searchable Fields Configuration
// ============================================================================

/**
 * Fields that are searchable for contracts (ES field names)
 */
export const CONTRACT_SEARCHABLE_FIELDS = [
  'contract_name',
  'status',
  'cms.hospital_name'
]

/**
 * Fields that are searchable for standard charges (ES field names)
 */
export const STANDARD_CHARGE_SEARCHABLE_FIELDS = [
  'description',
  'code',
  'payer_id',
  'plan_name',
  'methodology'
]

/**
 * Fields that are searchable for provisions (ES field names)
 */
export const PROVISION_SEARCHABLE_FIELDS = [
  'payer_id',
  'plan_name',
  'description'
]

/**
 * Fields that are searchable for modifiers (ES field names)
 */
export const MODIFIER_SEARCHABLE_FIELDS = [
  'modifier_code',
  'modifier_description',
  'payer_id',
  'plan_name',
  'payer_modifier_description'
]
