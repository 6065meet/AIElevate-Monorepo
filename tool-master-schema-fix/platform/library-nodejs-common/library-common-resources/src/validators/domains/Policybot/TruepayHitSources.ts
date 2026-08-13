import { z } from 'zod'

/**
 * Schema for validating contract ES hit source fields needed for policybot resolution.
 * Defines payer_id and cms fields from the TruePay contract schema (src/schemas/truepay/truepay_contract.ts).
 * NOTE: Inline definition required for reliable Zod validation with ES hit source data.
 * Mirrors: truepayContract.shape.payer_id, truepayContract.shape.cms
 */
export const ContractHitSourceSchema = z.object({
  payer_id: z.string(),
  cms: z
    .object({
      license_information: z
        .object({
          state: z.string().optional()
        })
        .optional()
    })
    .optional()
})

/**
 * Schema for validating payer ES hit source fields needed for policybot resolution.
 * Defines policybot_id and payer_name fields from the TruePay payer schema (src/schemas/truepay/truepay_payer.ts).
 * NOTE: Inline definition required for reliable Zod validation with ES hit source data.
 * Mirrors: truepayPayer.shape.policybot_id, truepayPayer.shape.payer_name
 */
export const PayerHitSourceSchema = z.object({
  policybot_id: z.union([z.string(), z.null()]).optional(),
  payer_name: z.string()
})
