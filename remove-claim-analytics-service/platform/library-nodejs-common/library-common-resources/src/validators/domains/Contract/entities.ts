import { z } from 'zod'
import { Schemas } from '../../../schemas'

/**
 * Contract internal status enum.
 */
export const ContractInternalStatusEnumSchema = z.enum([
  // no completed contracts uploaded yet
  'missingContract',
  // contracts being uploaded
  'uploadInProgress',
  // just after upload, processing uploaded Contract
  'processing',
  // processed, available for inline edition
  'draft',
  // read-only, used by RR
  'published'
])

/**
 * Date filter operator schema
 */
export const DateFilterOperatorSchema = z.enum(['>=', '>', '<', '<='])

/**
 * Date filter schema with operator and value
 */
export const DateFilterSchema = z.object({
  operator: DateFilterOperatorSchema,
  value: z.string() // iso-date
})

// ============================================================================
// TruePay ES Document Schemas
// Re-exported from base auto-generated schemas for convenience.
// These represent the actual documents stored in Elasticsearch.
// ============================================================================

/**
 * Contract status enum extracted from TruePay contract schema
 */
export const ContractStatusEnumSchema =
  Schemas.validators.truepayContract.shape.status

/**
 * Code type enum extracted from TruePay standard charge schema
 */
export const CodeTypeEnumSchema =
  Schemas.validators.contractStandardCharge.shape.code_type

/**
 * TruePay Contract ES document schema with workflow fields.
 * Extends base truepayContract with internal status and upload tracking.
 */
export const TruePayContractSchema = Schemas.validators.truepayContract

/**
 * TruePay Payer ES document schema.
 */
export const TruePayPayerSchema = Schemas.validators.truepayPayer

/**
 * TruePay Standard Charge ES document schema.
 */
export const TruePayStandardChargeEntitySchema =
  Schemas.validators.contractStandardCharge

/**
 * TruePay Provision ES document schema.
 */
export const TruePayProvisionSchema = Schemas.validators.contractProvision

/**
 * TruePay Modifier ES document schema.
 */
export const TruePayModifierSchema = Schemas.validators.contractModifier
