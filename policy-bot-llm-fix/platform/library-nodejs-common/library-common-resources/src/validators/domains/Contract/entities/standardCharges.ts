import z from 'zod'
import { Schemas } from '../../../../schemas'

export const ContractStandardChargeSchema =
  Schemas.validators.contractStandardCharge

export const ContractStandardChargeParamsSchema = z.object({
  chargeId: z.string().describe('The unique identifier of the charge')
})
