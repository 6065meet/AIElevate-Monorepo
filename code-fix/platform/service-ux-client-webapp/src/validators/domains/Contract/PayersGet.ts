import { z } from 'zod'
import { PayerSchema } from './entities'

export const PayersGetRequestSchema = z.object({})

export const PayersGetResponseSchema = z.array(PayerSchema)
