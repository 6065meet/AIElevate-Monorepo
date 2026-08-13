import type { z } from 'zod'
import { Schemas } from '@/library-common-resources/schemas'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'

const TRANS_BASE = 'routes.truePay.enum'
/**
 * Option for a dropdown/select field
 */
export interface FormFieldOption {
  id: string
  name: string
}

/**
 * Schema-derived options for contract standard charge form fields
 */
export interface ContractChargeFormFieldOptions {
  codeTypeOptions: FormFieldOption[]
  settingOptions: FormFieldOption[]
  planTypeOptions: FormFieldOption[]
  methodologyOptions: FormFieldOption[]
  drugTypeOptions: FormFieldOption[]
}

/**
 * Extracts code type options from the contract standard charge schema
 * @param i18n - I18n helpers instance
 * @returns Array of code type options with translations
 */
export function getCodeTypeOptions(i18n: I18nHelpers): FormFieldOption[] {
  const chargeSchema = Schemas.validators.contractStandardCharge.shape
  const codeTypeKeyName = 'code_type'
  const codeTypeValues = chargeSchema[codeTypeKeyName].options
  return codeTypeValues.map(value => ({
    id: value,
    name: i18n.t(`${TRANS_BASE}.${codeTypeKeyName}.${value}`)
  }))
}

/**
 * Extracts setting options from the contract standard charge schema
 * @param i18n - I18n helpers instance
 * @returns Array of setting options with translations
 */
export function getSettingOptions(i18n: I18nHelpers): FormFieldOption[] {
  const chargeSchema = Schemas.validators.contractStandardCharge.shape
  const settingKeyName = 'setting'
  const settingValues = chargeSchema[settingKeyName].options
  return settingValues.map(value => ({
    id: value,
    name: i18n.t(`${TRANS_BASE}.${settingKeyName}.${value}`)
  }))
}

/**
 * Extracts plan type options from the contract standard charge schema
 * @param i18n - I18n helpers instance
 * @returns Array of plan type options with translations
 */
export function getPlanTypeOptions(i18n: I18nHelpers): FormFieldOption[] {
  const chargeSchema = Schemas.validators.contractStandardCharge.shape
  const planTypeKeyName = 'plan_type'
  const planTypeValues = chargeSchema[planTypeKeyName].options
  return planTypeValues.map(value => ({
    id: value,
    name: i18n.t(`${TRANS_BASE}.${planTypeKeyName}.${value}`)
  }))
}

/**
 * Extracts methodology options from the contract standard charge schema
 * @param i18n - I18n helpers instance
 * @returns Array of methodology options with translations
 */
export function getMethodologyOptions(i18n: I18nHelpers): FormFieldOption[] {
  const chargeSchema = Schemas.validators.contractStandardCharge.shape
  const methodologyKeyName = 'methodology'
  const methodologyValues = chargeSchema[methodologyKeyName].options
  return methodologyValues.map(value => ({
    id: value,
    name: i18n.t(`${TRANS_BASE}.${methodologyKeyName}.${value}`)
  }))
}

/**
 * Extracts drug type of measurement options from the contract standard charge schema
 * @param i18n - I18n helpers instance
 * @returns Array of drug type options with translations
 */
export function getDrugTypeOptions(i18n: I18nHelpers): FormFieldOption[] {
  const chargeSchema = Schemas.validators.contractStandardCharge.shape
  const drugTypeKeyName = 'drug_type_of_measurement'
  const drugTypeSchema = chargeSchema[drugTypeKeyName].unwrap()
  type DrugType = NonNullable<z.infer<typeof drugTypeSchema>>
  const drugTypeValues = drugTypeSchema.options
    .map((option: { value?: unknown }) => option.value)
    .filter((value: unknown): value is DrugType => value !== null) as DrugType[]
  return drugTypeValues.map(value => ({
    id: value,
    name: i18n.t(`${TRANS_BASE}.${drugTypeKeyName}.${value}`)
  }))
}

/**
 * Extracts all form field options from the contract standard charge schema
 * Convenience function that calls all individual option getters
 * Used by stores that manage contract charge forms
 *
 * @param i18n - I18n helpers from the store
 * @returns ContractChargeFormFieldOptions object with all dropdown options
 */
export function getContractChargeFormFieldOptions(
  i18n: I18nHelpers
): ContractChargeFormFieldOptions {
  return {
    codeTypeOptions: getCodeTypeOptions(i18n),
    settingOptions: getSettingOptions(i18n),
    planTypeOptions: getPlanTypeOptions(i18n),
    methodologyOptions: getMethodologyOptions(i18n),
    drugTypeOptions: getDrugTypeOptions(i18n)
  }
}
