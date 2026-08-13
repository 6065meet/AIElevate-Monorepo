import { z } from 'zod'

export const DefaultReqHeadersSchema = z.object({
  'x-request-id': z.string().optional(),
  'x-user-id': z.string().optional()
})
