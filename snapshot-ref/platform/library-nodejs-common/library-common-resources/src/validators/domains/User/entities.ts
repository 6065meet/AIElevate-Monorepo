import { z } from 'zod'
import { Schemas } from '../../../schemas'
import { ISODateTimeStringSchema } from '../../utils/dates'

/**
 * User context schema (metadata about the user making the request)
 */
export const UserContextSchema = z.object({
  userId: z.string().optional(),
  requestId: z.string().optional()
})

/** Unwrap User.user to get the shape */
const UnwrapUserSchema = Schemas.validators.user.shape.user.unwrap()

/**
 * Extended User schema with default values.
 */
export const UserSchema = UnwrapUserSchema.extend({
  createdAt: UnwrapUserSchema.shape.createdAt.default(new Date().toISOString())
})

/**
 * Represent a "normalized" version of user's account.
 */
export const UserAccountSchema = z.object({
  name: UserSchema.shape.name.default('Unknown user'),
  email: UserSchema.shape.email,
  roles: UserSchema.shape.roles,
  active: UserSchema.shape.active,
  authTypes: UserSchema.shape.authTypes,
  lastSignIn: ISODateTimeStringSchema.optional()
})

export const UserRoleEnumSchema = Schemas.validators.userRole

export const UserRoleItemSchema = z.object({
  roleId: UserRoleEnumSchema,
  userCount: z.number()
})

export const UserParamsRequestSchema = z.object({
  email: z.email()
})
