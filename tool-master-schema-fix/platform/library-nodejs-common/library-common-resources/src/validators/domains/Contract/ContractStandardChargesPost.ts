import { ContractStandardChargeSchema } from './entities/standardCharges'

export const ContractStandardChargePostRequestSchema =
  ContractStandardChargeSchema.omit({
    id: true,
    contract_name: true
  })
