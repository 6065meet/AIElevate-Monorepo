import z from 'zod'
import { EHRVendorSchema } from './entities'

export const EHRVendorsListGetRequestSchema = z.object({})

export const EHRVendorsListGetResponseSchema = EHRVendorSchema.array()
