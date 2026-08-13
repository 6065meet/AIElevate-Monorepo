import { z } from 'zod'
import { userRole } from '../../../schemas/users/entities/user_role'

export const MagicLinkSettingsGetRequestSchema = z.object({
  signupEnabled: z.boolean(),
  activateNewAccount: z.boolean(),
  linkExpiryTime: z.number(), //in seconds
  emailSubject: z.string(),
  defaultRoleId: userRole
})

export const MagicLinkSettingsGetResponseSchema = z.object({
  active: z.boolean(),
  name: z.string(),
  description: z.string(),
  type: z.string(),
  protocol: z.string(),
  signupEnabled: z.boolean(),
  activateNewAccount: z.boolean(),
  linkExpiryTime: z.number(), //in seconds
  emailSubject: z.string(),
  defaultRoleId: userRole
})
