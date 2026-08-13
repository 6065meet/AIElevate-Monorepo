import z from 'zod'
import {
  createCursorPaginationListParamsSchema,
  createListParamsFieldMapping,
  createOffsetPaginationListParamsSchema
} from '../Common/entities/listParams'
import {
  buildEnumSchema,
  extractDistinctableFields,
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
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

export const UserFieldsMetadata = {
  'user.email.keyword': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'email'
  },
  'user.name.keyword': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'name'
  },
  'user.roles.keyword': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'role'
  },
  'user.lastSignIn': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'lastSignIn'
  },
  'user.authTypes.keyword': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'authType'
  },
  'user.active': {
    type: 'boolean',
    filterable: true,
    sortable: true,
    columnId: 'status'
  }
} as const

export const UserFieldMapping = createListParamsFieldMapping(UserFieldsMetadata)

const FilterFieldsEnumSchemaInternal = buildEnumSchema(
  extractFilterableFields(UserFieldsMetadata)
)

if (!FilterFieldsEnumSchemaInternal) {
  throw new Error('UserFilterFieldsEnumSchema could not be created')
}

export const UserFilterFieldsEnumSchema = FilterFieldsEnumSchemaInternal

const UserSortFieldValues = extractSortableFields(UserFieldsMetadata)

const SortFieldsEnumSchemaInternal = buildEnumSchema(UserSortFieldValues)

if (!SortFieldsEnumSchemaInternal) {
  throw new Error('UserSortFieldsEnumSchema could not be created')
}

export const UserSortFieldsEnumSchema = SortFieldsEnumSchemaInternal

const UserDistinctFieldValues = extractDistinctableFields(UserFieldsMetadata)

const DistinctFieldsEnumSchemaInternal = buildEnumSchema(
  UserDistinctFieldValues
)

if (!DistinctFieldsEnumSchemaInternal) {
  throw new Error('UserDistinctFieldsEnumSchema could not be created')
}

export const UserDistinctFieldsEnumSchema = DistinctFieldsEnumSchemaInternal

const UserResponseSortFieldValues = Array.from(
  new Set([...UserSortFieldValues, ...UserDistinctFieldValues])
)

const ResponseSortFieldsEnumSchemaInternal = buildEnumSchema(
  UserResponseSortFieldValues
)

if (!ResponseSortFieldsEnumSchemaInternal) {
  throw new Error('UserResponseSortFieldsEnumSchema could not be created')
}

const UserResponseSortFieldsEnumSchema = ResponseSortFieldsEnumSchemaInternal

export const UserGetOffsetParamsSchema = createOffsetPaginationListParamsSchema(
  {
    FilterFieldsEnumSchema: UserFilterFieldsEnumSchema,
    SortFieldsEnumSchema: UserSortFieldsEnumSchema,
    DistinctFieldsEnumSchema: UserDistinctFieldsEnumSchema,
    fieldsMetadata: UserFieldsMetadata
  }
)

export const UserGetCursorParamsSchema = createCursorPaginationListParamsSchema(
  {
    FilterFieldsEnumSchema: UserFilterFieldsEnumSchema,
    SortFieldsEnumSchema: UserSortFieldsEnumSchema,
    DistinctFieldsEnumSchema: UserDistinctFieldsEnumSchema,
    fieldsMetadata: UserFieldsMetadata
  }
)

export const UserGetListParamsDataSchema = z.object({
  user: UserSchema
})

const UserDistinctDataItemSchema = z.record(z.string(), z.unknown())

export const UserGetListParamsResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: UserGetListParamsDataSchema,
    DistinctDataItemSchema: UserDistinctDataItemSchema,
    FilterFieldsEnumSchema: UserFilterFieldsEnumSchema,
    SortFieldsEnumSchema: UserResponseSortFieldsEnumSchema
  })
