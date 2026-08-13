import { type ZodTypeAny, z } from 'zod'
import {
  createQueryStringFiltersSchema,
  normalizeQueryParams,
  WILDCARD_FIELD
} from './filter'
import {
  PaginationCursorParametersSchema,
  PaginationOffsetParametersSchema
} from './pagination'
import { createSortSchema } from './sort'
import type { FieldsMetadata } from './types'

// Re-export constants
export { WILDCARD_FIELD }

/**
 * Create pagination parameters schema with offset pagination
 */
export function createOffsetPaginationListParamsSchema<
  TZodFilterEnum extends ZodTypeAny,
  TZodSortEnum extends ZodTypeAny
>(schemas: {
  FilterFieldsEnumSchema: TZodFilterEnum
  SortFieldsEnumSchema: TZodSortEnum
  fieldsMetadata?: FieldsMetadata
}) {
  const filtersSchema = createQueryStringFiltersSchema(
    schemas.FilterFieldsEnumSchema
  )

  const combinedSchema = filtersSchema
    .extend(createSortSchema(schemas.SortFieldsEnumSchema).shape)
    .extend(PaginationOffsetParametersSchema.shape)

  // Apply qs-based normalization to handle bracket notation from Express/Fastify
  const preprocessed = z.preprocess(normalizeQueryParams, combinedSchema)

  // Add fieldsMetadata to the parsed result if provided
  if (schemas.fieldsMetadata) {
    return preprocessed.transform(val => ({
      ...val,
      fieldsMetadata: schemas.fieldsMetadata
    }))
  }

  return preprocessed
}

export type OffsetPaginationListParams = z.infer<
  ReturnType<typeof createOffsetPaginationListParamsSchema<any, any>>
> & {
  fieldsMetadata?: FieldsMetadata
}

/**
 * Create pagination parameters schema with cursor pagination
 */
export function createCursorPaginationListParamsSchema<
  TZodFilterEnum extends ZodTypeAny,
  TZodSortEnum extends ZodTypeAny
>(schemas: {
  FilterFieldsEnumSchema: TZodFilterEnum
  SortFieldsEnumSchema: TZodSortEnum
  fieldsMetadata?: FieldsMetadata
}) {
  const filtersSchema = createQueryStringFiltersSchema(
    schemas.FilterFieldsEnumSchema
  )

  const combinedSchema = filtersSchema
    .extend(createSortSchema(schemas.SortFieldsEnumSchema).shape)
    .extend(PaginationCursorParametersSchema.shape)

  // Apply qs-based normalization to handle bracket notation from Express/Fastify
  const preprocessed = z.preprocess(normalizeQueryParams, combinedSchema)

  // Add fieldsMetadata to the parsed result if provided
  if (schemas.fieldsMetadata) {
    return preprocessed.transform(val => ({
      ...val,
      fieldsMetadata: schemas.fieldsMetadata
    }))
  }

  return preprocessed
}

export type CursorPaginationListParams = z.infer<
  ReturnType<typeof createCursorPaginationListParamsSchema<any, any>>
> & {
  fieldsMetadata?: FieldsMetadata
}

export type { BuildListParamsQueryConfig, FieldMapping } from './results'
// Re-export utility functions for building and working with ListParams
export { buildListParamsQuery, createListParamsFieldMapping } from './results'
