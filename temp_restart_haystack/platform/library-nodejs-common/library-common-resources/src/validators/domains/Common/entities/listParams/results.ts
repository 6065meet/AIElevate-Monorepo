import { z } from 'zod'
import { SortOrderEnumSchema } from '../sort'
import {
  extractDistinctableFields,
  FilterOperatorSchema,
  WILDCARD_FIELD
} from './filter'
import { PaginationOutputMetadataSchema } from './pagination'
import type { FieldsMetadata } from './types'

export type ListParamsResultsMetadata<
  TFilterFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny,
  TSortFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny
> = z.infer<
  ReturnType<
    typeof createListParamsResultsMetadataOutputSchema<
      TFilterFieldsEnum,
      TSortFieldsEnum
    >
  >
>

function createDistinctDataSchema<
  TDataItemSchema extends z.ZodTypeAny,
  TDistinctDataItemSchema extends z.ZodTypeAny | undefined
>(
  DataItemSchema: TDataItemSchema,
  DistinctDataItemSchema?: TDistinctDataItemSchema,
  fieldsMetadata?: FieldsMetadata
) {
  if (DistinctDataItemSchema) {
    return z.array(DistinctDataItemSchema).optional()
  }

  // Fallback for non-object schemas.
  if (!(DataItemSchema instanceof z.ZodObject)) {
    return z.array(z.record(z.string(), z.unknown())).optional()
  }

  if (fieldsMetadata) {
    const distinctableFields = extractDistinctableFields(fieldsMetadata)
    const dataItemShape = DataItemSchema.shape as Record<string, z.ZodTypeAny>

    if (distinctableFields.length > 0) {
      const distinctShape: Record<string, z.ZodTypeAny> = {}
      for (const field of distinctableFields) {
        if (dataItemShape[field]) {
          distinctShape[field] = dataItemShape[field]
        }
      }

      if (Object.keys(distinctShape).length > 0) {
        return z.array(z.object(distinctShape).strict().partial()).optional()
      }
    }
  }

  // Distinct responses only include selected fields, so item shape is partial.
  return z.array(DataItemSchema.partial()).optional()
}

/**
 * Schema for a parsed filter expression object (output format).
 * This is the format returned in metadata after parsing string filters.
 * Supports both single-field (backward compatible) and multi-field formats.
 */
export function createFilterExpressionObjectSchema<
  TFilterFieldsEnum extends z.ZodTypeAny
>(FilterFieldsEnumSchema: TFilterFieldsEnum) {
  // Single-field format (backward compatible)
  const SingleFieldSchema = z.object({
    field: FilterFieldsEnumSchema,
    operator: FilterOperatorSchema,
    value: z.string().optional()
  })

  // Multi-field format (new)
  const MultiFieldSchema = z.object({
    fields: z.array(FilterFieldsEnumSchema),
    operator: FilterOperatorSchema,
    value: z.string().optional()
  })

  // Accept either format
  return z.union([SingleFieldSchema, MultiFieldSchema])
}

/**
 * Schema for list params results metadata (output format).
 * Contains pagination info, sort, and filter parameters.
 * Use this for validating API responses that return metadata.
 */
export function createListParamsResultsMetadataOutputSchema<
  TFilterFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny,
  TSortFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny
>(schemas: {
  FilterFieldsEnumSchema?: TFilterFieldsEnum
  SortFieldsEnumSchema?: TSortFieldsEnum
}) {
  const FilterEnumSchema = schemas.FilterFieldsEnumSchema ?? z.string()
  const SortEnumSchema = schemas.SortFieldsEnumSchema ?? z.string()
  const FilterExpressionObjectSchema =
    createFilterExpressionObjectSchema(FilterEnumSchema)

  return z.object({
    pagination: PaginationOutputMetadataSchema.optional(),
    sort: z.array(z.tuple([SortEnumSchema, SortOrderEnumSchema])).optional(),
    filter: z.array(FilterExpressionObjectSchema).optional(),
    filterOr: z.array(FilterExpressionObjectSchema).optional(),
    // only included when debug=true
    debug: z
      .object({
        // number of items filtered out (when using 'filter' strategy)
        filteredOut: z.object({
          // number of items filtered out
          count: z.number(),
          items: z
            .object({
              // item that failed validation
              item: z.unknown(),
              // Zod issues
              errors: z.any()
            })
            .array()
            .optional()
        }),
        esQuery: z.any().optional() // Elasticsearch query object
      })
      .optional()
  })
}

