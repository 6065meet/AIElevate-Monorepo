import { type ZodTypeAny, z } from 'zod'
import {
  createQueryStringFiltersSchema,
  normalizeQueryParams,
  QUERY_STRING_ARRAY_LIMIT,
  WILDCARD_FIELD
} from './filter'
import {
  PaginationCursorParametersSchema,
  PaginationOffsetParametersSchema
} from './pagination'
import { createSortSchema } from './sort'
import type { FieldsMetadata } from './types'

// Re-export constants
export { QUERY_STRING_ARRAY_LIMIT, WILDCARD_FIELD }

/**
 * Optional organization scope carried on every list request (the global org picker
 * selection). Serialized as repeated `organizationIds` query params; a single value
 * normalizes to a one-element array. Absent/empty means "all organizations" — the
 * server expands this to the user's accessible organizations to exclude orphans.
 */
export const OrganizationIdsParamSchema = z.preprocess(value => {
  if (value === undefined || value === null || value === '') {
    return undefined
  }

  // Primary transport is a single comma-joined param (matches distinctFields), but we
  // also tolerate a repeated-key array for robustness against either serialization.
  if (typeof value === 'string') {
    const ids = value
      .split(',')
      .map(id => id.trim())
      .filter(id => id.length > 0)

    return ids.length > 0 ? ids : undefined
  }

  return value
}, z.array(z.string()).optional())

/**
 * Reusable query schema for detail / sub-resource endpoints that aren't list
 * endpoints but still need the global organization-picker scope. Carries the
 * same optional `organizationIds` param as list requests so detail reads can be
 * constrained to the user's selected organizations (absent/empty === all
 * accessible organizations, matching the list endpoints).
 */
export const OrganizationScopeQuerySchema = z.object({
  organizationIds: OrganizationIdsParamSchema
})

/**
 * Query schema for by-id detail endpoints whose business id can match documents
 * across multiple organizations (encounters, services). Adds an optional
 * `orgId` that narrows the lookup to a single organization — distinct from the
 * global `organizationIds` picker scope, and used to drill into a specific
 * record from the disambiguation screen (bookmarkable).
 */
export const OrganizationScopedByIdQuerySchema =
  OrganizationScopeQuerySchema.extend({
    orgId: z.string().trim().min(1).optional()
  })

/**
 * Query schema for service by-id detail endpoints. `claimId` carries the parent
 * claim document id so service details can fall back to the embedded claim
 * service when the denormalized service view is stale.
 */
export const ServiceScopedByIdQuerySchema = z.object({
  organizationIds: OrganizationIdsParamSchema.optional(),
  orgId: z.string().trim().min(1).optional(),
  claimId: z.string().trim().min(1).optional()
})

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
    .extend({ organizationIds: OrganizationIdsParamSchema })
    // Optional single-organization narrowing, distinct from the global
    // `organizationIds` picker scope: when a list is a detail sub-resource (e.g.
    // an encounter's claims, where the encounter id is a business id that can span
    // organizations), `orgId` pins the query to one organization so colliding ids
    // in other orgs can't leak in.
    .extend({ orgId: z.string().trim().min(1).optional() })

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
    .extend({ organizationIds: OrganizationIdsParamSchema })
    // Optional single-organization narrowing; see the offset variant above.
    .extend({ orgId: z.string().trim().min(1).optional() })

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

export { extractTypedSearchFields } from './filter'
export type {
  BuildListParamsDateRangeValuesConfig,
  BuildListParamsFilterAlternative,
  BuildListParamsFilterExpression,
  BuildListParamsQueryConfig,
  FieldMapping,
  ListParamsQueryConfigWithoutFieldMapping
} from './results'
// Re-export utility functions for building and working with ListParams
export {
  buildListParamsDateRangeValues,
  buildListParamsQuery,
  createListParamsFieldMapping,
  extractDistinctValues
} from './results'
