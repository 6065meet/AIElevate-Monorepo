import z from 'zod'
import { UserSchema } from './entities'

export const UserGetRequestSchema = z.object({})

export const UserGetResponseSchema = z.object({
  user: UserSchema
})

export const UserGetProfileResponseSchema = z
  .object({
    user: UserSchema
  })
  .nullable()