/**
 * Schema for list params search results output with data and metadata.
 * This validates the response format with parsed filter objects.
 */
export function createListParamsSearchResultsOutputSchema<
  TDataItemSchema extends z.ZodTypeAny,
  TFilterFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny,
  TSortFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny,
  TDistinctDataItemSchema extends z.ZodTypeAny | undefined = undefined
>(schemas: {
  DataItemSchema: TDataItemSchema
  DistinctDataItemSchema?: TDistinctDataItemSchema
  FilterFieldsEnumSchema?: TFilterFieldsEnum
  SortFieldsEnumSchema?: TSortFieldsEnum
  fieldsMetadata?: FieldsMetadata
}) {
  return z.object({
    data: z.array(schemas.DataItemSchema),
    distinctData: createDistinctDataSchema(
      schemas.DataItemSchema,
      schemas.DistinctDataItemSchema,
      schemas.fieldsMetadata
    ),
    metadata: createListParamsResultsMetadataOutputSchema({
      FilterFieldsEnumSchema: schemas.FilterFieldsEnumSchema,
      SortFieldsEnumSchema: schemas.SortFieldsEnumSchema
    })
  })
}

/**
 * Creates a bidirectional mapping between columnId and field names from metadata.
 * This is used to translate between frontend column IDs and backend field names
 * for filtering and sorting operations in list params.
 *
 * @param metadata - An object where keys are field names and values contain columnId and optional metadata
 * @returns An object with columnIdToField and fieldToColumnId mappings
 *
 * @example
 * ```ts
 * const metadata = {
 *   'cms.hospital_name': { columnId: 'hospitalName', filterable: true, sortable: true },
 *   'cms.provider_number': { columnId: 'providerNumber', filterable: true }
 * };
 *
 * const mapping = createListParamsFieldMapping(metadata);
 * // mapping.columnIdToField['hospitalName'] === 'cms.hospital_name'
 * // mapping.fieldToColumnId['cms.hospital_name'] === 'hospitalName'
 * ```
 */
export function createListParamsFieldMapping<
  T extends Record<
    string,
    {
      columnId: string
      type?: string
      filterable?: boolean
      sortable?: boolean
    }
  >
>(metadata: T) {
  const columnIdToField: Record<string, string> = {}
  const fieldToColumnId: Record<string, string> = {}

  for (const [fieldName, config] of Object.entries(metadata)) {
    const columnId = config.columnId
    columnIdToField[columnId] = fieldName
    fieldToColumnId[fieldName] = columnId
  }

  return {
    /**
     * Maps from columnId (e.g., 'hospitalName') to field name (e.g., 'cms.hospital_name')
     */
    columnIdToField,
    /**
     * Maps from field name (e.g., 'cms.hospital_name') to columnId (e.g., 'hospitalName')
     */
    fieldToColumnId
  } as const
}

/**
 * Type for the field mapping object returned by createListParamsFieldMapping
 * Used to translate between frontend column IDs and backend field names
 */
export type FieldMapping = {
  columnIdToField: Record<string, string>
  fieldToColumnId: Record<string, string>
}

/**
 * Configuration for building ListParams query strings
 */
export interface BuildListParamsQueryConfig<
  TFilterKey extends string = string,
  TSortableField extends string = string
> {
  /**
   * Starting row index for pagination
   */
  startRow: number
  /**
   * Number of rows per page
   */
  pageSize: number
  /**
   * Global search text (will use wildcard field selector)
   */
  searchText?: string
  /**
   * Selected filters (filterKey -> array of values)
   */
  selectedFilters: Partial<Record<TFilterKey, string[]>>
  /**
   * Sort model (column and direction)
   */
  sortModel?: {
    colId: TSortableField
    sort: 'asc' | 'desc'
  }
  /**
   * Optional distinct mode fields (backend field names)
   */
  distinctFields?: string[]
  /**
   * Additional explicit filters using backend field names.
   * Useful for advanced filters that do not map cleanly to selectedFilters.
   */
  advancedFilters?: Array<{
    field: string
    operator:
      | 'eq'
      | 'neq'
      | 'gt'
      | 'gte'
      | 'lt'
      | 'lte'
      | 'contains'
      | 'includes'
      | 'exists'
      | 'notExists'
    /**
     * The filter value. For the 'includes' operator, prefer passing a string[]
     * so each element is URL-encoded individually (safe for values containing commas).
     * A plain string is accepted for backwards compatibility but will be split on
     * commas, so values that themselves contain commas cannot be expressed that way.
     */
    value: string | string[]
  }>
  /**
   * Field mapping to convert column IDs to backend field names
   * This is the result of calling createListParamsFieldMapping()
   */
  fieldMapping: FieldMapping
}

