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
        const fieldSchema = dataItemShape[field]
        // A distinct value is a single aggregation term (a scalar). For
        // array-typed fields (e.g. organization_names) it's an individual
        // element, and for nested/dotted fields not present on the flat data
        // shape (e.g. cms.hospital_name) it's a string term — so accept the
        // field's declared type when known, OR a string term.
        distinctShape[field] = fieldSchema
          ? z.union([fieldSchema, z.string()])
          : z.string()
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
    // `sort` echoes the server-applied sort. A distinct response reports the
    // distinct field(s) here, which are filterable but may not be user-sortable
    // (e.g. payer_name). Accept sortable OR filterable fields so distinct
    // responses validate without loosening this to an unchecked string.
    sort: z
      .array(
        z.tuple([
          z.union([SortEnumSchema, FilterEnumSchema]),
          SortOrderEnumSchema
        ])
      )
      .optional(),
    filter: z.array(FilterExpressionObjectSchema).optional(),
    filterOr: z.array(FilterExpressionObjectSchema).optional(),
    filterGroups: z
      .array(z.array(z.array(FilterExpressionObjectSchema)))
      .optional(),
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
      columnId?: string
      type?: string
      filterable?: boolean
      sortable?: boolean
    }
  >
>(metadata: T) {
  const columnIdToField: Record<string, string> = {}
  const fieldToColumnId: Record<string, string> = {}

  for (const [fieldName, config] of Object.entries(metadata)) {
    const columnId = config.columnId ?? deriveColumnIdFromFieldName(fieldName)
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

function deriveColumnIdFromFieldName(fieldName: string): string {
  const segments = fieldName.match(/[a-zA-Z0-9]+/g)

  if (!segments || segments.length === 0) {
    return fieldName
  }

  return segments
    .map((segment, index) => {
      const normalized = segment.toLowerCase()

      if (index === 0) {
        return normalized
      }

      return normalized.charAt(0).toUpperCase() + normalized.slice(1)
    })
    .join('')
}

/**
 * Type for the field mapping object returned by createListParamsFieldMapping
 * Used to translate between frontend column IDs and backend field names
 */
export type FieldMapping = {
  columnIdToField: Record<string, string>
  fieldToColumnId: Record<string, string>
}

type ListParamsFilterOperator = z.infer<typeof FilterOperatorSchema>

export type BuildListParamsFilterExpression = {
  field: string
  operator: ListParamsFilterOperator
  value?: string | string[]
}

type BuildListParamsAdvancedFilter = BuildListParamsFilterExpression & {
  value: string | string[]
}

/**
 * One alternative within a search/filter group: its expressions are AND-ed
 * together (e.g. a date range is `gte` AND `lt` on the same field).
 */
export type BuildListParamsFilterAlternative = BuildListParamsFilterExpression[]

type BuildListParamsFilterGroup = BuildListParamsFilterAlternative[]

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
  advancedFilters?: BuildListParamsAdvancedFilter[]
  /**
   * Nested grouped filters using backend field names.
   * Shape is filterGroups[group][alternative][filter], where groups are AND-ed,
   * alternatives are OR-ed, and filters inside each alternative are AND-ed.
   */
  filterGroups?: BuildListParamsFilterGroup[]
  /**
   * Field mapping to convert column IDs to backend field names
   * This is the result of calling createListParamsFieldMapping()
   */
  fieldMapping: FieldMapping
  /**
   * Optional extra search alternatives to OR with the global text search. Each
   * alternative is a list of AND-ed filter expressions (e.g. a date range).
   * Callers build these from the search term (typed/scoped search): the frontend
   * owns locale/format parsing and column-specific translation, so this stays a
   * generic, field-agnostic list. When present, the global search is emitted as
   * a single OR group instead of a bare wildcard contains.
   */
  searchExtraAlternatives?: BuildListParamsFilterAlternative[]
  /**
   * Organization scope for the request — the global organization picker selection.
   * Sent as repeated `organizationIds` query params. An empty/omitted value means
   * "all organizations": the server still constrains results to the organizations the
   * user can access (excluding orphan records), it just does not narrow to a subset.
   */
  organizationIds?: string[]
  /**
   * Optional single-organization narrowing, distinct from the global
   * `organizationIds` picker scope. Sent as an `orgId` query param. Used by detail
   * sub-resource lists (e.g. an encounter's claims) to pin the query to one
   * organization so a business id that spans organizations can't pull in another
   * org's rows. Applied on top of the picker scope.
   */
  orgId?: string
  /**
   * When true, appends `debug=true` so the backend includes `metadata.debug`
   * (e.g. `filteredOut` items + their validation errors, and the ES query) in
   * the response. Honored by the backend only in non-production environments.
   */
  debug?: boolean
}

/**
 * BuildListParamsQueryConfig without the `fieldMapping`, for rest-service
 * methods that bind their domain's field mapping internally — callers supply
 * everything else. Single shared alias so each rest service doesn't redeclare
 * the same Omit.
 */
export type ListParamsQueryConfigWithoutFieldMapping<
  TFilterKey extends string = string,
  TSortableField extends string = string
> = Omit<BuildListParamsQueryConfig<TFilterKey, TSortableField>, 'fieldMapping'>

interface ListParamsDateValue {
  toString(): string
}

export interface BuildListParamsDateRangeValuesConfig<
  TDateValue extends ListParamsDateValue = ListParamsDateValue
> {
  startDate?: TDateValue | null
  endDate?: TDateValue | null
  toExclusiveEndDate?: (endDate: TDateValue) => TDateValue
}

function formatListParamsFilterValue(
  operator: ListParamsFilterOperator,
  value: string | string[] | undefined
): string {
  if (value === undefined) {
    return ''
  }

  if (Array.isArray(value)) {
    return operator === 'includes'
      ? value.map(v => encodeURIComponent(v)).join(',')
      : value.join(',')
  }

  if (operator === 'includes') {
    return value
      .split(',')
      .map(v => encodeURIComponent(v))
      .join(',')
  }

  return value
}

function appendListParamsFilterExpression(params: {
  queryParams: URLSearchParams
  key: string
  field: string
  operator: ListParamsFilterOperator
  value?: string | string[]
}) {
  const { queryParams, key, field, operator, value } = params
  const filterValue = formatListParamsFilterValue(operator, value)
  const valueSuffix = filterValue ? `:${filterValue}` : ''

  queryParams.append(key, `${field}:${operator}${valueSuffix}`)
}

export function buildListParamsDateRangeValues<
  TDateValue extends ListParamsDateValue = ListParamsDateValue
>(
  config: BuildListParamsDateRangeValuesConfig<TDateValue>
): readonly [string, string] | undefined {
  const { startDate, endDate, toExclusiveEndDate } = config

  if (!startDate || !endDate) {
    return undefined
  }

  const exclusiveEndDate = toExclusiveEndDate
    ? toExclusiveEndDate(endDate)
    : endDate

  return [
    `gte:${startDate.toString()}`,
    `lt:${exclusiveEndDate.toString()}`
  ] as const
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
/**
 * Build the OR-alternatives for a global search term: always the wildcard
 * text-contains alternative, plus any caller-provided typed/scoped alternatives.
 */
function buildSearchFilterAlternatives(
  searchText: string,
  searchExtraAlternatives?: BuildListParamsFilterAlternative[]
): BuildListParamsFilterAlternative[] {
  const alternatives: BuildListParamsFilterAlternative[] = [
    [{ field: WILDCARD_FIELD, operator: 'contains', value: searchText }]
  ]

  if (searchExtraAlternatives?.length) {
    alternatives.push(...searchExtraAlternatives)
  }

  return alternatives
}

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

  // Opt-in debug flag: surfaces backend post-fetch filtering details in
  // `metadata.debug` (non-production only).
  if (config.debug) {
    queryParams.append('debug', 'true')
  }

  let filterIndex = 0

  // Add global search using wildcard field selector (if present). With a typed
  // match the search becomes a single OR group (text-contains OR exact-number OR
  // date-range); otherwise it stays a single wildcard contains filter.
  if (config.searchText && config.searchText.trim() !== '') {
    const searchText = config.searchText.trim()
    const searchAlternatives = buildSearchFilterAlternatives(
      searchText,
      config.searchExtraAlternatives
    )

    if (searchAlternatives.length === 1) {
      queryParams.append(
        `filter[${filterIndex}]`,
        `${WILDCARD_FIELD}:contains:${searchText}`
      )
      filterIndex++
    } else {
      // Emit one filter group: alternatives are OR-ed and the group is AND-ed
      // with the rest of the filters. Index it after any caller-provided
      // filterGroups so the bracket indices don't collide.
      const searchGroupIndex = config.filterGroups?.length ?? 0
      searchAlternatives.forEach((alternative, alternativeIndex) => {
        alternative.forEach((expression, expressionIndex) => {
          appendListParamsFilterExpression({
            queryParams,
            key: `filterGroups[${searchGroupIndex}][${alternativeIndex}][${expressionIndex}]`,
            field: expression.field,
            operator: expression.operator,
            value: expression.value
          })
        })
      })
    }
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
      appendListParamsFilterExpression({
        queryParams,
        key: `filter[${filterIndex}]`,
        field: advancedFilter.field,
        operator: advancedFilter.operator,
        value: advancedFilter.value
      })
      filterIndex++
    }
  }

  if (config.filterGroups && config.filterGroups.length > 0) {
    config.filterGroups.forEach((filterGroup, groupIndex) => {
      filterGroup.forEach((alternative, alternativeIndex) => {
        alternative.forEach((filter, filterIndexWithinAlternative) => {
          appendListParamsFilterExpression({
            queryParams,
            key: `filterGroups[${groupIndex}][${alternativeIndex}][${filterIndexWithinAlternative}]`,
            field: filter.field,
            operator: filter.operator,
            value: filter.value
          })
        })
      })
    })
  }

  // Add distinct fields (if provided)
  if (config.distinctFields && config.distinctFields.length > 0) {
    queryParams.append('distinctFields', config.distinctFields.join(','))
  }

  // Add organization scope (the global org picker selection) as a single comma-joined
  // param, matching distinctFields — keeps the URL compact and readable. Org ids never
  // contain commas, so the server can split safely.
  if (config.organizationIds && config.organizationIds.length > 0) {
    queryParams.append('organizationIds', config.organizationIds.join(','))
  }

  // Single-organization narrowing for detail sub-resource lists (see config.orgId).
  if (config.orgId) {
    queryParams.append('orgId', config.orgId)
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
 * Multi-valued (array) fields — e.g. a row's denial codes — contribute each of
 * their values. Filters out null, undefined, blank and non-string values.
 *
 * @example
 * const payerNames = extractDistinctValues(response, 'payer_name')
 */
export function extractDistinctValues(
  response: { distinctData?: Array<Record<string, unknown>> },
  field: string
): string[] {
  return (response.distinctData ?? [])
    .flatMap(item => {
      const value = item[field]
      return Array.isArray(value) ? value : [value]
    })
    .filter(
      (value): value is string =>
        typeof value === 'string' && value.trim().length > 0
    )
}
