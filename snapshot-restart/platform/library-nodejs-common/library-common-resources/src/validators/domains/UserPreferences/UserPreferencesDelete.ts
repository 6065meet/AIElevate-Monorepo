import { z } from 'zod'
import { CommonDomain } from '../Common'

export const UserPreferenceDeleteParamsSchema = z.object({
  preferenceName: z.string()
})

export const UserPreferenceDeleteResponseSchema =
  CommonDomain.validators.ServiceAiDataDeleteBulkResponseSchema