/**
 * Builds a ListParams-compatible URLSearchParams object from filter and sort configuration.
 * This function is optimized to avoid Object.* methods for better performance.
 *
 * Use this function to construct query strings for API endpoints that support ListParams format.
 *
 * @param config - Configuration containing filters, sort, pagination, and field mapping
 * @returns URLSearchParams object ready to be passed to API calls
 *
 * @example
 * ```ts
 * // Define your field mapping (typically pre-computed)
 * const ContractFieldMapping = createListParamsFieldMapping(ContractFieldsMetadata);
 *
 * // Build query parameters
 * const queryParams = buildListParamsQuery({
 *   startRow: 0,
 *   pageSize: 50,
 *   searchText: 'hospital',
 *   selectedFilters: { status: ['active'], payer: ['Medicare', 'Medicaid'] },
 *   sortModel: { colId: 'contractName', sort: 'asc' },
 *   fieldMapping: ContractFieldMapping
 * });
 *
 * // Use with fetch
 * const response = await fetch(`/api/contracts?${queryParams.toString()}`);
 * ```
 *
 * The resulting query string follows this format:
 * - Pagination: `type=offset&size=50&page=1`
 * - Global search: `filter[0]=_any:contains:searchText`
 * - Filters: `filter[1]=field:eq:value` or `filter[2]=field:includes:value1,value2`
 * - Sort: `sort[0]=field:asc`
 */
export function buildListParamsQuery<
  TFilterKey extends string = string,
  TSortableField extends string = string
