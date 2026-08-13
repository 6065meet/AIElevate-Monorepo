import { z } from 'zod'

/**
 * Stores the Entra tenant/application credentials required for OIDC sign-in.
 */
export const EntraIdConfigUpsertRequestSchema = z.object({
  tenantId: z.string().trim().min(1),
  clientId: z.string().trim().min(1),
  clientSecret: z.string().trim().min(1)
})

/**
 * Returns a simple success message after the credentials are persisted.
 */
export const EntraIdConfigUpsertResponseSchema = z.object({
  message: z.string()
})

/**
 * Response schema for the test-status endpoint.
 * The original tab polls this to learn whether the test tab completed.
 */
export const EntraIdTestStatusResponseSchema = z.object({
  status: z.enum(['pending', 'success', 'error']),
  message: z.string().optional(),
  // loginEmail gets after a successful test, saved in the browser session
  loginEmail: z.string().optional(),
  // Whether the access token had GroupMember.Read.All and User.Read delegated permissions
  hasRequiredPermissions: z.boolean().optional()
})
