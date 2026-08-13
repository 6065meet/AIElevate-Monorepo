import z from 'zod'

export const EHRVendorSchema = z.object({
  name: z.string(),
  id: z.string()
})
