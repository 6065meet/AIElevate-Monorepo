import { ContractStandardChargeSchema } from './entities/standardCharges'

export const ContractStandardChargePutRequestSchema =
  ContractStandardChargeSchema.omit({
    id: true,
    contract_name: true
  }).partial()
