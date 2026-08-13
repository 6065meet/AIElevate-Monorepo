import z from 'zod'
import { Schemas } from '../../../schemas'

export const EmailDigestReportsSchema = Schemas.validators.emailDigestReports

export const EmailDigestSchedulersSchema =
  Schemas.validators.emailDigestSchedulers

/**
 * Enum for Email Digest Scheduler status values
 */
export const EmailDigestSchedulerStatusEnum = z.enum([
  'active',
  'inactive',
  'error'
])

/**
 * Enum for Email Digest Scheduler frequency values
 */
export const EmailDigestSchedulerFrequencyEnum = z.enum([
  'daily',
  'weekly',
  'monthly',
  'quarterly',
  'yearly',
  'custom'
])

export const EmailDigestSchedulersParamsSchema = z.object({
  schedulerId: z.string()
})
