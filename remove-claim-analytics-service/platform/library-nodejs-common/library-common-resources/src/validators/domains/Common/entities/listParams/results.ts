import { z } from 'zod'
import { SortOrderEnumSchema } from '../sort'
import { createFilterExpressionSchema, FilterOperatorSchema } from './filter'
import { PaginationOutputMetadataSchema } from './pagination'

/**
 * Schema for a parsed filter expression object (output format).
 * This is the format returned in metadata after parsing string filters.
 */
export function createFilterExpressionObjectSchema<
  TFilterFieldsEnum extends z.ZodTypeAny
>(FilterFieldsEnumSchema: TFilterFieldsEnum) {
  return z.object({
    field: FilterFieldsEnumSchema,
    operator: FilterOperatorSchema,
    value: z.string().optional()
  })
}

/**
 * Schema for list params results metadata (output format).
 * Contains pagination info, sort, and filter parameters.
 * Use this for validating API responses that return metadata.
 */
export function createListParamsResultsMetadataOutputSchema<
  TFilterFieldsEnum extends z.ZodTypeAny,
  TSortFieldsEnum extends z.ZodTypeAny
>(schemas: {
  FilterFieldsEnumSchema: TFilterFieldsEnum
  SortFieldsEnumSchema: TSortFieldsEnum
}) {
  const FilterExpressionObjectSchema = createFilterExpressionObjectSchema(
    schemas.FilterFieldsEnumSchema
  )

  return z.object({
    pagination: PaginationOutputMetadataSchema.optional(),
    sort: z
      .array(z.tuple([schemas.SortFieldsEnumSchema, SortOrderEnumSchema]))
      .optional(),
    filter: z.array(FilterExpressionObjectSchema).optional(),
    filterOr: z.array(FilterExpressionObjectSchema).optional(),
    esQuery: z.any().optional() // Elasticsearch query object (only included when debug=true)
  })
}

/**
 * Schema for list params results metadata (input format).
 * Contains pagination info, sort, and filter parameters.
 * Use this for validating incoming query string parameters.
 */
export function createListParamsResultsMetadataSchema<
  TFilterFieldsEnum extends z.ZodTypeAny,
  TSortFieldsEnum extends z.ZodTypeAny
>(schemas: {
  FilterFieldsEnumSchema: TFilterFieldsEnum
  SortFieldsEnumSchema: TSortFieldsEnum
}) {
  const FilterExpressionSchema = createFilterExpressionSchema(
    schemas.FilterFieldsEnumSchema
  )

  return z.object({
    pagination: PaginationOutputMetadataSchema.optional(),
    sort: z
      .array(z.tuple([schemas.SortFieldsEnumSchema, SortOrderEnumSchema]))
      .optional(),
    filter: z.array(FilterExpressionSchema).optional(),
    filterOr: z.array(FilterExpressionSchema).optional(),
    esQuery: z.any().optional() // Elasticsearch query object (only included when debug=true)
  })
}

export type ListParamsResultsMetadata<
  TFilterFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny,
  TSortFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny
> = z.infer<
  ReturnType<
    typeof createListParamsResultsMetadataSchema<
      TFilterFieldsEnum,
      TSortFieldsEnum
    >
  >
>

/**
 * Schema for list params search results output with data and metadata.
 * This validates the response format with parsed filter objects.
 */
export function createListParamsSearchResultsOutputSchema<
  TDataItemSchema extends z.ZodTypeAny,
  TFilterFieldsEnum extends z.ZodTypeAny,
  TSortFieldsEnum extends z.ZodTypeAny
>(schemas: {
  DataItemSchema: TDataItemSchema
  FilterFieldsEnumSchema: TFilterFieldsEnum
  SortFieldsEnumSchema: TSortFieldsEnum
}) {
  return z.object({
    data: z.array(schemas.DataItemSchema),
    metadata: createListParamsResultsMetadataOutputSchema({
      FilterFieldsEnumSchema: schemas.FilterFieldsEnumSchema,
      SortFieldsEnumSchema: schemas.SortFieldsEnumSchema
    })
  })
}

export type ListParamsSearchResultsOutput<
  TDataItem = any,
  TFilterFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny,
  TSortFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny
> = {
  data: TDataItem[]
  metadata: ListParamsResultsMetadata<TFilterFieldsEnum, TSortFieldsEnum>
}
