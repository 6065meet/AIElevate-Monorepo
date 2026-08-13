/**
 * Generated Zod validator for truepay/contract_standard_charge.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const contractStandardCharge = z
  .object({
    id: z
      .union([
        z.string().describe('Internal identifier for this record.'),
        z.null().describe('Internal identifier for this record.')
      ])
      .describe('Internal identifier for this record.')
      .optional(),
    contract_id: z
      .string()
      .describe(
        'Reference to the contract this standard charge is associated with.'
      ),
    contract_name: z
      .union([
        z
          .string()
          .describe(
            'Denormalized contract display name resolved from contract_id for search and UI convenience.'
          ),
        z
          .null()
          .describe(
            'Denormalized contract display name resolved from contract_id for search and UI convenience.'
          )
      ])
      .describe(
        'Denormalized contract display name resolved from contract_id for search and UI convenience.'
      )
      .optional(),
    description: z
      .string()
      .min(1)
      .describe('CMS: Plain-language description of the item or service.'),
    code_type: z
      .enum([
        'CPT',
        'CPT-4',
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
      .union([
        z
          .string()
          .min(1)
          .describe('CMS: Drug information unit field (e.g., 1, 5, 10).'),
        z.null().describe('CMS: Drug information unit field (e.g., 1, 5, 10).')
      ])
      .describe('CMS: Drug information unit field (e.g., 1, 5, 10).')
      .optional(),
    drug_type_of_measurement: z
      .union([
        z.literal('GR'),
        z.literal('ML'),
        z.literal('ME'),
        z.literal('UN'),
        z.literal('F2'),
        z.literal('GM'),
        z.literal('EA'),
        z.literal(null)
      ])
      .describe('CMS: Drug information type field (e.g., GR, ML, ME, UN).')
      .optional(),
    minimum_charge: z
      .union([
        z
          .number()
          .gte(0.01)
          .describe(
            'CMS: Minimum payer-specific negotiated charge across all plans (derived from standard_charge_dollar).'
          ),
        z
          .null()
          .describe(
            'CMS: Minimum payer-specific negotiated charge across all plans (derived from standard_charge_dollar).'
          )
      ])
      .describe(
        'CMS: Minimum payer-specific negotiated charge across all plans (derived from standard_charge_dollar).'
      )
      .optional(),
    maximum_charge: z
      .union([
        z
          .number()
          .gte(0.01)
          .describe(
            'CMS: Maximum payer-specific negotiated charge across all plans (derived from standard_charge_dollar).'
          ),
        z
          .null()
          .describe(
            'CMS: Maximum payer-specific negotiated charge across all plans (derived from standard_charge_dollar).'
          )
      ])
      .describe(
        'CMS: Maximum payer-specific negotiated charge across all plans (derived from standard_charge_dollar).'
      )
      .optional(),
    gross_charge: z
      .union([
        z
          .number()
          .gte(0.01)
          .describe('CMS: Gross charge for the item or service.'),
        z.null().describe('CMS: Gross charge for the item or service.')
      ])
      .describe('CMS: Gross charge for the item or service.')
      .optional(),
    discounted_cash: z
      .union([
        z
          .number()
          .gte(0.01)
          .describe('CMS: Discounted cash price for self-pay individuals.'),
        z
          .null()
          .describe('CMS: Discounted cash price for self-pay individuals.')
      ])
      .describe('CMS: Discounted cash price for self-pay individuals.')
      .optional(),
    additional_generic_notes: z
      .union([
        z
          .string()
          .describe(
            'CMS: Additional generic notes applicable to all payers for this item/service.'
          ),
        z
          .null()
          .describe(
            'CMS: Additional generic notes applicable to all payers for this item/service.'
          )
      ])
      .describe(
        'CMS: Additional generic notes applicable to all payers for this item/service.'
      )
      .optional(),
    payer_id: z
      .string()
      .describe('CMS: Payer identifier for this negotiated rate line.'),
    payer_name: z
      .union([
        z.string().describe('CMS: Payer name for this negotiated rate line.'),
        z.null().describe('CMS: Payer name for this negotiated rate line.')
      ])
      .describe('CMS: Payer name for this negotiated rate line.')
      .optional(),
    plan_type: z
      .enum(['PPO', 'HMO', 'EPO', 'POS'])
      .describe('CMS: Plan type for this negotiated rate line.'),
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
      .union([
        z
          .number()
          .gte(0.01)
          .describe('CMS: Payer-specific standard charge amount in dollars.'),
        z
          .null()
          .describe('CMS: Payer-specific standard charge amount in dollars.')
      ])
      .describe('CMS: Payer-specific standard charge amount in dollars.')
      .optional(),
    standard_charge_algorithm: z
      .union([
        z
          .string()
          .describe(
            'CMS: Algorithm used to derive the payer-specific standard charge (if not a simple dollar amount).'
          ),
        z
          .null()
          .describe(
            'CMS: Algorithm used to derive the payer-specific standard charge (if not a simple dollar amount).'
          )
      ])
      .describe(
        'CMS: Algorithm used to derive the payer-specific standard charge (if not a simple dollar amount).'
      )
      .optional(),
    standard_charge_percentage: z
      .union([
        z
          .number()
          .gte(0.01)
          .describe(
            'CMS: Percentage used to calculate the payer-specific standard charge (if applicable).'
          ),
        z
          .null()
          .describe(
            'CMS: Percentage used to calculate the payer-specific standard charge (if applicable).'
          )
      ])
      .describe(
        'CMS: Percentage used to calculate the payer-specific standard charge (if applicable).'
      )
      .optional(),
    estimated_amount: z
      .union([
        z
          .number()
          .gte(0.01)
          .describe(
            'CMS: Estimated allowed amount when algorithmic or percentage-based methodologies are used.'
          ),
        z
          .null()
          .describe(
            'CMS: Estimated allowed amount when algorithmic or percentage-based methodologies are used.'
          )
      ])
      .describe(
        'CMS: Estimated allowed amount when algorithmic or percentage-based methodologies are used.'
      )
      .optional(),
    additional_payer_notes: z
      .union([
        z
          .string()
          .min(1)
          .describe('CMS: Additional notes specific to the payer or plan.'),
        z
          .null()
          .describe('CMS: Additional notes specific to the payer or plan.')
      ])
      .describe('CMS: Additional notes specific to the payer or plan.')
      .optional(),
    modifiers: z
      .union([
        z
          .string()
          .describe("modifier codes applied to this line (e.g., '50', '62')."),
        z
          .null()
          .describe("modifier codes applied to this line (e.g., '50', '62').")
      ])
      .describe("modifier codes applied to this line (e.g., '50', '62').")
      .optional()
  })
  .describe(
    'Flattened CMS standard charge line item for a specific contract, payer, and plan. Conditional validations are applied in the domain validator layer.'
  )
