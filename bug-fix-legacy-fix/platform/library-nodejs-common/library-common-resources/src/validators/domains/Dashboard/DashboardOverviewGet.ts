import { z } from 'zod'

export const StringOrNumberOrNullSchema = z.string().or(z.number()).or(z.null())

export const DashboardOverviewGetRequestSchema = z.object({
  start: z.string(),
  end: z.string(),
  organizationIds: z.string().array().optional()
})

export const DashboardOverviewGetResponseSchema = z.object({
  message: z.string().nonempty('Message cannot be empty'),
  index: z
    .number()
    .int()
    .nonnegative('Index must be a non-negative integer')
    .min(0)
    .max(10),
  value: StringOrNumberOrNullSchema.array()
})
