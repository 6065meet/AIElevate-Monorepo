import { Schemas } from '../../../../schemas'

/**
 * Contract status enum extracted from TruePay contract schema
 */
export const ContractStatusEnumSchema =
  Schemas.validators.truepayContract.shape.status

/**
 * Code type enum extracted from TruePay standard charge schema
 */
export const ContractCodeTypeEnumSchema =
  Schemas.validators.contractStandardCharge.shape.code_type

/**
 * Plan type enum extracted from TruePay standard charge schema
 */
export const ContractPlanTypeEnumSchema =
  Schemas.validators.contractStandardCharge.shape.plan_type

/**
 * Methodology enum extracted from TruePay standard charge schema
 */
export const ContractMethodologyEnumSchema =
  Schemas.validators.contractStandardCharge.shape.methodology

/**
 * Setting enum extracted from TruePay standard charge schema
 */
export const ContractSettingEnumSchema =
  Schemas.validators.contractStandardCharge.shape.setting

/**
 * Drug type of measurement enum extracted from TruePay standard charge schema
 */
export const ContractDrugTypeOfMeasurementEnumSchema =
  Schemas.validators.contractStandardCharge.shape.drug_type_of_measurement

/**
 * TruePay Contract extended schema.
 */
export const ContractSchema = Schemas.validators.truepayContract

/**
 * Machine-readable `ValidationError.meta` shape thrown when a contract name
 * collides with another contract sharing an organization. Shared by the
 * middleware (throwing) and the client (matching on the response body) so
 * neither side hardcodes the raw strings independently.
 */
export const CONTRACT_NAME_DUPLICATE_META = {
  field: 'contract_name',
  reason: 'duplicate_contract_name'
} as const
