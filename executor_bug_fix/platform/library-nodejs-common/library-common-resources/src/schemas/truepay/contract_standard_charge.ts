/**
 * Generated Zod validator for truepay/contract_standard_charge.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const contractStandardCharge = z
  .object({
    id: z.string().describe('Internal identifier for this record.').optional(),
    contract_id: z
      .string()
      .describe(
        'Reference to the contract this standard charge is associated with.'
      ),
    description: z
      .string()
      .min(1)
      .describe('CMS: Plain-language description of the item or service.'),
    code_type: z
      .enum([
        'CPT',
        'HCPCS',
        'ICD',
        'DRG',
        'MS-DRG',
        'R-DRG',
        'S-DRG',
        'APS-DRG',
        'AP-DRG',
        'APR-DRG',
        'TRIS-DRG',
        'APC',
        'NDC',
        'HIPPS',
        'LOCAL',
        'EAPG',
        'CDT',
        'RC',
        'CDM'
      ])
      .describe(
        'CMS: Code type (e.g., CPT, HCPCS, ICD, MS-DRG, NDC, LOCAL, etc.).'
      ),
    code: z
      .string()
      .min(1)
      .describe('CMS: Billing code associated with the item or service.'),
    setting: z
      .enum(['inpatient', 'outpatient', 'both'])
      .describe('CMS: Care setting for which these standard charges apply.'),
    drug_unit_of_measurement: z
      .string()
      .min(1)
      .describe('CMS: Drug information unit field (e.g., 1, 5, 10).')
      .optional(),
    drug_type_of_measurement: z
      .enum(['GR', 'ML', 'ME', 'UN', 'F2', 'GM', 'EA'])
      .describe('CMS: Drug information type field (e.g., GR, ML, ME, UN).')
      .optional(),
    minimum_charge: z
      .number()
      .gt(0)
      .describe(
        'CMS: Minimum payer-specific negotiated charge across all plans (derived from standard_charge_dollar).'
      )
      .optional(),
    maximum_charge: z
      .number()
      .gt(0)
      .describe(
        'CMS: Maximum payer-specific negotiated charge across all plans (derived from standard_charge_dollar).'
      )
      .optional(),
    gross_charge: z
      .number()
      .gt(0)
      .describe('CMS: Gross charge for the item or service.')
      .optional(),
    discounted_cash: z
      .number()
      .gt(0)
      .describe('CMS: Discounted cash price for self-pay individuals.')
      .optional(),
    additional_generic_notes: z
      .string()
      .describe(
        'CMS: Additional generic notes applicable to all payers for this item/service.'
      )
      .optional(),
    payer_id: z
      .string()
      .describe('CMS: Payer identifier for this negotiated rate line.'),
    plan_name: z
      .string()
      .min(1)
      .describe('CMS: Plan name for this negotiated rate line.'),
    methodology: z
      .enum([
        'case rate',
        'fee schedule',
        'percent of total billed charges',
        'per diem',
        'other'
      ])
      .describe('CMS: Contracting methodology used for this payer and plan.'),
    standard_charge_dollar: z
      .number()
      .gt(0)
      .describe('CMS: Payer-specific standard charge amount in dollars.')
      .optional(),
    standard_charge_algorithm: z
      .string()
      .describe(
        'CMS: Algorithm used to derive the payer-specific standard charge (if not a simple dollar amount).'
      )
      .optional(),
    standard_charge_percentage: z
      .number()
      .gt(0)
      .describe(
        'CMS: Percentage used to calculate the payer-specific standard charge (if applicable).'
      )
      .optional(),
    estimated_amount: z
      .number()
      .gt(0)
      .describe(
        'CMS: Estimated allowed amount when algorithmic or percentage-based methodologies are used.'
      )
      .optional(),
    additional_payer_notes: z
      .string()
      .min(1)
      .describe('CMS: Additional notes specific to the payer or plan.')
      .optional(),
    modifiers: z
      .array(z.string())
      .describe(
        "List of modifier codes applied to this line (e.g., '50', '62')."
      )
      .optional()
  })
  .describe(
    'Flattened CMS standard charge line item for a specific contract, payer, and plan. Conditional validations are applied in the domain validator layer.'
  )