>(
  config: BuildListParamsQueryConfig<TFilterKey, TSortableField>
): URLSearchParams {
  const queryParams = new URLSearchParams()

  // Add pagination parameters
  queryParams.append('type', 'offset')
  queryParams.append('size', config.pageSize.toString())
  queryParams.append(
    'page',
    (Math.floor(config.startRow / config.pageSize) + 1).toString()
  )

  let filterIndex = 0

  // Add global search using wildcard field selector (if present)
  if (config.searchText && config.searchText.trim() !== '') {
    const searchText = config.searchText.trim()
    queryParams.append(
      `filter[${filterIndex}]`,
      `${WILDCARD_FIELD}:contains:${searchText}`
    )
    filterIndex++
  }

  // Add filters from selectedFilters
  // Iterate using for...in for better performance than Object.entries
  for (const filterKey in config.selectedFilters) {
    const values = config.selectedFilters[filterKey as TFilterKey]
    if (!values || values.length === 0) {
      continue
    }

    // Map columnId to field name
    const fieldName = config.fieldMapping.columnIdToField[filterKey]
    if (!fieldName) {
      console.warn(`No field mapping found for filter key: ${filterKey}`)
      continue
    }

    // Check if the first value contains an operator (for numeric filters)
    // Format: "operator:value" (e.g., "gte:100.50")
    const firstValue = values[0]
    const operatorMatch = firstValue.match(
      /^(eq|neq|gt|gte|lt|lte|contains|includes|exists|notExists):(.+)$/
    )

    // Check if all values have operators (for range filters with multiple operator-based values)
    const allHaveOperators = values.every(v =>
      /^(eq|neq|gt|gte|lt|lte|contains|includes|exists|notExists):/.test(v)
    )

    // Check if this is a single numeric value (format: "12345")
    const singleNumericMatch = firstValue.match(/^(\d+)$/)

    // Check if this is a range value (format: "min-max" or "min-")
    const rangeMatch = firstValue.match(/^(\d+)-(\d*)$/)

    if (singleNumericMatch && values.length === 1) {
      // Single numeric value - use eq operator
      queryParams.append(
        `filter[${filterIndex}]`,
        `${fieldName}:eq:${firstValue}`
      )
      filterIndex++
    } else if (rangeMatch && values.length === 1) {
      // Range filter - convert to gte/lte or gt operators
      const [, min, max] = rangeMatch

      if (max) {
        // Closed range (e.g., "10-20") - use gte for min and lte for max
        queryParams.append(`filter[${filterIndex}]`, `${fieldName}:gte:${min}`)
        filterIndex++
        queryParams.append(`filter[${filterIndex}]`, `${fieldName}:lte:${max}`)
        filterIndex++
      } else {
        // Open-ended range (e.g., "100-") - use gt for min (greater than, not equal)
        queryParams.append(`filter[${filterIndex}]`, `${fieldName}:gt:${min}`)
        filterIndex++
      }
    } else if (operatorMatch && allHaveOperators) {
      // All values have explicit operators - add them as separate filters
      // This handles both single numeric filters and range filters (gte + lte)
      for (const value of values) {
        const match = value.match(
          /^(eq|neq|gt|gte|lt|lte|contains|includes|exists|notExists):(.+)$/
        )
        if (match) {
          const [, operator, filterValue] = match
          queryParams.append(
            `filter[${filterIndex}]`,
            `${fieldName}:${operator}:${filterValue}`
          )
          filterIndex++
        }
      }
    } else if (values.length === 1) {
      // Single value without operator, use 'eq' operator with filter (AND logic across different fields)
      queryParams.append(
        `filter[${filterIndex}]`,
        `${fieldName}:eq:${values[0]}`
      )
      filterIndex++
    } else {
      // Multiple values without operators, use 'includes' operator with filter (more efficient than multiple filterOr entries)
      // URL-encode each value to prevent commas within values from being treated as delimiters
      const encodedValues = values.map(v => encodeURIComponent(v))
      queryParams.append(
        `filter[${filterIndex}]`,
        `${fieldName}:includes:${encodedValues.join(',')}`
      )
      filterIndex++
    }
  }

  // Add sort from sort model
  if (config.sortModel) {
    const fieldName =
      config.fieldMapping.columnIdToField[config.sortModel.colId]
    if (fieldName) {
      queryParams.append('sort[0]', `${fieldName}:${config.sortModel.sort}`)
    } else {
      console.warn(
        `No field mapping found for sort column: ${config.sortModel.colId}`
      )
    }
  }

  // Add advanced filters (if provided)
  if (config.advancedFilters && config.advancedFilters.length > 0) {
    for (const advancedFilter of config.advancedFilters) {
      // The filter parser splits 'includes' values on commas and calls decodeURIComponent
      // on each item, so every element must be URL-encoded before joining.
      // Prefer passing value as string[] so each element is encoded individually;
      // a plain string is split on commas as a backwards-compatible fallback (values
      // containing literal commas cannot be expressed that way).
      let filterValue: string
      if (Array.isArray(advancedFilter.value)) {
        filterValue =
          advancedFilter.operator === 'includes'
            ? advancedFilter.value.map(v => encodeURIComponent(v)).join(',')
            : advancedFilter.value.join(',')
      } else if (advancedFilter.operator === 'includes') {
        filterValue = advancedFilter.value
          .split(',')
          .map(v => encodeURIComponent(v))
          .join(',')
      } else {
        filterValue = advancedFilter.value
      }
      queryParams.append(
        `filter[${filterIndex}]`,
        `${advancedFilter.field}:${advancedFilter.operator}:${filterValue}`
      )
      filterIndex++
    }
  }

  // Add distinct fields (if provided)
  if (config.distinctFields && config.distinctFields.length > 0) {
    queryParams.append('distinctFields', config.distinctFields.join(','))
  }

  return queryParams
}

export type ListParamsSearchResultsOutput<
  TDataItem = any,
  TFilterFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny,
  TSortFieldsEnum extends z.ZodTypeAny = z.ZodTypeAny
> = {
  data: TDataItem[]
  distinctData?: Partial<TDataItem>[]
  metadata: ListParamsResultsMetadata<TFilterFieldsEnum, TSortFieldsEnum>
}

/**
 * Extract distinct string values for a single field from a ListParamsSearchResultsOutput response.
 * Filters out null, undefined, and blank values.
 *
 * @example
 * const payerNames = extractDistinctValues(response, 'payer_name')
 */
export function extractDistinctValues(
  response: { distinctData?: Array<Record<string, unknown>> },
  field: string
): string[] {
  return (response.distinctData ?? [])
    .map(item => item[field])
    .filter(
      (value): value is string =>
        typeof value === 'string' && value.trim().length > 0
    )
}
