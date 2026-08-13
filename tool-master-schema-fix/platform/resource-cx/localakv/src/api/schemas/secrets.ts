import { z } from 'zod'
import {
  DeleteSecretDataSchema,
  GetSecretDataSchema,
  GetSecretQuerySchema,
  ListSecretsDataSchema,
  ListSecretsQuerySchema,
  PutSecretBodySchema,
  SecretPathParamsSchema,
  UpsertSecretDataSchema
} from '@/common/contracts/secrets'

/**
 * Validation schemas for the list secrets route.
 */
export const ListSecretsRouteSchemas = {
  query: { schema: ListSecretsQuerySchema },
  response: { schema: ListSecretsDataSchema }
}

/**
 * Validation schemas for the get secret route.
 */
export const GetSecretRouteSchemas = {
  query: { schema: GetSecretQuerySchema },
  params: { schema: SecretPathParamsSchema },
  response: { schema: GetSecretDataSchema }
}

/**
 * Validation schemas for the secret existence route.
 */
export const HeadSecretRouteSchemas = {
  params: { schema: SecretPathParamsSchema },
  response: { schema: z.object({}) }
}

/**
 * Validation schemas for the upsert secret route.
 */
export const PutSecretRouteSchemas = {
  params: { schema: SecretPathParamsSchema },
  body: { schema: PutSecretBodySchema },
  response: { schema: UpsertSecretDataSchema }
}

/**
 * Validation schemas for the delete secret route.
 */
export const DeleteSecretRouteSchemas = {
  params: { schema: SecretPathParamsSchema },
  response: { schema: DeleteSecretDataSchema }
}

/**
 * Validation schemas for the bulk import route.
 */
export const BulkImportRouteSchemas = {
  body: {
    schema: z.object({
      items: z.array(
        z.object({
          name: SecretPathParamsSchema.shape.name,
          value: z.string()
        })
      )
    })
  },
  response: {
    schema: z.object({
      imported: z.number()
    })
  }
}
