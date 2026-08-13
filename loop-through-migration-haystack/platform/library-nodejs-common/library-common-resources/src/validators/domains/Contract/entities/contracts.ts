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
