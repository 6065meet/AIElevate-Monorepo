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
  TZodFilterEnum extends ZodTypeAny = z.ZodString,
  TZodSortEnum extends ZodTypeAny = z.ZodString,
  TZodDistinctEnum extends ZodTypeAny = never
>(schemas: {
  FilterFieldsEnumSchema?: TZodFilterEnum
  SortFieldsEnumSchema?: TZodSortEnum
  DistinctFieldsEnumSchema?: TZodDistinctEnum
  fieldsMetadata?: FieldsMetadata
}) {
  const FilterEnumSchema = schemas.FilterFieldsEnumSchema ?? z.string()
  const SortEnumSchema = schemas.SortFieldsEnumSchema ?? z.string()

  const filtersSchema = createQueryStringFiltersSchema(FilterEnumSchema)

  let combinedSchema = filtersSchema
    .extend(createSortSchema(SortEnumSchema).shape)
    .extend(PaginationOffsetParametersSchema.shape)

  if (schemas.DistinctFieldsEnumSchema) {
    combinedSchema = combinedSchema.extend({
      distinctFields: z
        .preprocess(val => {
          if (val === undefined || val === null || val === '') {
            return undefined
          }

          if (typeof val === 'string') {
            const fields = val
              .split(',')
              .map(item => item.trim())
              .filter(item => item.length > 0)

            return fields.length > 0 ? fields : undefined
          }

          if (Array.isArray(val)) {
            return val
          }

          return val
        }, z.array(schemas.DistinctFieldsEnumSchema).optional())
        .optional()
    })
  }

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
  distinctFields?: string[]
}

/**
 * Create pagination parameters schema with cursor pagination
 */
export function createCursorPaginationListParamsSchema<
  TZodFilterEnum extends ZodTypeAny = z.ZodString,
  TZodSortEnum extends ZodTypeAny = z.ZodString,
  TZodDistinctEnum extends ZodTypeAny = never
>(schemas: {
  FilterFieldsEnumSchema?: TZodFilterEnum
  SortFieldsEnumSchema?: TZodSortEnum
  DistinctFieldsEnumSchema?: TZodDistinctEnum
  fieldsMetadata?: FieldsMetadata
}) {
  const FilterEnumSchema = schemas.FilterFieldsEnumSchema ?? z.string()
  const SortEnumSchema = schemas.SortFieldsEnumSchema ?? z.string()

  const filtersSchema = createQueryStringFiltersSchema(FilterEnumSchema)

  let combinedSchema = filtersSchema
    .extend(createSortSchema(SortEnumSchema).shape)
    .extend(PaginationCursorParametersSchema.shape)

  if (schemas.DistinctFieldsEnumSchema) {
    combinedSchema = combinedSchema.extend({
      distinctFields: z
        .preprocess(val => {
          if (val === undefined || val === null || val === '') {
            return undefined
          }

          if (typeof val === 'string') {
            const fields = val
              .split(',')
              .map(item => item.trim())
              .filter(item => item.length > 0)

            return fields.length > 0 ? fields : undefined
          }

          if (Array.isArray(val)) {
            return val
          }

          return val
        }, z.array(schemas.DistinctFieldsEnumSchema).optional())
        .optional()
    })
  }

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
  distinctFields?: string[]
}

export type { BuildListParamsQueryConfig, FieldMapping } from './results'
// Re-export utility functions for building and working with ListParams
export {
  buildListParamsQuery,
  createListParamsFieldMapping,
  extractDistinctValues
} from './results'
