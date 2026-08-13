import { z } from 'zod'
import { apiSuccessSchema } from '@/common/contracts/api'

/**
 * Secret name validation schema.
 */
export const SecretNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z0-9-_.]+$/, 'Secret name contains unsupported characters')

/**
 * Full secret entity schema.
 */
export const SecretEntitySchema = z.object({
  name: SecretNameSchema,
  value: z.string(),
  createdAt: z.string(),
  updatedAt: z.string()
})

/**
 * Secret metadata schema without value.
 */
export const SecretMetadataSchema = SecretEntitySchema.omit({ value: true })

/**
 * Request body schema for secret upsert.
 */
export const PutSecretBodySchema = z.object({
  value: z.string()
})

/**
 * Query schema for list endpoint filters.
 */
export const ListSecretsQuerySchema = z.object({
  prefix: z.string().optional(),
  search: z.string().optional()
})

/**
 * Query schema for includeValue option.
 */
export const GetSecretQuerySchema = z.object({
  includeValue: z
    .enum(['true', 'false'])
    .optional()
    .transform(value => value !== 'false')
})

/**
 * Route params schema for secret name paths.
 */
export const SecretPathParamsSchema = z.object({
  name: SecretNameSchema
})

/**
 * Response data schema for list endpoint.
 */
export const ListSecretsDataSchema = z.object({
  items: z.array(SecretMetadataSchema)
})

/**
 * Response data schema for get endpoint.
 */
export const GetSecretDataSchema = z.object({
  secret: SecretEntitySchema
})

/**
 * Response data schema for delete endpoint.
 */
export const DeleteSecretDataSchema = z.object({
  deleted: z.boolean(),
  name: SecretNameSchema
})

/**
 * Response data schema for upsert endpoint.
 */
export const UpsertSecretDataSchema = z.object({
  secret: SecretEntitySchema
})

/**
 * Success envelope schema for list endpoint.
 */
export const ListSecretsResponseSchema = apiSuccessSchema(ListSecretsDataSchema)

/**
 * Success envelope schema for get endpoint.
 */
export const GetSecretResponseSchema = apiSuccessSchema(GetSecretDataSchema)

/**
 * Success envelope schema for delete endpoint.
 */
export const DeleteSecretResponseSchema = apiSuccessSchema(
  DeleteSecretDataSchema
)

/**
 * Success envelope schema for upsert endpoint.
 */
export const UpsertSecretResponseSchema = apiSuccessSchema(
  UpsertSecretDataSchema
)

/**
 * Full secret entity type.
 */
export type SecretEntity = z.infer<typeof SecretEntitySchema>

/**
 * Secret metadata type.
 */
export type SecretMetadata = z.infer<typeof SecretMetadataSchema>

/**
 * Upsert request body type.
 */
export type PutSecretBody = z.infer<typeof PutSecretBodySchema>
