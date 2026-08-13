import { z } from 'zod'

export const OrganizationEhrNotesGetRequestSchema = z.object({
  enabled: z.boolean()
})

export const OrganizationEhrNotesGetResponseSchema = z.object({
  organizationId: z.string(),
  notesEnabled: z.boolean()
})

export const OrganizationEhrNotesToggleRequestSchema = z.object({
  organizationId: z.string().min(1, 'Organization ID is required'),
  enabled: z.boolean()
})

export const OrganizationEhrNotesToggleResponseSchema = z.object({
  organizationId: z.string(),
  notesEnabled: z.boolean(),
  error: z.string().optional()
})

export const OrganizationIdParamsSchema = z.object({
  id: z.string().min(1, 'Organization ID is required')
})
