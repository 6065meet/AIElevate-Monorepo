import z from 'zod'
import {
  createCursorPaginationListParamsSchema,
  createOffsetPaginationListParamsSchema
} from '../Common/entities/listParams'
import { createListParamsSearchResultsOutputSchema } from '../Common/entities/listParams/results'
import { UserSchema } from './entities'

export const UserGetResponseSchema = z.object({
  user: UserSchema
})

export const UserGetProfileResponseSchema = z
  .object({
    user: UserSchema
  })
  .nullable()

/**
 * List Params Schema for User Get List with Offset Pagination.
 */

const FilterFieldsEnumSchema = z.enum([
  'user.email.keyword',
  'user.name.keyword',
  'user.active'
])

const SortFieldsEnumSchema = z.enum(['user.email.keyword', 'user.name.keyword'])

export const UserGetOffsetParamsSchema = createOffsetPaginationListParamsSchema(
  {
    FilterFieldsEnumSchema,
    SortFieldsEnumSchema
  }
)

export const UserGetCursorParamsSchema = createCursorPaginationListParamsSchema(
  {
    FilterFieldsEnumSchema,
    SortFieldsEnumSchema
  }
)

export const UserGetListParamsDataSchema = z.object({
  user: UserSchema
})

export const UserGetListParamsResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: UserGetListParamsDataSchema,
    FilterFieldsEnumSchema,
    SortFieldsEnumSchema
  })
