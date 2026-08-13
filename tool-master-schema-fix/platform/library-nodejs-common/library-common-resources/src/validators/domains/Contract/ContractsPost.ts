import { ContractSchema } from './entities/contracts'

// Make organization_ids required in the post request schema
export const ContractsPostRequestSchema = ContractSchema.omit({
  id: true,
  status: true,
  payer_name: true,
  organization_names: true
}).extend({
  organization_ids: ContractSchema.shape.organization_ids.unwrap().min(1)
})
