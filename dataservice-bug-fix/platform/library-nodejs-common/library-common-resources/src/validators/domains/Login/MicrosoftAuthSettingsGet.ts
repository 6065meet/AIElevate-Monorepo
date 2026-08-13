import { z } from 'zod'
import { userRole } from '../../../schemas/users/entities/user_role'

export const RoleProfile = z.object({
  groupName: z.string(),
  roleId: userRole
})

export const MicrosoftAuthSettingsGetRequestSchema = z.object({
  signupEnabled: z.boolean(),
  autoLogin: z.boolean(),
  activateNewAccount: z.boolean(),
  profiles: RoleProfile.array(),
  defaultRoleId: userRole
})

export const MicrosoftAuthSettingsGetResponseSchema = z.object({
  active: z.boolean(),
  name: z.string(),
  description: z.string(),
  type: z.string(),
  protocol: z.string(),
  signupEnabled: z.boolean(),
  autoLogin: z.boolean(),
  activateNewAccount: z.boolean(),
  profiles: RoleProfile.array(),
  defaultRoleId: userRole
})

export const MicrosoftGrantAccessRequestSchema = z.object({})

export const MicrosoftGrantAccessResponseSchema = z.object({
  url: z.string()
})
