import { ContractProvisionSchema } from './entities/provisions'

export const ContractProvisionPostRequestSchema = ContractProvisionSchema.omit({
  id: true
})
