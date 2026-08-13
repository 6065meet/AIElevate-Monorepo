import { type ZodTypeAny, z } from 'zod'
import { createQueryStringFiltersSchema, normalizeQueryParams } from './filter'
import {
  PaginationCursorParametersSchema,
  PaginationOffsetParametersSchema
} from './pagination'
import { createSortSchema } from './sort'

/**
 * Create pagination parameters schema with offset pagination
 */
export function createOffsetPaginationListParamsSchema<
  TZodFilterEnum extends ZodTypeAny,
  TZodSortEnum extends ZodTypeAny
>(schemas: {
  FilterFieldsEnumSchema: TZodFilterEnum
  SortFieldsEnumSchema: TZodSortEnum
}) {
  const filtersSchema = createQueryStringFiltersSchema(
    schemas.FilterFieldsEnumSchema
  )

  const combinedSchema = filtersSchema
    .extend(createSortSchema(schemas.SortFieldsEnumSchema).shape)
    .extend(PaginationOffsetParametersSchema.shape)

  // Apply qs-based normalization to handle bracket notation from Express/Fastify
  return z.preprocess(normalizeQueryParams, combinedSchema)
}

export type OffsetPaginationListParams = z.infer<
  ReturnType<typeof createOffsetPaginationListParamsSchema<any, any>>
>

/**
 * Create pagination parameters schema with cursor pagination
 */
export function createCursorPaginationListParamsSchema<
  TZodFilterEnum extends ZodTypeAny,
  TZodSortEnum extends ZodTypeAny
>(schemas: {
  FilterFieldsEnumSchema: TZodFilterEnum
  SortFieldsEnumSchema: TZodSortEnum
}) {
  const filtersSchema = createQueryStringFiltersSchema(
    schemas.FilterFieldsEnumSchema
  )

  const combinedSchema = filtersSchema
    .extend(createSortSchema(schemas.SortFieldsEnumSchema).shape)
    .extend(PaginationCursorParametersSchema.shape)

  // Apply qs-based normalization to handle bracket notation from Express/Fastify
  return z.preprocess(normalizeQueryParams, combinedSchema)
}

export type CursorPaginationListParams = z.infer<
  ReturnType<typeof createCursorPaginationListParamsSchema<any, any>>
>
