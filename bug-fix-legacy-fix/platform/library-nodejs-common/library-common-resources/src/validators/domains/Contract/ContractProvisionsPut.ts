import { ContractProvisionSchema } from './entities/provisions'

export const ContractProvisionPutRequestSchema = ContractProvisionSchema.omit({
  id: true
}).partial()
