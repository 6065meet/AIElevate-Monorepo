import { ContractDetailsGetParamsSchema } from './ContractDetailsGet'
import { ContractSchema } from './entities/contracts'

// Make organization_ids required in the post request schema
export const ContractsPostRequestSchema = ContractSchema.omit({
  id: true,
  status: true
}).extend({
  organization_ids: ContractSchema.shape.organization_ids.refine(
    val => Array.isArray(val) && val.length > 0,
    { message: 'organization_ids must be a non-empty array' }
  )
})

export const ContractsPostUploadRequestSchema = ContractDetailsGetParamsSchema
