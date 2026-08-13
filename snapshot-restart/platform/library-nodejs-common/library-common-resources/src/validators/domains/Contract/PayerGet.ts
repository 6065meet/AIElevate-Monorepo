import { z } from 'zod'
import { PayerSchema } from './entities/payers'

export const PayerGetParamsSchema = z.object({
  id: z.string()
})

export const PayerGetResponseSchema = PayerSchema
