/**
 * TruePay CMS Conditional Validators
 *
 * These validators extend the base auto-generated TruePay schemas and apply
 * CMS Price Transparency conditional validations using Zod's .superRefine().
 *
 * The base schemas in src/schemas/truepay/ are auto-generated from JSON Schema.
 * This file adds business rule validations that can't be expressed in JSON Schema
 * or that json-schema-to-zod doesn't support (allOf/anyOf/if-then).
 *
 * NOTE: Base schemas use snake_case (matching ES/JSON Schema), while API responses
 * use camelCase. Use TruePayMappers to convert between formats.
 *
 * CMS Conditional Validations Applied:
 * 1. Must have at least one pricing field (gross_charge, discounted_cash, or payer pricing)
 * 2. If code_type is NDC, drug information is required
 * 3. If methodology is "other", additional_payer_notes is required
 * 4. If standard_charge_dollar exists, minimum_charge and maximum_charge required
 * 5. If percentage/algorithm exists WITHOUT dollar, estimated_amount required
 */

import { Schemas } from '../../../schemas'

// ============================================================================
// Standard Charge with CMS Conditional Validations
// ============================================================================

/**
 * CMS-compliant Standard Charge validator
 *
 * Uses the base contractStandardCharge schema directly.
 * CMS conditional validations are commented out for now.
 *
 * Uses snake_case property names to match ES/JSON Schema format.
 */
export const TruePayStandardChargeSchema =
  Schemas.validators.contractStandardCharge

/*
 * CMS Conditional Validations (commented out for now)
 *
export const TruePayStandardChargeSchemaWithValidations =
  Schemas.validators.contractStandardCharge.superRefine((data, ctx) => {
    // Validation 1: Must have at least one pricing type
    const hasGrossCharge = data.gross_charge !== undefined
    const hasDiscountedCash = data.discounted_cash !== undefined
    const hasPayerPricing =
      data.standard_charge_dollar !== undefined ||
      data.standard_charge_algorithm !== undefined ||
      data.standard_charge_percentage !== undefined

    if (!hasGrossCharge && !hasDiscountedCash && !hasPayerPricing) {
      ctx.addIssue({
        code: 'custom',
        message:
          'At least one of gross_charge, discounted_cash, or payer pricing (standard_charge_dollar, standard_charge_algorithm, or standard_charge_percentage) is required',
        path: ['gross_charge']
      })
    }

    // Validation 2: If standard_charge_dollar exists, minimum and maximum are required
    if (data.standard_charge_dollar !== undefined) {
      if (data.minimum_charge === undefined) {
        ctx.addIssue({
          code: 'custom',
          message:
            'minimum_charge is required when standard_charge_dollar is provided',
          path: ['minimum_charge']
        })
      }
      if (data.maximum_charge === undefined) {
        ctx.addIssue({
          code: 'custom',
          message:
            'maximum_charge is required when standard_charge_dollar is provided',
          path: ['maximum_charge']
        })
      }
    }

    // Validation 3: If code_type is NDC, drug information is required
    if (data.code_type === 'NDC') {
      if (!data.drug_unit_of_measurement) {
        ctx.addIssue({
          code: 'custom',
          message: 'drug_unit_of_measurement is required when code_type is NDC',
          path: ['drug_unit_of_measurement']
        })
      }
      if (!data.drug_type_of_measurement) {
        ctx.addIssue({
          code: 'custom',
          message: 'drug_type_of_measurement is required when code_type is NDC',
          path: ['drug_type_of_measurement']
        })
      }
    }

    // Validation 4: If methodology is "other", additional_payer_notes is required
    if (data.methodology === 'other' && !data.additional_payer_notes) {
      ctx.addIssue({
        code: 'custom',
        message:
          'additional_payer_notes is required when methodology is "other"',
        path: ['additional_payer_notes']
      })
    }

    // Validation 5: If percentage or algorithm exists WITHOUT dollar, estimated_amount is required
    const hasPercentageOrAlgorithm =
      data.standard_charge_percentage !== undefined ||
      data.standard_charge_algorithm !== undefined
    const hasDollar = data.standard_charge_dollar !== undefined

    if (
      hasPercentageOrAlgorithm &&
      !hasDollar &&
      data.estimated_amount === undefined
    ) {
      ctx.addIssue({
        code: 'custom',
        message:
          'estimated_amount is required when using standard_charge_percentage or standard_charge_algorithm without standard_charge_dollar',
        path: ['estimated_amount']
      })
    }
  })
*/
