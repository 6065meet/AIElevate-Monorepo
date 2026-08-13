import express from 'express'
import { randomUUID } from 'node:crypto'
import path from 'path'
import { fileURLToPath } from 'url'
import { dirname } from 'path'
import fs from 'fs'
import {
  generateLargeDataset,
  isPlainObject,
  loadFakeDB,
  loadScenario,
  loadScenariosIndex,
  mergeScenarioOverrides
} from './scenarioResolver.mjs'
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// END FAKE DATA

// START FAKE REST SERVICE

//SOME CONFIGURATION
const port = Number.parseInt(process.env.FAKE_API_PORT || '', 10) || 3030
const FAKE_DB_PATH = 'db.json'
const SCENARIOS_PATH = 'scenarios'
const CONFIG_PATH = 'config.json'
const DELAY_SIZES = [
  // weighted random delay sizes, so that most of the time we should fall in to the 'normal' range, sometimes short, sometimes long
  { name: 'short', weight: 2, min: 50, max: 250 },
  { name: 'normal', weight: 5, min: 250, max: 750 },
  { name: 'long', weight: 1, min: 750, max: 3000 }
]
const NORMAL_WAIT_MIN_MS = 250
const NORMAL_WAIT_MAX_MS = 750

// Parse command line arguments
const args = process.argv.slice(2)
const scenarioArg = args.find(arg => arg.startsWith('--scenario='))?.split('=')[1]

// END CONFIGURATION

/**
 * Loads configuration file
 * @private
 */
function loadConfig() {
  const configPath = path.join(__dirname, CONFIG_PATH)
  if (fs.existsSync(configPath)) {
    try {
      return JSON.parse(fs.readFileSync(configPath))
    } catch (error) {
      console.warn('Error loading config.json, using defaults:', error.message)
    }
  }
  return { defaultScenario: null }
}

/**
 * Gets the default scenario from various sources in priority order
 * @private
 */
function getDefaultScenario() {
  // Priority order:
  // 1. Command line argument: --scenario=empty-database
  // 2. Environment variable: SCENARIO=empty-database
  // 3. Config file: config.json
  // 4. Scenarios index default
  // 5. null (use original db.json)

  if (scenarioArg) {
    console.log(`Using scenario from command line: ${scenarioArg}`)
    return scenarioArg
  }

  if (process.env.SCENARIO) {
    console.log(`Using scenario from environment: ${process.env.SCENARIO}`)
    return process.env.SCENARIO
  }

  const config = loadConfig()
  if (config.defaultScenario) {
    console.log(`Using scenario from config: ${config.defaultScenario}`)
    return config.defaultScenario
  }

  const scenariosIndex = loadScenariosIndex()
  if (scenariosIndex.default) {
    console.log(`Using scenario from index: ${scenariosIndex.default}`)
    return scenariosIndex.default
  }

  console.log('No default scenario configured, using original db.json')
  return null
}


function loadScenarioMetadataByFile(fileName) {
  if (typeof fileName !== 'string' || !fileName) {
    return {
      detailedDescription: null,
      manualTest: null
    }
  }

  const scenarioPath = path.join(__dirname, SCENARIOS_PATH, fileName)
  if (!fs.existsSync(scenarioPath)) {
    return {
      detailedDescription: null,
      manualTest: null
    }
  }

  try {
    const scenarioData = JSON.parse(fs.readFileSync(scenarioPath))

    return {
      detailedDescription:
        typeof scenarioData.description === 'string'
          ? scenarioData.description
          : null,
      manualTest: isPlainObject(scenarioData.manualTest)
        ? scenarioData.manualTest
        : null
    }
  } catch (error) {
    console.warn(
      `Unable to read metadata for scenario file '${fileName}': ${error.message}`
    )
    return {
      detailedDescription: null,
      manualTest: null
    }
  }
}

/**
 * Loads the database - now always loads from db.json
 * @private
 * @param {Object} req - Express request object
 */
function loadDatabase(req) {
  // Always load from db.json since scenarios are copied there when switched
  return loadFakeDB()
}

/**
 * Copies scenario data to the main database file
 * @private
 * @param {string} scenarioId - The scenario ID to copy
 * @returns {boolean} True if successful, false otherwise
 */
function copyScenarioToDatabase(scenarioId) {
  try {
    const scenarioData = loadScenario(scenarioId)
    const dbPath = path.join(__dirname, FAKE_DB_PATH)

    // Write the scenario data to db.json
    fs.writeFileSync(dbPath, JSON.stringify(scenarioData, null, 2))
    console.log(`✅ Copied scenario '${scenarioId}' to db.json`)
    return true
  } catch (error) {
    console.error("❌ Failed to copy scenario '%s' to db.json: %s", scenarioId, error.message)
    return false
  }
}

/**
 * Determines if database changes should be persisted and returns the appropriate save path
 * @private
 * @param {Object} req - Express request object
 * @returns {Object} Object with {shouldSave: boolean, savePath: string|null, reason: string}
 */
function getDatabaseSaveInfo(req) {
  // Always save to db.json - scenarios are now copied there when switched
  return {
    shouldSave: true,
    savePath: path.join(__dirname, FAKE_DB_PATH),
    reason: 'Saving to main database file (db.json)'
  }
}

/**
 * Safely saves database changes if appropriate
 * @private
 * @param {Object} req - Express request object
 * @param {Object} dbData - Database data to save
 * @returns {Object} Object with {saved: boolean, reason: string}
 */
function saveDatabase(req, dbData) {
  const saveInfo = getDatabaseSaveInfo(req)

  if (!saveInfo.shouldSave) {
    console.log(`Database save skipped: ${saveInfo.reason}`)
    return {
      saved: false,
      reason: saveInfo.reason
    }
  }

  try {
    fs.writeFileSync(saveInfo.savePath, JSON.stringify(dbData, null, 2))
    console.log(`Database saved to: ${saveInfo.savePath}`)
    return {
      saved: true,
      reason: 'Database successfully saved'
    }
  } catch (error) {
    console.error(`Failed to save database: ${error.message}`)
    return {
      saved: false,
      reason: `Save failed: ${error.message}`
    }
  }
}

/**
 * Consumes a configured API fault for a specific endpoint key.
 * Faults are defined in scenario/db under: api_faults.{faultKey}
 *
 * Supported config shape:
 * {
 *   enabled?: boolean,
 *   failuresRemaining: number,
 *   statusCode?: number,
 *   message?: string,
 *   responseBody?: object
 * }
 *
 * @private
 * @param {Object} req - Express request object
 * @param {Object} db - Current fake database
 * @param {string} faultKey - Endpoint fault key, e.g. 'organizations_all'
 * @returns {{statusCode: number, responseBody: Object}|null}
 */
function getScenarioApiFaultResponse(req, db, faultKey) {
  if (!isPlainObject(db) || !isPlainObject(db.api_faults)) {
    return null
  }

  const faultConfig = db.api_faults[faultKey]
  if (!isPlainObject(faultConfig) || faultConfig.enabled === false) {
    return null
  }

  const failuresRemaining = Number.parseInt(
    String(faultConfig.failuresRemaining ?? 0),
    10
  )
  if (!Number.isFinite(failuresRemaining) || failuresRemaining <= 0) {
    return null
  }

  const nextFailuresRemaining = failuresRemaining - 1
  db.api_faults = {
    ...db.api_faults,
    [faultKey]: {
      ...faultConfig,
      failuresRemaining: nextFailuresRemaining
    }
  }
  saveDatabase(req, db)

  const parsedStatusCode = Number.parseInt(String(faultConfig.statusCode), 10)
  const statusCode =
    Number.isFinite(parsedStatusCode) && parsedStatusCode >= 400
      ? parsedStatusCode
      : 503

  if (isPlainObject(faultConfig.responseBody)) {
    return {
      statusCode,
      responseBody: faultConfig.responseBody
    }
  }

  const message =
    typeof faultConfig.message === 'string' && faultConfig.message.trim().length > 0
      ? faultConfig.message
      : `Simulated failure for '${faultKey}'`

  return {
    statusCode,
    responseBody: {
      success: false,
      message,
      faultKey,
      failuresRemaining: nextFailuresRemaining
    }
  }
}

/**
 * Creates a deep copy of the provided object.
 *
 * @private
 * @param {Object} obj - The object to be cloned.
 * @returns {Object} A new object that is a deep copy of the input.
 */
const cloneObject = obj => {
  return JSON.parse(JSON.stringify(obj))
}

/**
 * Parses a single ListParams filter string.
 *
 * @private
 * @param {string} filterStr - Filter string in field:operator:value format
 * @returns {Object|null} Parsed filter object or null when invalid
 */
function parseFilterString(filterStr) {
  if (typeof filterStr !== 'string' || !filterStr) {
    return null
  }

  const parts = filterStr.split(':')

  if (parts.length < 2) {
    return null
  }

  const fieldsPart = parts[0]
  const operator = parts[1]
  const value = parts.slice(2).join(':')
  const fields =
    fieldsPart === '_any'
      ? ['_any']
      : fieldsPart
          .split(',')
          .map(f => f.trim())
          .filter(f => f.length > 0)

  let values = []

  if (operator === 'includes' && value) {
    values = value
      .split(',')
      .map(v => decodeURIComponent(v.trim()))
      .filter(v => v.length > 0)
  } else if (value) {
    values = [value]
  }

  return { fields, operator, values }
}

/**
 * Expands the `_any` wildcard in echoed response metadata to the concrete field names, the way
 * the real service does before it returns ListParams metadata.
 *
 * The client validates the echoed `filter`/`filterOr` entries against the endpoint's field enum,
 * and `_any` is a request-side shorthand that is not in it — echoing the wildcard verbatim makes
 * every wildcard search (i.e. every grid search box) fail response validation with "The data
 * received from the server doesn't match the expected format".
 *
 * The fake data has no field metadata to consult, so the field list is taken from the rows
 * themselves: their scalar/array keys are the flattened list fields, which is exactly the enum
 * the client derives from the same schema. Object-valued keys are the nested source document and
 * are not filterable fields. This is metadata only — matching still uses the wildcard.
 *
 * @private
 * @param {Array} filters - Parsed filter objects {fields, operator, values}
 * @param {Array} data - Rows the endpoint is returning from
 * @returns {Array} Filters with any wildcard field replaced by the concrete field names
 */
function expandWildcardFiltersForMetadata(filters, data) {
  if (!Array.isArray(filters) || filters.length === 0) {
    return filters
  }

  const hasWildcard = filters.some(filter => filter.fields?.includes('_any'))
  if (!hasWildcard) {
    return filters
  }

  const fieldNames = new Set()
  for (const row of Array.isArray(data) ? data : []) {
    if (!isPlainObject(row)) {
      continue
    }
    for (const [key, value] of Object.entries(row)) {
      if (!isPlainObject(value)) {
        fieldNames.add(key)
      }
    }
  }

  const expandedFields = Array.from(fieldNames)

  // No fields to expand to — drop the filter rather than echo an invalid wildcard.
  return filters
    .map(filter =>
      filter.fields?.includes('_any')
        ? { ...filter, fields: expandedFields }
        : filter
    )
    .filter(filter => filter.fields.length > 0)
}

/**
 * Parses filter parameters from query string
 * Expected format: filter[0]=field:operator:value1,value2
 * Supports ListParams schema operators: eq, neq, gt, gte, lt, lte, contains, includes, exists, notExists
 * Supports wildcard field: _any
 * Supports multi-field: field1,field2,field3:operator:value
 *
 * @private
 * @param {Object} query - Express request query object
 * @param {string} queryKey - Query key prefix to parse
 * @returns {Array} Array of filter objects {fields, operator, values}
 */
function parseFilters(query, queryKey = 'filter') {
  const filters = []
  let index = 0

  while (query[`${queryKey}[${index}]`]) {
    const parsedFilter = parseFilterString(query[`${queryKey}[${index}]`])

    if (parsedFilter) {
      filters.push(parsedFilter)
    }

    index++
  }

  return filters
}

/**
 * Parses grouped ListParams filter parameters from query string.
 * Expected format: filterGroups[groupIndex][alternativeIndex][filterIndex]=field:operator:value
 *
 * @private
 * @param {Object} query - Express request query object
 * @returns {Array} Array of grouped filters
 */
function parseFilterGroups(query) {
  const groupsByIndex = new Map()

  for (const [key, value] of Object.entries(query)) {
    const match = /^filterGroups\[(\d+)]\[(\d+)]\[(\d+)]$/.exec(key)

    if (!match) {
      continue
    }

    const groupIndex = Number(match[1])
    const alternativeIndex = Number(match[2])
    const filterIndex = Number(match[3])
    const parsedFilter = parseFilterString(value)

    if (!parsedFilter) {
      continue
    }

    if (!groupsByIndex.has(groupIndex)) {
      groupsByIndex.set(groupIndex, new Map())
    }

    const alternativesByIndex = groupsByIndex.get(groupIndex)

    if (!alternativesByIndex.has(alternativeIndex)) {
      alternativesByIndex.set(alternativeIndex, new Map())
    }

    alternativesByIndex.get(alternativeIndex).set(filterIndex, parsedFilter)
  }

  return Array.from(groupsByIndex.entries())
    .sort((left, right) => left[0] - right[0])
    .map(([, alternativesByIndex]) =>
      Array.from(alternativesByIndex.entries())
        .sort((left, right) => left[0] - right[0])
        .map(([, filtersByIndex]) =>
          Array.from(filtersByIndex.entries())
            .sort((left, right) => left[0] - right[0])
            .map(([, filter]) => filter)
        )
        .filter(alternative => alternative.length > 0)
    )
    .filter(group => group.length > 0)
}

/**
 * Parses sort parameters from query string
 * Expected format: sort[0]=field:direction
 *
 * @private
 * @param {Object} query - Express request query object
 * @returns {Array} Array of sort objects {field, direction}
 */
function parseSorts(query) {
  const sorts = []
  let index = 0

  while (query[`sort[${index}]`]) {
    const sortStr = query[`sort[${index}]`]
    const parts = sortStr.split(':')

    if (parts.length >= 2) {
      const field = parts[0]
      const direction = parts[1].toLowerCase() // 'asc' or 'desc'

      sorts.push({ field, direction })
    }

    index++
  }

  return sorts
}

function getFailingClaimsV2SortFields() {
  const rawValue = process.env.FAKE_FAIL_CLAIMS_V2_SORT_FIELDS

  if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
    return new Set()
  }

  return new Set(
    rawValue
      .split(',')
      .map(value => normalizeClaimsV2SortField(value.trim()))
      .filter(Boolean)
  )
}

function normalizeClaimsV2SortField(value) {
  return value.toLowerCase().replace(/[_-]/g, '')
}

function shouldFailClaimsV2Sort(query) {
  const failingFields = getFailingClaimsV2SortFields()

  if (failingFields.size === 0) {
    return null
  }

  const sorts = parseSorts(query)
  const failingSort = sorts.find(sort =>
    failingFields.has(normalizeClaimsV2SortField(sort.field))
  )

  return failingSort ?? null
}

const FIELD_ALIASES = {
  payerName: ['payer.name'],
  payerId: ['payer.id'],
  encounterId: ['encounterId', 'encounter.id', 'id'],
  claimId: ['id'],
  dateOfService: ['date_of_service', 'checkin'],
  daysUntilDue: ['days_until_due'],
  potentialAmount: ['potential_amount', 'service_totals.potential_amount'],
  appealStatus: ['appeal_status'],
  // The lists filter/sort on the ES *runtime* field names, not the payload
  // fields — map them back to the row's values so those filters actually match.
  appeal_status_computed: ['appealStatus', 'appeal_status'],
  claim_status_computed: ['status', 'claim_status', 'appealStatus', 'appeal_status'],
  appeal_deadline_computed: ['appealDeadline', 'appeal_deadline'],
  days_until_due_date: ['appealDeadline', 'appeal_deadline'],
  deniedServicesCount: ['denied_services_count'],
  servicesCount: ['services_count', 'service_count'],
  lastUpdated: ['updated_at'],
  patientName: ['patient.name'],
  // Stored "Last, First Middle" field the real index materializes; the lists send
  // this raw field name for the patient-name sort/filter/distinct queries.
  patient_name_full: ['patient.name', 'patientName'],
  patientId: ['patient.id'],
  status: ['claim_status']
}

function getNestedPathValue(item, fieldPath) {
  const segments = String(fieldPath || '').split('.')
  let cursor = item

  for (const segment of segments) {
    if (cursor === null || cursor === undefined || typeof cursor !== 'object') {
      return undefined
    }

    cursor = cursor[segment]
  }

  return cursor
}

function resolveFieldValue(item, field) {
  if (!item || typeof item !== 'object' || !field) {
    return undefined
  }

  // 'denialCodes', 'denial_code_items.code' (encounter field mapping), and
  // 'denial_codes_computed' (service field mapping) all resolve to the same
  // source data: denialCodeItems[].code when present, otherwise the flat
  // denialCodes array. This mirrors the real API where denial codes are a
  // query-time computed field rather than a payload field.
  const isDenialCodesField =
    field === 'denialCodes' ||
    field === 'denial_code_items.code' ||
    field === 'denial_codes_computed'

  if (isDenialCodesField && Array.isArray(item.denialCodeItems)) {
    return item.denialCodeItems
      .map(entry => entry?.code)
      .filter(code => typeof code === 'string' && code.length > 0)
  }

  if (isDenialCodesField && Array.isArray(item.denialCodes)) {
    return item.denialCodes.filter(
      code => typeof code === 'string' && code.length > 0
    )
  }

  // A claim is identified by its routing `id` AND its display `claimId`
  // (`<id>--displayid`). The service-detail flow looks the claim up by filtering
  // the claims list on `id` with the service's display claimId, so match either
  // form. Scoped to claim rows (no serviceBaseId) to avoid affecting services.
  if (
    field === 'id' &&
    !item.serviceBaseId &&
    item.claimId &&
    String(item.claimId) !== String(item.id)
  ) {
    return [item.id, item.claimId]
  }

  if (Object.prototype.hasOwnProperty.call(item, field)) {
    return item[field]
  }

  const nestedValue = getNestedPathValue(item, field)
  if (nestedValue !== undefined) {
    return nestedValue
  }

  const aliases = FIELD_ALIASES[field] || []
  for (const alias of aliases) {
    if (Object.prototype.hasOwnProperty.call(item, alias)) {
      return item[alias]
    }

    const aliasNestedValue = getNestedPathValue(item, alias)
    if (aliasNestedValue !== undefined) {
      return aliasNestedValue
    }
  }

  return undefined
}

/**
 * Applies a single filter to a data item
 * Supports ListParams operators: eq, neq, gt, gte, lt, lte, contains, includes, exists, notExists
 *
 * @private
 * @param {Object} item - Data item to test
 * @param {Object} filter - Filter object {fields, operator, values}
 * @returns {boolean} True if item matches filter
 */
function applyFilter(item, filter) {
  const { fields, operator, values } = filter

  // Handle wildcard field (_any) - check if ANY field matches
  if (fields.length === 1 && fields[0] === '_any') {
    // For wildcard, search all string/text fields
    const allFieldValues = Object.values(item).filter(v =>
      v !== null && v !== undefined && (typeof v === 'string' || typeof v === 'number')
    )

    // Check if any field value matches the filter
    return allFieldValues.some(fieldValue => {
      const tempFilter = { fields: ['temp'], operator, values }
      return applyFilterToField(fieldValue, tempFilter)
    })
  }

  // Handle multi-field filters (OR logic across fields)
  if (fields.length > 1) {
    return fields.some(field => {
      const fieldValue = resolveFieldValue(item, field)
      return applyFilterToField(fieldValue, { fields: [field], operator, values })
    })
  }

  // Single field filter
  const field = fields[0]
  const itemValue = resolveFieldValue(item, field)
  return applyFilterToField(itemValue, filter)
}

/**
 * Applies a filter to a specific field value
 *
 * @private
 * @param {*} itemValue - The field value to test
 * @param {Object} filter - Filter object {fields, operator, values}
 * @returns {boolean} True if value matches filter
 */
function applyFilterToField(itemValue, filter) {
  const { operator, values } = filter

  function toComparableValue(value) {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : null
    }

    const numericValue = Number(value)
    if (Number.isFinite(numericValue)) {
      return numericValue
    }

    if (typeof value === 'string') {
      const timestamp = Date.parse(value)
      if (!Number.isNaN(timestamp)) {
        return timestamp
      }
    }

    return null
  }

  // Handle exists/notExists operators
  if (operator === 'exists') {
    return itemValue !== null && itemValue !== undefined
  }

  if (operator === 'notExists') {
    return itemValue === null || itemValue === undefined
  }

  // Handle null/undefined values for other operators
  if (itemValue === null || itemValue === undefined) {
    return false
  }

  const normalizedItemValues = (Array.isArray(itemValue)
    ? itemValue
    : [itemValue]
  ).filter(value => value !== null && value !== undefined)

  const normalizedItemValueStrings = normalizedItemValues.map(value =>
    String(value).toLowerCase()
  )

  const normalizedFilterValues = values.map(value => String(value).toLowerCase())

  switch (operator) {
    case 'eq': // equals (exact match)
      return normalizedItemValueStrings.some(itemEntry =>
        normalizedFilterValues.some(filterEntry => itemEntry === filterEntry)
      )

    case 'neq': // not equals
      return normalizedItemValueStrings.every(
        itemEntry =>
          !normalizedFilterValues.some(filterEntry => itemEntry === filterEntry)
      )

    case 'includes': // value is in the provided list (for multi-value filters)
      return normalizedItemValueStrings.some(itemEntry =>
        normalizedFilterValues.some(filterEntry => itemEntry === filterEntry)
      )

    case 'contains': // field value contains the search string
      return normalizedItemValueStrings.some(itemEntry =>
        normalizedFilterValues.some(filterEntry => itemEntry.includes(filterEntry))
      )

    case 'gt': // Greater than (numeric)
      return (() => {
        const comparableItemValue = toComparableValue(itemValue)
        const comparableFilterValue = toComparableValue(values[0])

        if (
          comparableItemValue === null ||
          comparableFilterValue === null
        ) {
          return false
        }

        return comparableItemValue > comparableFilterValue
      })()

    case 'gte': // Greater than or equal (numeric)
      return (() => {
        const comparableItemValue = toComparableValue(itemValue)
        const comparableFilterValue = toComparableValue(values[0])

        if (
          comparableItemValue === null ||
          comparableFilterValue === null
        ) {
          return false
        }

        return comparableItemValue >= comparableFilterValue
      })()

    case 'lt': // Less than (numeric)
      return (() => {
        const comparableItemValue = toComparableValue(itemValue)
        const comparableFilterValue = toComparableValue(values[0])

        if (
          comparableItemValue === null ||
          comparableFilterValue === null
        ) {
          return false
        }

        return comparableItemValue < comparableFilterValue
      })()

    case 'lte': // Less than or equal (numeric)
      return (() => {
        const comparableItemValue = toComparableValue(itemValue)
        const comparableFilterValue = toComparableValue(values[0])

        if (
          comparableItemValue === null ||
          comparableFilterValue === null
        ) {
          return false
        }

        return comparableItemValue <= comparableFilterValue
      })()

    default:
      console.warn(`Unknown filter operator: ${operator}`)
      return true // Don't filter if operator is unknown
  }
}

/**
 * Applies filters and sorting to data array
 *
 * @private
 * @param {Array} data - Array of data items to filter and sort
 * @param {Object} query - Express request query object
 * @returns {Array} Filtered and sorted data array
 */
function applyFiltersAndSorting(data, query, parsedQueryFilters = {}) {
  let result = [...data]

  const filters = parsedQueryFilters.filters ?? parseFilters(query)
  const filterOr = parsedQueryFilters.filterOr ?? parseFilters(query, 'filterOr')
  const filterGroups = parsedQueryFilters.filterGroups ?? parseFilterGroups(query)

  if (filters.length > 0) {
    result = result.filter(item => filters.every(filter => applyFilter(item, filter)))
  }

  if (filterGroups.length > 0) {
    result = result.filter(item =>
      filterGroups.every(group =>
        group.some(alternative =>
          alternative.every(filter => applyFilter(item, filter))
        )
      )
    )
  }

  if (filterOr.length > 0) {
    result = result.filter(item => filterOr.some(filter => applyFilter(item, filter)))
  }

  // Apply sorting
  const sorts = parseSorts(query)
  if (sorts.length > 0) {
    result.sort((a, b) => {
      for (const sort of sorts) {
        const { field, direction } = sort
        const aValue = resolveFieldValue(a, field)
        const bValue = resolveFieldValue(b, field)

        // Handle null/undefined
        if (aValue === null || aValue === undefined) return direction === 'asc' ? -1 : 1
        if (bValue === null || bValue === undefined) return direction === 'asc' ? 1 : -1

        // Compare values
        let comparison = 0
        if (typeof aValue === 'string' && typeof bValue === 'string') {
          comparison = aValue.localeCompare(bValue, undefined, { sensitivity: 'base' })
        } else {
          comparison = aValue < bValue ? -1 : aValue > bValue ? 1 : 0
        }

        if (comparison !== 0) {
          return direction === 'asc' ? comparison : -comparison
        }
      }
      return 0
    })
  }

  return result
}

  function parsePositiveInt(value, fallback) {
    const parsed = Number.parseInt(value, 10)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
  }

  function parseDistinctFields(query) {
    const rawDistinctFields = query.distinctFields

    if (typeof rawDistinctFields === 'string') {
      return rawDistinctFields
        .split(',')
        .map(field => field.trim())
        .filter(Boolean)
    }

    if (Array.isArray(rawDistinctFields)) {
      return rawDistinctFields
        .flatMap(field => String(field).split(','))
        .map(field => field.trim())
        .filter(Boolean)
    }

    return []
  }

  function normalizeDistinctFieldValues(value) {
    if (Array.isArray(value)) {
      const normalizedValues = value.filter(
        entry => entry !== null && entry !== undefined
      )

      return normalizedValues.length > 0 ? normalizedValues : [null]
    }

    return [value ?? null]
  }

  function buildDistinctFieldCombinations(valuesByField) {
    return valuesByField.reduce(
      (combinations, values) => {
        const nextCombinations = []

        for (const combination of combinations) {
          for (const value of values) {
            nextCombinations.push([...combination, value])
          }
        }

        return nextCombinations
      },
      [[]]
    )
  }

  function buildDistinctDataRows(data, distinctFields, filters = []) {
    const distinctRowsByKey = new Map()
    // Track which fields hold array values in the source data (e.g.
    // organization_names) so the distinct rows emit schema-valid arrays instead
    // of bare strings, which would fail client-side response validation.
    const arrayValuedFields = new Set()

    // Build a map from field name to filters that target that specific field,
    // so we can narrow individual array values when a search term is present.
    const filtersByField = new Map()
    for (const filter of filters) {
      for (const field of filter.fields ?? []) {
        if (!filtersByField.has(field)) {
          filtersByField.set(field, [])
        }
        filtersByField.get(field).push(filter)
      }
    }

    for (const item of data) {
      const valuesByField = distinctFields.map(field => {
        const raw = resolveFieldValue(item, field)
        if (Array.isArray(raw)) {
          arrayValuedFields.add(field)
        }

        // If there is a filter targeting this exact field, narrow the array
        // to only the individual values that satisfy the filter. This prevents
        // codes like CO22 from appearing just because a claim that also has B13
        // matched a "contains:b13" search.
        const fieldFilters = filtersByField.get(field)
        if (fieldFilters && fieldFilters.length > 0 && Array.isArray(raw)) {
          const narrowed = raw.filter(value =>
            fieldFilters.every(f => applyFilterToField(value, f))
          )
          return normalizeDistinctFieldValues(narrowed)
        }

        return normalizeDistinctFieldValues(raw)
      })

      const distinctCombinations = buildDistinctFieldCombinations(valuesByField)

      for (const keyValues of distinctCombinations) {
        const hasAtLeastOneValue = keyValues.some(
          value => value !== null && value !== undefined
        )

        if (!hasAtLeastOneValue) {
          continue
        }

        const rowKey = JSON.stringify(keyValues)
        if (distinctRowsByKey.has(rowKey)) {
          continue
        }

        const row = {}
        distinctFields.forEach((field, index) => {
          const value = keyValues[index]
          if (value !== null && value !== undefined) {
            row[field] = arrayValuedFields.has(field) ? [value] : value
          }
        })

        distinctRowsByKey.set(rowKey, row)
      }
    }

    const distinctRows = Array.from(distinctRowsByKey.values())
    distinctRows.sort((a, b) => {
      for (const field of distinctFields) {
        const left = String(a[field] ?? '')
        const right = String(b[field] ?? '')
        const comparison = left.localeCompare(right, undefined, {
          sensitivity: 'base',
          numeric: true
        })

        if (comparison !== 0) {
          return comparison
        }
      }

      return 0
    })

    return distinctRows
  }

  function buildListParamsResponse(data, query) {
    const filters = parseFilters(query)
    const filterOr = parseFilters(query, 'filterOr')
    const filterGroups = parseFilterGroups(query)
    let filteredData = applyFiltersAndSorting(data, query, {
      filters,
      filterOr,
      filterGroups
    })

    // Organization scope (global org picker). When the request carries a selection,
    // restrict rows to those organizations. An absent selection means "all" (the real
    // middleware additionally excludes orphans by scoping to accessible orgs; the fake
    // data is already org-assigned, so no extra exclusion is needed here).
    // Sent as a single comma-joined param (matches distinctFields); tolerate a repeated
    // array too. Split, trim, and drop blanks so "all" (absent/empty) stays empty.
    const organizationIds = []
      .concat(query.organizationIds ?? [])
      .flatMap(value => String(value).split(','))
      .map(id => id.trim())
      .filter(id => id.length > 0)
    if (organizationIds.length > 0) {
      const selectedOrgIds = new Set(organizationIds)
      filteredData = filteredData.filter(row =>
        selectedOrgIds.has(row.organization_id)
      )
    }
    const distinctFields = parseDistinctFields(query)
    const page = parsePositiveInt(query.page, 1)

    // Echoed metadata only — `filters`/`filterOr` above keep the wildcard so matching still
    // searches every field.
    const echoedFilters = expandWildcardFiltersForMetadata(filters, data)
    const echoedFilterOr = expandWildcardFiltersForMetadata(filterOr, data)

    if (distinctFields.length > 0) {
      const distinctData = buildDistinctDataRows(filteredData, distinctFields, filters)
      const pageSize = parsePositiveInt(query.size, 100)
      const start = (page - 1) * pageSize
      const paginatedDistinctData = distinctData.slice(start, start + pageSize)
      const totalPages = Math.max(1, Math.ceil(distinctData.length / pageSize))

      return {
        data: [],
        distinctData: paginatedDistinctData,
        metadata: {
          pagination: {
            type: 'offset',
            page,
            size: paginatedDistinctData.length,
            total: distinctData.length,
            totalPages,
            hasMore: page < totalPages
          },
          sort: [],
          filter: echoedFilters,
          filterOr: echoedFilterOr,
          filterGroups
        }
      }
    }

    const defaultPageSize = filteredData.length > 0 ? filteredData.length : 100
    const pageSize = parsePositiveInt(query.size, defaultPageSize)
    const start = (page - 1) * pageSize
    const paginatedData = filteredData.slice(start, start + pageSize)
    const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize))

    return {
      data: paginatedData,
      metadata: {
        pagination: {
          type: 'offset',
          page,
          size: paginatedData.length,
          total: filteredData.length,
          totalPages,
          hasMore: page < totalPages
        },
        sort: [],
        filter: echoedFilters,
        filterOr: echoedFilterOr,
        filterGroups
      }
    }
  }

/**
 * Selects a random item from an array, with each item having a probability of being
 * selected based on the provided weights.
 *
 * @private
 * @param {Array} items - The array of items to choose from.
 * @param {Array} weights - An array of weights corresponding to each item, determining
 *                          the probability of selection. Higher values increase the chance
 *                          of the associated item being selected.
 * @returns {*} A randomly selected item from the items array, weighted by the weights array.
 */
const weightedRandom = (items, weights) => {
  let totalWeight = 0
  for (let i = 0; i < weights.length; i++) {
    totalWeight += weights[i]
  }

  const random = Math.random() * totalWeight
  let weightSum = 0

  for (let i = 0; i < items.length; i++) {
    weightSum += weights[i]
    if (random < weightSum) {
      return items[i]
    }
  }
}

/**
 * Generates a random wait time in milliseconds within the provided range.
 *
 * @private
 * @param {Number|null} min - The minimum wait time in milliseconds. Defaults to NORMAL_WAIT_MIN_MS if null.
 * @param {Number|null} max - The maximum wait time in milliseconds. Defaults to NORMAL_WAIT_MAX_MS if null.
 * @returns {Number} A random wait time in milliseconds between the specified min and max values.
 */
const randomWait = (min = null, max = null) => {
  if (!min) min = NORMAL_WAIT_MIN_MS
  if (!max) max = NORMAL_WAIT_MAX_MS
  return Math.floor(Math.random() * (max - min + 1) + min)
}

/**
 * Delays execution for a specified amount of time.
 *
 * @private
 * @param {Number|String|null} size - The delay size in milliseconds, or a String representing a predefined delay size ("short", "normal", "long").
 *                                     If null, a random delay size is chosen based on weights.
 * @returns {Promise} A promise that resolves after the specified delay.
 */
const waitABit = (size = null) => {
  //console.log('waitABit, size=', size);
  // FAKE_DELAY_MS overrides every delay with a fixed value (e.g. 0 for
  // deterministic performance runs where backend latency must not factor in).
  if (process.env.FAKE_DELAY_MS !== undefined) {
    const fixedMS = Number.parseInt(process.env.FAKE_DELAY_MS, 10) || 0
    return new Promise(resolve => setTimeout(resolve, fixedMS))
  }
  if (size === undefined || size === null) size = 'normal'
  if (!isNaN(Number.parseInt(size)))
    return new Promise(resolve => setTimeout(resolve, Number.parseInt(size))) //if size is a Number, then this is the MS delay
  let sizeOb = null
  if (!size) {
    //get a random size, but weighted based on weights set in DELAY_SIZES:
    size = weightedRandom(
      DELAY_SIZES.map(d => d.name),
      DELAY_SIZES.map(d => d.weight)
    )
  }
  sizeOb = DELAY_SIZES.find(d => d.name === size)
  if (!sizeOb) sizeOb = DELAY_SIZES.find(d => d.name === 'normal')
  const waitMS = randomWait(sizeOb.min, sizeOb.max)
  //console.log('size:', size, 'waitMS:', waitMS);
  return new Promise(resolve => setTimeout(resolve, waitMS))
}

/**
 * Generates a GUID (Globally Unique Identifier) in the format of 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.
 * Uses random values to replace the 'x' and 'y' placeholders, where 'x' can be any hexadecimal digit
 * and 'y' is one of 8, 9, A, or B.
 *
 * @private
 * @returns {String} A GUID String.
 */
function generateGuid() {
  return randomUUID()
}

function getOrganizationConnections(organization) {
  if (Array.isArray(organization?.connections) && organization.connections.length > 0) {
    return organization.connections
  }

  return organization?.connection ? [organization.connection] : []
}

/**
 * Connection types each vendor requires. Mirrors EHR_VENDOR_REQUIRED_CONNECTION_TYPES in
 * library-common-resources/validators/domains/EHRVendor/requirements.ts — keep both in sync.
 */
const VENDOR_REQUIRED_CONNECTION_TYPES = {
  nextgen: ['sql', 'smb'],
  athena: ['api'],
  paragon: ['api']
}

function organizationRequiredConnectionTypes(organization) {
  const vendorId = String(organization?.ehr_vendor_id || '').trim().toLowerCase()
  if (VENDOR_REQUIRED_CONNECTION_TYPES[vendorId]) {
    return VENDOR_REQUIRED_CONNECTION_TYPES[vendorId]
  }

  // Fall back to the display name for scenarios that only set ehr_vendor_name.
  const vendorName = String(organization?.ehr_vendor_name || '').toLowerCase()
  const matchedVendorId = Object.keys(VENDOR_REQUIRED_CONNECTION_TYPES).find(id =>
    vendorName.includes(id)
  )
  return matchedVendorId ? VENDOR_REQUIRED_CONNECTION_TYPES[matchedVendorId] : []
}

function organizationRequiresFileShare(organization) {
  return organizationRequiredConnectionTypes(organization).includes('smb')
}

function organizationRequiresApiConnection(organization) {
  return organizationRequiredConnectionTypes(organization).includes('api')
}

/**
 * Whether a connection entry in a multiconnection update carries the credentials the backend
 * needs to write it. Mirrors `hasRequiredConnectionCredentials` in service-ux-api-webapp's
 * routes-helper-functions — keep both in sync, otherwise fake mode silently accepts payloads
 * the real stack drops.
 *
 * SQL/SMB carry their credential at `config.password`. API connections never do — theirs live
 * under `config.auth`, and an update against an existing api connection may legitimately omit
 * the client secret because the backend merges the stored one back in.
 */
function connectionUpdateHasCredentials(update, existingConnection) {
  if (update?.type === 'api') {
    if (existingConnection) {
      return true
    }

    const auth = update.config?.auth
    if (!auth) {
      return false
    }

    return auth.type === 'oauth2_client_credentials'
      ? typeof auth.client_secret === 'string' && auth.client_secret.length > 0
      : true
  }

  return (
    typeof update?.config?.password === 'string' &&
    update.config.password.length > 0
  )
}

function resolveOrganizationHealth(organization) {
  const hasAdministrators =
    Array.isArray(organization?.administrators) &&
    organization.administrators.length > 0

  if (!hasAdministrators) {
    return {
      status: 'error',
      error_code: 'missing_administrators'
    }
  }

  const connections = getOrganizationConnections(organization)
  const types = new Set(
    connections
      .map(connection => connection?.type)
      .filter(Boolean)
  )

  // API-based vendors (e.g. Athena) are healthy when they have an api connection;
  // they do not use sql/smb connections.
  if (organizationRequiresApiConnection(organization)) {
    if (!types.has('api')) {
      return {
        status: 'error',
        error_code: 'orphaned_connection'
      }
    }
    return {
      status: 'healthy'
    }
  }

  const hasSql = types.has('sql')
  const hasSmb = types.has('smb')
  const requiresSmb = organizationRequiresFileShare(organization)

  if (!hasSql || (requiresSmb && !hasSmb)) {
    return {
      status: 'error',
      error_code: 'orphaned_connection'
    }
  }

  return {
    status: 'healthy'
  }
}

function normalizeOrganizationHealth(organization) {
  const health = resolveOrganizationHealth(organization)
  const normalizedOrganization = {
    ...organization,
    status: health.status
  }

  if (health.status === 'error') {
    normalizedOrganization.error_code = health.error_code
  } else {
    delete normalizedOrganization.error_code
  }

  return normalizedOrganization
}

function preserveScenarioOrganizationHealth(organization) {
  const normalizedOrganization = {
    ...organization,
    status:
      typeof organization?.status === 'string' ? organization.status : 'healthy'
  }

  if (
    normalizedOrganization.status === 'error' &&
    typeof organization?.error_code === 'string'
  ) {
    normalizedOrganization.error_code = organization.error_code
  } else {
    delete normalizedOrganization.error_code
  }

  return normalizedOrganization
}

function shouldPreserveScenarioOrganizationHealth(db) {
  return db?._preserveOrganizationHealth === true
}

function computeOrganizationStatusSummary(organizations = []) {
  const errorCount = organizations.filter(org => org.status === 'error').length
  return {
    hasErrors: errorCount > 0,
    errorCount,
    totalOrganizations: organizations.length
  }
}

function syncOrganizationHealthState(db) {
  const organizations = Array.isArray(db.organizations_all)
    ? db.organizations_all
    : []

  db.organizations_all = shouldPreserveScenarioOrganizationHealth(db)
    ? organizations.map(org => preserveScenarioOrganizationHealth(org))
    : organizations.map(org => normalizeOrganizationHealth(org))

  const statusSummary = computeOrganizationStatusSummary(db.organizations_all)
  const existingStatusCheck =
    db['organizations-status-check'] &&
    typeof db['organizations-status-check'] === 'object'
      ? db['organizations-status-check']
      : {}

  db['organizations-status-check'] = {
    ...existingStatusCheck,
    ...statusSummary
  }

  return statusSummary
}

/**
 * Builds a minimal valid single-page PDF buffer with a title string.
 * Computes correct xref byte offsets so the file is accepted by all PDF readers.
 */
function buildFakePdf(title = 'Fake Report') {
  // Escape PDF string special chars and cap length
  const safeTitle = title.replace(/[()\\]/g, c => `\\${c}`).slice(0, 80)
  const streamBody = `BT /F1 16 Tf 72 700 Td (${safeTitle}) Tj ET`

  const obj1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'
  const obj2 = '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n'
  const obj3 = '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n'
  const obj4 = '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  const obj5 = `5 0 obj\n<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream\nendobj\n`

  const header = '%PDF-1.4\n'
  const objects = [obj1, obj2, obj3, obj4, obj5]

  // Calculate byte offset of each object
  const offsets = []
  let pos = header.length
  for (const obj of objects) {
    offsets.push(pos)
    pos += obj.length
  }

  const xrefOffset = pos
  // Each xref entry must be exactly 20 bytes: 10-digit-offset SP 5-digit-gen SP status SP LF
  const freeEntry = '0000000000 65535 f \n'
  const nEntries = offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  const xref = `xref\n0 6\n${freeEntry}${nEntries}`
  const trailer = `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`

  return Buffer.from(header + objects.join('') + xref + trailer)
}

function toDosDateTime(date = new Date()) {
  const dosTime =
    (date.getHours() << 11) |
    (date.getMinutes() << 5) |
    Math.floor(date.getSeconds() / 2)
  const dosDate =
    ((date.getFullYear() - 1980) << 9) |
    ((date.getMonth() + 1) << 5) |
    date.getDate()

  return { dosDate, dosTime }
}

function sanitizeArchiveSegment(value, fallback = 'unknown') {
  if (typeof value !== 'string') {
    return fallback
  }

  const sanitized = value.trim().replace(/[^A-Za-z0-9._-]/g, '_')
  return sanitized.length > 0 ? sanitized : fallback
}

/**
 * Builds a minimal valid ZIP archive containing empty files.
 * Contents are intentionally empty for local fake-mode testing.
 */
function buildFakeZipArchive(fileNames = []) {
  const normalizedNames = Array.from(
    new Set(
      fileNames
        .filter(name => typeof name === 'string')
        .map(name => name.trim())
        .filter(Boolean)
    )
  )

  const effectiveNames =
    normalizedNames.length > 0 ? normalizedNames : ['placeholder.txt']

  const { dosDate, dosTime } = toDosDateTime()
  const localParts = []
  const centralParts = []
  let localOffset = 0

  for (const fileName of effectiveNames) {
    const fileNameBuffer = Buffer.from(fileName, 'utf8')

    const localHeader = Buffer.alloc(30)
    localHeader.writeUInt32LE(0x04034b50, 0)
    localHeader.writeUInt16LE(20, 4)
    localHeader.writeUInt16LE(0, 6)
    localHeader.writeUInt16LE(0, 8)
    localHeader.writeUInt16LE(dosTime, 10)
    localHeader.writeUInt16LE(dosDate, 12)
    localHeader.writeUInt32LE(0, 14)
    localHeader.writeUInt32LE(0, 18)
    localHeader.writeUInt32LE(0, 22)
    localHeader.writeUInt16LE(fileNameBuffer.length, 26)
    localHeader.writeUInt16LE(0, 28)

    const centralHeader = Buffer.alloc(46)
    centralHeader.writeUInt32LE(0x02014b50, 0)
    centralHeader.writeUInt16LE(20, 4)
    centralHeader.writeUInt16LE(20, 6)
    centralHeader.writeUInt16LE(0, 8)
    centralHeader.writeUInt16LE(0, 10)
    centralHeader.writeUInt16LE(dosTime, 12)
    centralHeader.writeUInt16LE(dosDate, 14)
    centralHeader.writeUInt32LE(0, 16)
    centralHeader.writeUInt32LE(0, 20)
    centralHeader.writeUInt32LE(0, 24)
    centralHeader.writeUInt16LE(fileNameBuffer.length, 28)
    centralHeader.writeUInt16LE(0, 30)
    centralHeader.writeUInt16LE(0, 32)
    centralHeader.writeUInt16LE(0, 34)
    centralHeader.writeUInt16LE(0, 36)
    centralHeader.writeUInt32LE(0, 38)
    centralHeader.writeUInt32LE(localOffset, 42)

    localParts.push(localHeader, fileNameBuffer)
    centralParts.push(centralHeader, fileNameBuffer)

    localOffset += localHeader.length + fileNameBuffer.length
  }

  const centralDirectoryOffset = localOffset
  const centralDirectorySize = centralParts.reduce(
    (total, part) => total + part.length,
    0
  )

  const endOfCentralDirectory = Buffer.alloc(22)
  endOfCentralDirectory.writeUInt32LE(0x06054b50, 0)
  endOfCentralDirectory.writeUInt16LE(0, 4)
  endOfCentralDirectory.writeUInt16LE(0, 6)
  endOfCentralDirectory.writeUInt16LE(effectiveNames.length, 8)
  endOfCentralDirectory.writeUInt16LE(effectiveNames.length, 10)
  endOfCentralDirectory.writeUInt32LE(centralDirectorySize, 12)
  endOfCentralDirectory.writeUInt32LE(centralDirectoryOffset, 16)
  endOfCentralDirectory.writeUInt16LE(0, 20)

  return Buffer.concat([...localParts, ...centralParts, endOfCentralDirectory])
}

/**
 * Gets a random item from an array. (not cryptographically secure, but that's ok in this mock file that is not deployed)
 *
 * @private
 * @param {Array} arr - The array to get a random item from.
 * @returns {any} A random item from the array.
 */
function getRandomItemFromArray(arr) {
  const randomIndex = Math.floor(Math.random() * arr.length)
  return arr[randomIndex]
}

/**
 * Generates stub contract data for development
 * @private
 * @param {number} count - Number of contracts to generate (default: 50)
 * @param {Object} req - Express request object to load database
 * @returns {Array} Array of contract objects
 */
function generateContracts(count = 50, req = null) {
  const payers = [
    'Aetna',
    'United Healthcare',
    'Cigna',
    'Blue Cross Blue Shield',
    'Humana',
    'Kaiser Permanente',
    'Anthem',
    'Centene',
    'Molina Healthcare',
    'WellCare',
    'Medicare',
    'Medicaid',
    'Tricare',
    'CVS Health',
    'Optum'
  ]

  const providers = [
    'Medicare Clinic A',
    'Medicare Clinic B',
    'Sunshine Medical Center',
    'Riverside Healthcare Group',
    'Citywide Health Services',
    'Northside Medical Associates',
    'Eastside Primary Care',
    'Westwood Family Practice',
    'Coastal Health Network',
    'Valley Healthcare Partners',
    'Metropolitan Medical Group',
    'Community Health Alliance',
    'Regional Care Center',
    'Summit Healthcare Providers',
    'Heritage Medical Practice'
  ]

  // Fetch organization IDs from the database
  let organizationIds = ['org-a', 'org-b', 'org-c'] // fallback default
  let organizationNameById = {}
  if (req) {
    const db = loadDatabase(req)
    if (db.organizations_all && Array.isArray(db.organizations_all) && db.organizations_all.length > 0) {
      organizationIds = db.organizations_all.map(org => org.id)
      organizationNameById = Object.fromEntries(
        db.organizations_all.map(org => [org.id, org.name])
      )
    }
  }

  const statuses = ['active', 'draft', 'expired', 'inactive']
  const internalStatuses = ['missingContract', 'uploadInProgress', 'processing', 'draft', 'published']

  const contractTypes = [
    'Value-Based Care',
    'Fee-for-Service',
    'Capitation',
    'Shared Savings',
    'Bundled Payment',
    'Pay-for-Performance',
    'Risk-Sharing',
    'Premium',
    'Standard',
    'Enhanced Care',
    'Managed Care',
    'ACO',
    'Direct Contract',
    'Network',
    'Preferred Provider'
  ]

  const contractYears = ['2024', '2025', '2026']
  const contractSuffixes = ['Agreement', 'Plan', 'Program', 'Initiative', 'Model', '']

  const contracts = []

  for (let i = 1; i <= count; i++) {
    const payer = payers[i % payers.length]
    const provider = providers[i % providers.length]
    const status = statuses[i % statuses.length]
    const _status = internalStatuses[i % internalStatuses.length]
    const contractType = contractTypes[i % contractTypes.length]
    const year = contractYears[i % contractYears.length]
    const suffix = contractSuffixes[i % contractSuffixes.length]

    // Create varied contract names
    let contractName
    if (i === 1) {
      contractName = 'Contract A'
    } else if (i % 5 === 0) {
      contractName = `${year} ${contractType} ${suffix}`.trim()
    } else if (i % 3 === 0) {
      contractName = `${payer} ${contractType}`.trim()
    } else if (i % 2 === 0) {
      contractName = `${contractType} ${year}`.trim()
    } else {
      contractName = `${contractType} ${suffix}`.trim()
    }

    // Generate organization IDs - some contracts have multiple organizations
    // Use shuffle approach to avoid infinite loops
    const numOrgs = Math.min((i % 3) + 1, organizationIds.length) // 1, 2, or 3 organizations (capped)
    const shuffledOrgIds = [...organizationIds]
      .map((id, index) => ({ id, sort: (i + index) * Math.random() }))
      .sort((a, b) => a.sort - b.sort)
      .map(item => item.id)
    const contractOrgIds = shuffledOrgIds.slice(0, numOrgs)

    // Use TruePay schema format (snake_case)
    const contract = {
      id: `contract-${i}`,
      contract_name: contractName,
      payer_id: `payer-${(i % 15) + 1}`, // Reference to payer
      // Denormalized payer/organization display names (resolved from the ids
      // above). The backend hydrates these for search/filter/display; mirror
      // that here so the Payer column and distinct payer-name filter work.
      payer_name: payer,
      organization_ids: contractOrgIds,
      organization_names: contractOrgIds.map(
        id => organizationNameById[id] ?? id
      ),
      effective_date_start: `202${(i % 4) + 1}-01-01T00:00:00Z`,
      effective_date_end: `202${(i % 4) + 2}-01-01T00:00:00Z`,
      status,
      cms: {
        hospital_name: provider,
        hospital_address: '123 Medical Center Drive',
        hospital_location: 'City, ST',
        last_updated_on: `2024-0${(i % 9) + 1}-01T00:00:00Z`,
        version: '1.0.0',
        license_information: {
          license_number: `LIC-${Math.floor(Math.random() * 90000) + 10000}`,
          state: 'CA'
        }
      }
    }

    contracts.push(contract)
  }

  return contracts
}

/**
 * Gets all feature flags from database or returns defaults
 * @private
 * @param {Object} req - Express request object
 * @returns {Object} Feature flags object
 */
function getAllFeatureFlags(req) {
  const db = loadDatabase(req)

  // Default feature flags
  const defaultFeatureFlags = {
    "experimental-features": true,
    "release-plat-ai-10081-nuke-claims": false,
    "release-plat-ai-7442-reset-claim-processing": true,
    "release-ux-ai-1853-trusted-domains": true,
    "release-ux-ai-2184-security-settings": true,
    "release-ux-ai-3957-export-dashboard-pdf": true,
    "release-ux-ai-8166-enable-claimflow-version": {
      "versions": [
        {
          "value": 1,
          "enabled": true
        },
        {
          "value": 2,
          "enabled": false
        }
      ],
      "defaultVersion": 1
    },
    "release-ux-ai-4380-initial-user-onboarding-saas": true,
    "release-ux-ai-5377-claim-flow": true,
    "release-ux-ai-5457-claim-note": true,
    "release-ux-ai-570-login-documentation": true,
    "release-ux-ai-5953-ai-agent-logs": true,
    "release-ux-ai-12823-show-cf-agents-drawer": true,
    "release-ux-ai-14415-show-athenahealth-vendor": true,
    "release-ux-ai-14767-show-paragon-vendor": true,
    "release-ux-ai-8170-show-true-pay": true,
    "release-ux-ai-8960-bypass-onboarding": true,
    "release-ux-ai-9413-use-source-modified-date": true,
    "release-ux-ai-4020-show-daily-digest-reports": true
  }

  // Return feature flags from db.json if they exist, otherwise return defaults
  return db['feature-flags'] || defaultFeatureFlags
}

/**
 * Express router to mount user related functions on.
 * @private
 * @type {object}
 * @const
 * @namespace captaincoder_rest
 */
const app = express()

app.use(express.json({ limit: '50mb' }))

app.get('/health', async (req, res) => {
  await waitABit()
  res.json({ status: 'healthy', service: 'service-ux-api-webapp' })
})

app.get('/feature-flags', async (req, res) => {
  await waitABit()
  const featureFlags = getAllFeatureFlags(req)
  res.json(featureFlags)
})

app.get('/feature-flags/:id', async (req, res) => {
  await waitABit()
  const featureFlags = getAllFeatureFlags(req)
  const featureFlagKey = req.params.id

  if (featureFlagKey in featureFlags) {
    res.json({
      featureFlagKey: featureFlagKey,
      value: featureFlags[featureFlagKey]
    })
  } else {
    res.status(404).json({
      error: 'Feature flag not found',
      featureFlagKey: featureFlagKey
    })
  }
})

app.get('/login_methods', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  res.json({ login_methods: db['loginMethods'] })
})
app.post('/auth/request-magic-link', async (req, res) => {
  await waitABit()
  const { email } = req.body
  const errors = {
    ip: {
      error: 'Forbidden (IP Address)',
      status: 403
    },
    domain: {
      error: 'Forbidden (email domain)',
      status: 403
    },
    emailFormat: {
      error: 'Invalid email format',
      status: 400
    },
    send: {
      error: 'Failed to send magic link',
      status: 500
    },
    unexpected: {
      error: 'An unexpected error occurred',
      status: 500
    },
    onboardingInProgress: {
      error: 'Forbidden',
      status: 403,
      responseStatus: 'onboarding_in_progress'
    }
  }
  if (email.includes('test.ip.forbidden')) {
    return res.status(errors.ip.status).json({ success: false, error: errors.ip.error })
  }
  if (email.includes('test.domain.forbidden')) {
    return res.status(errors.domain.status).json({ success: false, error: errors.domain.error })
  }
  if (email.includes('test.email.invalid')) {
    return res.status(errors.emailFormat.status).json({ success: false, error: errors.emailFormat.error })
  }
  if (email.includes('test.error.send')) {
    return res.status(errors.send.status).json({ success: false, error: errors.send.error })
  }
  if (email.includes('test.error.unexpected')) {
    return res.status(errors.unexpected.status).json({ success: false, error: errors.unexpected.error })
  }
  if (email.includes('error.onboarding_in_progress')) {
    return res.status(errors.onboardingInProgress.status).json({
    "success": false,
    "type": "Forbidden",
    "error": "Onboarding in progress - admin user has been active within the last 72 hours",
    "status": "onboarding_in_progress",
    "meta": {
        "admin_email": "early-bird-admin@example.com"
    }
})
  }
  if (email.startsWith('test.')) {
    throw 'Unknown test!!!'
  }

  res.json({ success: true, message: 'Magic link email sent' })
})
app.get('/auth/openid', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const queryParams = new URLSearchParams()

  const openidRedirectError = db?.microsoft?.openidRedirectError
  const openidRedirectAdminEmail = db?.microsoft?.openidRedirectAdminEmail

  if (typeof openidRedirectError === 'string' && openidRedirectError) {
    queryParams.set('error', openidRedirectError)
  }

  if (
    typeof openidRedirectAdminEmail === 'string' &&
    openidRedirectAdminEmail
  ) {
    queryParams.set('admin_email', openidRedirectAdminEmail)
  }

  const redirectUrl =
    queryParams.size > 0
      ? `/login/return?${queryParams.toString()}`
      : '/login/return'

  console.log(`redirectUrl: ${redirectUrl}`)
  res.redirect(redirectUrl)
})
app.get('/auth/logout', async (req, res) => {
  await waitABit()
  const redirectUrl = `/login`
  console.log(`redirectUrl: ${redirectUrl}`)
  // use express to redirect to the redirectUrl
  //return an actual html page that redirects to the redirectUrl
  res.redirect(redirectUrl)
})

// Configuration for simulating profile endpoint errors
const PROFILE_SIMULATION_CONFIG = {
  // Set to > 0 to simulate 401 errors every N requests (0 = disabled)
  simulateUnauthorizedEveryNRequests: 0,
  // Set to > 0 to simulate no_access role every N requests (0 = disabled)
  simulateNoAccessRoleEveryNRequests: 0
}

let profilePingCount = 0

app.get('/users/profile', async (req, res) => {
  await waitABit()
  profilePingCount++

  // Simulate 401 unauthorized error if configured
  if (
    PROFILE_SIMULATION_CONFIG.simulateUnauthorizedEveryNRequests > 0 &&
    profilePingCount % PROFILE_SIMULATION_CONFIG.simulateUnauthorizedEveryNRequests === 0
  ) {
    console.log('Testing: Simulating 401 Unauthorized error')
    return res.status(401).json({
      status: 401,
      message: 'Unauthorized'
    })
  }

  const db = loadDatabase(req)

  // Simulate no_access role if configured
  if (
    PROFILE_SIMULATION_CONFIG.simulateNoAccessRoleEveryNRequests > 0 &&
    profilePingCount % PROFILE_SIMULATION_CONFIG.simulateNoAccessRoleEveryNRequests === 0
  ) {
    console.log('Testing: Changing user role to role_no_access')
    const profileWithNoAccess = {
      ...db.profile,
      user: {
        ...db.profile.user,
        roles: ['role_no_access']
      }
    }
    return res.json(profileWithNoAccess)
  }

  res.json(db.profile)
})

// User preferences endpoints
function isGridPreferenceName(preferenceName) {
  return (
    typeof preferenceName === 'string' &&
    preferenceName.startsWith('grid-filter-state-')
  )
}

function normalizeUserPreferenceValue(preferenceName, value) {
  if (!isGridPreferenceName(preferenceName) || !isPlainObject(value)) {
    return value
  }

  const { selectedFilters: _selectedFilters, ...normalizedValue } = value

  return normalizedValue
}

function parseUserPreferenceValue(preference) {
  const parsedValue =
    typeof preference.value === 'string'
      ? JSON.parse(preference.value)
      : preference.value

  return {
    ...preference,
    value: normalizeUserPreferenceValue(preference.name, parsedValue)
  }
}

app.get('/user_preferences', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  // Initialize user_preferences if it doesn't exist
  if (!db.user_preferences) {
    db.user_preferences = []
  }

  // Return all preferences as parsed objects
  const parsedPreferences = db.user_preferences
    .map(pref => {
      try {
        return parseUserPreferenceValue(pref)
      } catch (error) {
        console.error(`Failed to parse preference ${pref.name}:`, error)
        return null
      }
    })
    .filter(Boolean)

  res.json(parsedPreferences)
})

app.get('/user_preferences/:preferenceName', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const { preferenceName } = req.params

  // Initialize user_preferences if it doesn't exist
  if (!db.user_preferences) {
    db.user_preferences = []
  }

  const preference = db.user_preferences.find(pref => pref.name === preferenceName)

  if (!preference) {
    return res.json(null)
  }

  // Parse the value if it's a string
  try {
    const parsedPreference = parseUserPreferenceValue(preference)
    res.json(parsedPreference)
  } catch (error) {
    console.error('Failed to parse preference %s:', preferenceName, error)
    return res.status(500).json({
      status: 500,
      message: 'Failed to parse preference value'
    })
  }
})

app.put('/user_preferences/:preferenceName', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const { preferenceName } = req.params
  const { value } = req.body

  if (!value) {
    return res.status(400).json({
      status: 400,
      message: 'Value is required'
    })
  }

  // Initialize user_preferences if it doesn't exist
  if (!db.user_preferences) {
    db.user_preferences = []
  }

  // Find existing preference
  const existingIndex = db.user_preferences.findIndex(pref => pref.name === preferenceName)
  const now = new Date().toISOString()
  const normalizedValue = normalizeUserPreferenceValue(preferenceName, value)

  const preferenceObject = {
    _id: existingIndex >= 0 ? db.user_preferences[existingIndex]._id : generateGuid(),
    name: preferenceName,
    value: normalizedValue,
    user_id: db.profile?.user?.id || 'mock-user-id',
    created_at: existingIndex >= 0 ? db.user_preferences[existingIndex].created_at : now,
    updated_at: now
  }

  if (existingIndex >= 0) {
    // Update existing preference
    db.user_preferences[existingIndex] = preferenceObject
  } else {
    // Create new preference
    db.user_preferences.push(preferenceObject)
  }

  // Save the database
  const saveResult = saveDatabase(req, db)

  res.json({ success: true })
})

app.delete('/user_preferences/:preferenceName', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const { preferenceName } = req.params

  // Initialize user_preferences if it doesn't exist
  if (!db.user_preferences) {
    db.user_preferences = []
  }

  const initialLength = db.user_preferences.length
  db.user_preferences = db.user_preferences.filter(pref => pref.name !== preferenceName)
  const deletedCount = initialLength - db.user_preferences.length

  // Save the database
  const saveResult = saveDatabase(req, db)

  res.json({
    deleted: deletedCount,
    errors: []
  })
})

app.get('/error/:code', async (req, res) => {
  await waitABit()
  const code = parseInt(req.params.code)
  return res.status(code).json({
    status: code
  })
})
app.get('/organizations/ehr-vendors', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  res.json(db['organizations-ehr-vendors'])
})

app.get('/organizations/status-check', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  syncOrganizationHealthState(db)
  res.json(db['organizations-status-check'])
})
app.get('/organizations/all', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  const apiFault = getScenarioApiFaultResponse(req, db, 'organizations_all')
  if (apiFault) {
    return res.status(apiFault.statusCode).json(apiFault.responseBody)
  }

  syncOrganizationHealthState(db)
  const organizationsAll =
    db['organizations_all'] ?? db.organizations?.docs ?? []
  const organizationsList = Array.isArray(organizationsAll)
    ? organizationsAll
    : []

  // Resolve ehr_vendor_name from the vendor list at read time, mirroring the real
  // backend. Without this the EHR System column renders "Not specified" for orgs
  // that only store ehr_vendor_id (e.g. anything created via the wizard).
  const ehrVendorList = Array.isArray(db['organizations-ehr-vendors'])
    ? db['organizations-ehr-vendors']
    : []
  const ehrVendorNameById = new Map(
    ehrVendorList.map(vendor => [vendor.id, vendor.name])
  )
  for (const organization of organizationsList) {
    if (!organization.ehr_vendor_name && organization.ehr_vendor_id) {
      const vendorName = ehrVendorNameById.get(organization.ehr_vendor_id)
      if (vendorName) {
        organization.ehr_vendor_name = vendorName
      }
    }
  }

  // Keep backward compatibility for direct/manual callers while supporting
  // ListParams schema expected by RestService (type/page/size/filter/sort).
  const queryKeys = Object.keys(req.query ?? {})
  const hasListParamsQuery =
    req.query?.type === 'offset' ||
    req.query?.page !== undefined ||
    req.query?.size !== undefined ||
    req.query?.distinctFields !== undefined ||
    queryKeys.some(
      key => key.startsWith('filter[') || key.startsWith('sort[')
    )

  if (!hasListParamsQuery) {
    return res.json(organizationsList)
  }

  return res.json(buildListParamsResponse(organizationsList, req.query))
})

// Connection endpoints
app.post('/connections/test-connection', async (req, res) => {
  await waitABit()
  const connectionData = req.body

  // Validate required fields
  if (!connectionData || !connectionData.config) {
    return res.status(400).json({
      success: false,
      message: 'Invalid connection data provided',
      error: 'INVALID_REQUEST'
    })
  }

  const { config } = connectionData

  // Deterministic by default for stable E2E. Random behaviour can be opt-in via host marker.
  const host = config.host || ''

  if (host.includes('test.auth.fail')) {
    return res.json({
      success: false,
      message: 'Connection failed: Authentication error',
      error: 'UNAUTHORIZED'
    })
  }

  if (host.includes('test.fail')) {
    return res.json({
      success: false,
      message: 'Connection failed: Unable to connect to database server',
      error: 'CONNECTION_FAILED'
    })
  }

  if (host.includes('test.timeout')) {
    return res.json({
      success: false,
      message: 'Connection failed: Connection timeout',
      error: 'TIMEOUT'
    })
  }

  if (host.includes('test.random')) {
    const successRate = 0.9
    const isSuccess = Math.random() < successRate

    if (!isSuccess) {
      const failures = [
        {
          message: 'Connection failed: Network unreachable',
          error: 'NETWORK_ERROR'
        },
        {
          message: 'Connection failed: Invalid database name',
          error: 'INVALID_DATABASE'
        },
        {
          message: 'Connection failed: Permission denied',
          error: 'PERMISSION_DENIED'
        }
      ]

      const failure = failures[Math.floor(Math.random() * failures.length)]
      return res.json({
        success: false,
        ...failure
      })
    }
  }

  return res.json({
    success: true,
    message: config.type === 'smb'
      ? `SMB file share '${config.share || config.host || 'share'}' is accessible`
      : `Connection to ${config.host || 'database server'} verified successfully`
  })
})

app.get('/connections/:connectionId', async (req, res) => {
  await waitABit()
  const { connectionId } = req.params

  // Validate parameters
  if (!connectionId) {
    return res.status(400).json({
      error: 'Connection ID is required',
      type: 'INVALID_REQUEST'
    })
  }

  // Check for test scenarios in the ID
  if (connectionId.includes('not-found')) {
    return res.status(404).json({
      error: `Connection ${connectionId} not found`,
      type: 'CONNECTION_NOT_FOUND'
    })
  }

  // Generate mock connection data based on the connection schema
  const connection = {
    id: connectionId,
    name: `Connection ${connectionId.substring(0, 8)}`,
    type: 'sql',
    frequency: 'daily',
    time: '02:00:00',
    config: {
      host: 'db.example.com',
      port: 1433,
      user: 'dbuser',
      password: '********', // masked for security
      database: 'ehr_database',
      type: 'sql'
    },
    created_at: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days ago
    updated_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days ago
    last_processed_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
    error: null
  }

  res.json(connection)
})

app.put('/connections/:connectionId', async (req, res) => {
  await waitABit()
  const { connectionId } = req.params
  const updateData = req.body

  // Validate parameters
  if (!connectionId) {
    return res.status(400).json({
      error: 'Connection ID is required',
      type: 'INVALID_REQUEST'
    })
  }

  // Validate request body
  if (!updateData || typeof updateData !== 'object') {
    return res.status(400).json({
      error: 'Invalid request body',
      type: 'INVALID_REQUEST'
    })
  }

  // Check for test scenarios in the ID
  if (connectionId.includes('not-found')) {
    return res.status(404).json({
      error: `Connection ${connectionId} not found`,
      type: 'CONNECTION_NOT_FOUND'
    })
  }

  if (connectionId.includes('test-fail')) {
    return res.status(500).json({
      error: 'Failed to update connection',
      type: 'UPDATE_FAILED'
    })
  }

  // Simulate validation errors for specific test data
  if (updateData.name === 'INVALID') {
    return res.status(422).json({
      error: 'Invalid connection name',
      type: 'VALIDATION_ERROR'
    })
  }

  // Generate updated connection data
  const updatedConnection = {
    id: connectionId,
    name: updateData.name || `Connection ${connectionId.substring(0, 8)}`,
    type: updateData.type || 'sql',
    frequency: updateData.frequency || 'daily',
    time: updateData.time || '02:00:00',
    config: {
      host: updateData.config?.host || 'db.example.com',
      port: updateData.config?.port || 1433,
      user: updateData.config?.user || 'dbuser',
      password: '********', // masked for security
      database: updateData.config?.database || 'ehr_database',
      type: updateData.config?.type || updateData.type || 'sql'
    },
    created_at: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days ago
    updated_at: new Date().toISOString(), // now
    last_processed_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
    error: null
  }

  res.json(updatedConnection)
})

// Mirrors the middleware's stored-credential merge (EHRConnectionService):
// an API partial update that sends an auth object without its secret means
// "keep the stored one", so fake mode must not drop it either.
const API_AUTH_SECRET_FIELD_BY_TYPE = {
  bearer: 'token',
  basic: 'password',
  api_key: 'key',
  oauth2_client_credentials: 'client_secret'
}

function mergeStoredApiAuthSecret(existingConfig, updateConfig) {
  if (!updateConfig || updateConfig.type !== 'api') return updateConfig
  const updateAuth = updateConfig.auth
  const existingAuth = existingConfig?.auth
  if (!updateAuth || typeof updateAuth !== 'object') return updateConfig
  const secretField = API_AUTH_SECRET_FIELD_BY_TYPE[updateAuth.type]
  if (
    secretField &&
    !updateAuth[secretField] &&
    existingAuth &&
    existingAuth.type === updateAuth.type &&
    existingAuth[secretField]
  ) {
    return {
      ...updateConfig,
      auth: { ...updateAuth, [secretField]: existingAuth[secretField] }
    }
  }
  return updateConfig
}

// Partial connection update - PATCH /connections/:connectionId
// Supports omitting password to preserve the existing stored password
// Used when saving SMB or other connections in edit mode
app.patch('/connections/:connectionId', async (req, res) => {
  await waitABit()
  const { connectionId } = req.params
  const updateData = req.body

  if (!connectionId) {
    return res.status(400).json({ error: 'Connection ID is required', type: 'INVALID_REQUEST' })
  }
  if (connectionId.includes('not-found')) {
    return res.status(404).json({ error: `Connection ${connectionId} not found`, type: 'CONNECTION_NOT_FOUND' })
  }

  const db = loadDatabase(req)

  // Find and merge into the connection stored inside organizations_all so that
  // the next GET reflects the updated values (e.g. frequency change).
  let updatedConnection = null
  if (db.organizations_all && Array.isArray(db.organizations_all)) {
    for (const org of db.organizations_all) {
      // Merge into connections array
      if (org.connections && Array.isArray(org.connections)) {
        const idx = org.connections.findIndex(c => c.id === connectionId)
        if (idx !== -1) {
          const existing = org.connections[idx]
          org.connections[idx] = {
            ...existing,
            ...updateData,
            config: updateData.config
              ? mergeStoredApiAuthSecret(existing.config, updateData.config)
              : existing.config,
            id: connectionId, // preserve id
            updated_at: new Date().toISOString()
          }
          updatedConnection = org.connections[idx]
        }
      }
      // Keep legacy 'connection' (singular) in sync
      if (org.connection?.id === connectionId) {
        org.connection = updatedConnection ?? {
          ...org.connection,
          ...updateData,
          config: updateData.config
            ? mergeStoredApiAuthSecret(org.connection.config, updateData.config)
            : org.connection.config,
          id: connectionId,
          updated_at: new Date().toISOString()
        }
        if (!updatedConnection) updatedConnection = org.connection
      }
    }
    if (updatedConnection) {
      saveDatabase(req, db)
    }
  }

  // Fall back to a synthetic response if the connection wasn't found in the db
  if (!updatedConnection) {
    const connType = updateData.config?.type || updateData.type || 'sql'
    const isSmb = connType === 'smb'
    updatedConnection = {
      id: connectionId,
      name: updateData.name || (isSmb ? 'File Share Connection' : `Connection ${connectionId.substring(0, 8)}`),
      type: connType,
      frequency: updateData.frequency || 'daily',
      config: isSmb
        ? { type: 'smb', host: updateData.config?.host || 'files.example.com', port: updateData.config?.port || 445, user: updateData.config?.user || 'smbuser', share: updateData.config?.share || 'ehr_share' }
        : { type: 'sql', host: updateData.config?.host || 'db.example.com', port: updateData.config?.port || 1433, user: updateData.config?.user || 'dbuser', database: updateData.config?.database || 'ehr_database' },
      updated_at: new Date().toISOString()
    }
  }

  res.json(updatedConnection)
})

// Partial connection test - PATCH /connections/test-connection/:connectionId
// Tests an existing connection's stored credentials plus any optional config overrides
// Used in edit mode when the password field is locked (no password re-entry required)
app.patch('/connections/test-connection/:connectionId', async (req, res) => {
  await waitABit()
  const { connectionId } = req.params
  const { config } = req.body || {}

  if (connectionId.includes('not-found')) {
    return res.status(404).json({ success: false, message: `Connection ${connectionId} not found`, error: 'CONNECTION_NOT_FOUND' })
  }
  if (connectionId.includes('test-fail')) {
    return res.json({ success: false, message: `Connection ${connectionId} test failed`, error: 'CONNECTION_FAILED' })
  }
  if (config?.host?.includes('test.auth.fail')) {
    return res.json({ success: false, message: 'Connection failed: Authentication error', error: 'UNAUTHORIZED' })
  }
  if (config?.host?.includes('test.fail')) {
    return res.json({ success: false, message: 'Connection failed: Unable to connect to server', error: 'CONNECTION_FAILED' })
  }

  if (config?.host?.includes('test.random')) {
    const isSuccess = Math.random() < 0.9
    if (!isSuccess) {
      return res.json({ success: false, message: 'Connection failed: Server temporarily unavailable', error: 'SERVER_UNAVAILABLE' })
    }
  }

  const isSmb = config?.type === 'smb'
  return res.json({
    success: true,
    message: isSmb
      ? `SMB file share '${config?.share || config?.host || 'share'}' is accessible`
      : `Connection to ${config?.host || 'database server'} verified successfully`
  })
})

app.get('/connections/test-connection/:organizationId/:connectionId', async (req, res) => {
  await waitABit()
  const { organizationId, connectionId } = req.params

  // Validate parameters
  if (!organizationId || !connectionId) {
    return res.status(400).json({
      success: false,
      message: 'Organization ID and Connection ID are required',
      error: 'INVALID_REQUEST'
    })
  }

  // Check for test scenarios in the IDs
  if (connectionId.includes('test-fail')) {
    return res.json({
      success: false,
      message: `Connection test failed for connection ${connectionId}`,
      error: 'CONNECTION_FAILED'
    })
  }

  if (connectionId.includes('test-auth-fail')) {
    return res.json({
      success: false,
      message: 'Connection failed: Authentication error',
      error: 'UNAUTHORIZED'
    })
  }

  if (organizationId.includes('test-not-found')) {
    return res.status(404).json({
      success: false,
      message: `Organization ${organizationId} not found`,
      error: 'ORGANIZATION_NOT_FOUND'
    })
  }

  if (connectionId.includes('test-not-found')) {
    return res.status(404).json({
      success: false,
      message: `Connection ${connectionId} not found`,
      error: 'CONNECTION_NOT_FOUND'
    })
  }

  if (connectionId.includes('test-random')) {
    const successRate = 0.85
    const isSuccess = Math.random() < successRate
    if (!isSuccess) {
      const failures = [
        {
          message: 'Connection failed: Database server unavailable',
          error: 'SERVER_UNAVAILABLE'
        },
        {
          message: 'Connection failed: Configuration has changed',
          error: 'CONFIG_CHANGED'
        },
        {
          message: 'Connection failed: Credentials expired',
          error: 'CREDENTIALS_EXPIRED'
        }
      ]

      const failure = failures[Math.floor(Math.random() * failures.length)]
      return res.json({
        success: false,
        ...failure
      })
    }
  }

  return res.json({
    success: true,
    message: `Connection ${connectionId} for organization ${organizationId} tested successfully`
  })
})

// Organization creation endpoint
app.post('/organizations/create', async (req, res) => {
  await waitABit()
  const organizationData = req.body

  // Validate required fields
  if (!organizationData) {
    return res.status(400).json({
      error: 'Organization data is required'
    })
  }

  const { name, ehr_vendor_id, administrators, connection } = organizationData

  if (!name || name.trim().length === 0) {
    return res.status(400).json({
      error: 'Organization name is required'
    })
  }

  if (!ehr_vendor_id || ehr_vendor_id.trim().length === 0) {
    return res.status(400).json({
      error: 'EHR Vendor ID is required'
    })
  }

  if (!administrators || !Array.isArray(administrators) || administrators.length === 0) {
    return res.status(400).json({
      error: 'At least one administrator is required'
    })
  }

  if (!connection || !connection.config) {
    return res.status(400).json({
      error: 'Connection configuration is required'
    })
  }

  // Check for test failure scenarios
  if (name.includes('test.fail.duplicate')) {
    return res.status(409).json({
      error: 'Organization with this name already exists'
    })
  }

  if (ehr_vendor_id.includes('test.fail.invalid')) {
    return res.status(400).json({
      error: 'Invalid EHR vendor ID provided'
    })
  }

  if (connection.config.host && connection.config.host.includes('test.fail.connection')) {
    return res.status(400).json({
      error: 'Connection test failed: Unable to connect to database'
    })
  }

  // Generate IDs for the new organization and connection
  const organizationId = `org-${generateGuid()}`
  const connectionId = `conn-${generateGuid()}`

  // Create the organization response
  const createdOrganization = {
    id: organizationId,
    name: organizationData.name,
    description: organizationData.description || '',
    connection_id: connectionId,
    ehr_vendor_id: organizationData.ehr_vendor_id,
    administrators: organizationData.administrators,
    status: 'healthy',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    notes: organizationData.notes || false
  }

  // Create the organization summary for /organizations/all endpoint
  // This matches the OrganizationSummarySchema structure with connection-enriched fields
  const organizationSummary = {
    id: organizationId,
    name: organizationData.name,
    description: organizationData.description || '',
    ehr_vendor_id: organizationData.ehr_vendor_id,
    connection_id: connectionId,
    administrators: organizationData.administrators,
    notes: organizationData.notes || false,
    status: 'healthy',
    last_processed_at: null, // New organizations haven't been processed yet
    frequency: organizationData.connection.frequency || 'daily',
    time: organizationData.connection.time || '00:00:00',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }

  // Update the database with the new organization
  const db = loadDatabase(req)

  // Initialize organizations_all if it doesn't exist
  if (!db.organizations_all) {
    db.organizations_all = []
  }

  // Add to organizations list with the properly enriched structure
  db.organizations_all.push(organizationSummary)

  // Keep organization health + status summary in sync with the simulated middleware behavior.
  syncOrganizationHealthState(db)

  // Save the updated database
  saveDatabase(req, db)

  console.log(`Created organization: ${organizationData.name} (ID: ${organizationId})`)

  res.status(200).json(createdOrganization)
})

// Multi-connection organization creation - POST /organizations/multiconnection/create
// Accepts a 'connections' array instead of a single 'connection' object
// Supports SQL + optional SMB connections created together
app.post('/organizations/multiconnection/create', async (req, res) => {
  await waitABit()
  const organizationData = req.body

  if (!organizationData) {
    return res.status(400).json({ error: 'Organization data is required' })
  }
  const { name, ehr_vendor_id, administrators, connections } = organizationData
  if (!name || name.trim().length === 0) {
    return res.status(400).json({ error: 'Organization name is required' })
  }
  if (!ehr_vendor_id || ehr_vendor_id.trim().length === 0) {
    return res.status(400).json({ error: 'EHR Vendor ID is required' })
  }
  if (!administrators || !Array.isArray(administrators) || administrators.length === 0) {
    return res.status(400).json({ error: 'At least one administrator is required' })
  }
  if (!connections || !Array.isArray(connections) || connections.length === 0) {
    return res.status(400).json({ error: 'At least one connection is required' })
  }
  if (ehr_vendor_id.includes('test.fail.invalid')) {
    return res.status(400).json({ error: 'Invalid EHR vendor ID provided' })
  }

  const sqlConnection = connections.find(c => c.type === 'sql')
  const smbConnection = connections.find(c => c.type === 'smb')
  const apiConnection = connections.find(c => c.type === 'api')

  if (sqlConnection?.config?.host?.includes('test.fail.connection')) {
    return res.status(400).json({ error: 'Connection test failed: Unable to connect to database' })
  }

  const organizationId = `org-${generateGuid()}`
  const sqlConnectionId = sqlConnection ? `conn-sql-${generateGuid()}` : null
  const smbConnectionId = smbConnection ? `conn-smb-${generateGuid()}` : null
  const apiConnectionId = apiConnection ? `conn-api-${generateGuid()}` : null

  // Build connection objects for the response (no passwords)
  const responseConnections = []
  if (sqlConnection && sqlConnectionId) {
    responseConnections.push({
      id: sqlConnectionId,
      name: sqlConnection.name || 'Next Gen Connection',
      type: 'sql',
      frequency: sqlConnection.frequency || 'daily',
      config: {
        type: 'sql',
        host: sqlConnection.config.host,
        port: sqlConnection.config.port || 1433,
        user: sqlConnection.config.user,
        database: sqlConnection.config.database || ''
      }
    })
  }
  if (smbConnection && smbConnectionId) {
    responseConnections.push({
      id: smbConnectionId,
      name: smbConnection.name || 'File Share Connection',
      type: 'smb',
      frequency: smbConnection.frequency || 'daily',
      config: {
        type: 'smb',
        host: smbConnection.config.host,
        port: smbConnection.config.port || 445,
        user: smbConnection.config.user,
        share: smbConnection.config.share || ''
      }
    })
  }
  if (apiConnection && apiConnectionId) {
    const apiAuth = apiConnection.config?.auth
    responseConnections.push({
      id: apiConnectionId,
      name: apiConnection.name || 'API Connection',
      type: 'api',
      frequency: apiConnection.frequency || 'daily',
      config: {
        type: 'api',
        url: apiConnection.config?.url,
        headers: apiConnection.config?.headers,
        // Never echo the raw client secret back (mirror the backend's masking)
        auth: apiAuth
          ? {
              ...apiAuth,
              ...(apiAuth.client_secret !== undefined
                ? { client_secret: '****' }
                : {})
            }
          : undefined,
        test: apiConnection.config?.test
      }
    })
  }

  const connectionIds = responseConnections.map(c => c.id)
  const primaryFrequency =
    (sqlConnection || smbConnection || apiConnection)?.frequency || 'daily'

  const organizationSummary = {
    id: organizationId,
    name: organizationData.name,
    description: organizationData.description || '',
    ehr_vendor_id: organizationData.ehr_vendor_id,
    connection_id: connectionIds[0] ?? null, // legacy field
    connection_ids: connectionIds,
    connections: responseConnections,
    administrators: organizationData.administrators,
    notes: organizationData.notes || false,
    status: 'healthy',
    last_processed_at: null,
    frequency: primaryFrequency,
    time: '00:00:00',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }

  const db = loadDatabase(req)
  if (!db.organizations_all) db.organizations_all = []
  db.organizations_all.push(organizationSummary)
  syncOrganizationHealthState(db)
  saveDatabase(req, db)

  console.log(`Created organization (multiconnection): ${organizationData.name} (ID: ${organizationId})`)
  res.status(200).json(organizationSummary)
})

/**
 * Generates contract charges with optional contract ID filter
 * @private
 * @param {Object} req - Express request object
 * @param {string|null} contractId - Contract ID to filter by, or null for all charges
 * @returns {Array} Array of charge objects
 */
function generateCharges(req, contractId = null) {
  const db = loadDatabase(req)
  const payerNameById = Object.fromEntries(
    getPayers(req).map(payer => [payer.id, payer.payer_name])
  )
  const codeTypes = ['CPT', 'HCPCS', 'ICD', 'DRG', 'MS-DRG', 'NDC', 'LOCAL']
  const planTypes = ['PPO', 'HMO', 'EPO', 'POS']
  const methodologies = ['case rate', 'fee schedule', 'percent of total billed charges', 'per diem', 'other']
  const settings = ['inpatient', 'outpatient', 'both']
  const algorithms = ['percentage of billed charges', 'fee schedule', 'per diem', 'case rate', 'capitation', 'bundled payment']
  const drugUnitsOfMeasurement = ['1', '5', '10', '100', '500', '1000']
  const drugTypesOfMeasurement = ['GR', 'ML', 'ME', 'UN', 'F2', 'GM', 'EA']
  const modifiersList = ['50,51', '59,76', 'RT,LT', '22,62', '78,79', '80,81', '50', '59']

  const charges = []

  // Determine which contracts to generate charges for. Resolve full contract
  // objects (not just the id) so each charge can carry the denormalized
  // contract_name used by the contract filter and column.
  const allContracts = Array.isArray(db.contracts)
    ? db.contracts // Use db.contracts directly if it's an array (supports empty scenarios)
    : db.contracts?.docs || generateContracts(50, req) // All contracts (legacy fallback)
  const contracts = contractId
    ? [
        allContracts.find(contract => contract.id === contractId) ?? {
          id: contractId
        }
      ]
    : allContracts

  // Generate 100 charges for single contract, 10 per contract for all contracts
  const chargesPerContract = contractId ? 100 : 10

  for (const contract of contracts) {
    for (let i = 0; i < chargesPerContract; i++) {
      const isDrugRelated = i % 5 === 0
      const hasModifiers = i % 3 === 0
      const hasStandardChargePercentage = i % 4 === 0

      const payerId = `payer-${Math.floor(Math.random() * 10) + 1}`
      const charge = {
        id: `charge-${contract.id}-${i}`,
        contract_id: contract.id,
        // Denormalized display names resolved from the ids (the backend hydrates
        // these for search/filter/display).
        contract_name: contract.contract_name ?? contract.id,
        description: `Medical service ${i + 1}`,
        code_type: codeTypes[Math.floor(Math.random() * codeTypes.length)],
        code: `${Math.floor(Math.random() * 90000) + 10000}`,
        setting: settings[Math.floor(Math.random() * settings.length)],
        payer_id: payerId,
        payer_name: payerNameById[payerId] ?? payerId,
        plan_type: planTypes[Math.floor(Math.random() * planTypes.length)],
        methodology: methodologies[Math.floor(Math.random() * methodologies.length)],
        gross_charge: Math.floor(Math.random() * 5000) + 100,
        discounted_cash: Math.floor(Math.random() * 4000) + 100,
        standard_charge_dollar: Math.floor(Math.random() * 3000) + 100,
        minimum_charge: Math.floor(Math.random() * 2000) + 100,
        maximum_charge: Math.floor(Math.random() * 6000) + 200,
        estimated_amount: Math.floor(Math.random() * 2500) + 100,
        negotiated_algorithm: algorithms[Math.floor(Math.random() * algorithms.length)]
      }

      if (hasStandardChargePercentage) {
        charge.standard_charge_percentage = Math.round((Math.random() * 30 + 70) * 100) / 100
      }

      if (i % 2 === 0) {
        charge.standard_charge_algorithm = algorithms[Math.floor(Math.random() * algorithms.length)]
      }

      if (isDrugRelated) {
        charge.drug_unit_of_measurement = drugUnitsOfMeasurement[Math.floor(Math.random() * drugUnitsOfMeasurement.length)]
        charge.drug_type_of_measurement = drugTypesOfMeasurement[Math.floor(Math.random() * drugTypesOfMeasurement.length)]
      }

      if (hasModifiers) {
        charge.modifiers = modifiersList[Math.floor(Math.random() * modifiersList.length)]
      }

      if (i % 6 === 0) {
        charge.additional_generic_notes = `Generic notes for service ${i + 1}: Additional information about billing requirements.`
      }
      if (i % 7 === 0) {
        charge.additional_payer_notes = `Payer-specific notes for service ${i + 1}: Prior authorization may be required.`
      }

      charges.push(charge)
    }
  }

  return charges
}

/**
 * Generates modifier data for contracts
 * @private
 * @param {Object} req - Express request object
 * @param {string} contractId - Contract ID to generate modifiers for
 * @returns {Array} Array of modifier objects
 */
function generateModifiers(req, contractId) {
  const modifiers = []
  const planTypes = ['PPO', 'HMO', 'EPO', 'POS']
  const modifierCodes = ['50', '51', '59', '62', '76', '77', '78', '79', '80', '81', '82', 'RT', 'LT']

  for (let i = 0; i < 25; i++) {
    const modifierCode = modifierCodes[Math.floor(Math.random() * modifierCodes.length)]
    modifiers.push({
      id: `modifier-${contractId}-${i}`,
      contract_id: contractId,
      modifier_code: modifierCode,
      modifier_description: `Modifier ${modifierCode} description`,
      license_number: `LIC-${Math.floor(Math.random() * 90000) + 10000}`,
      payer_id: `payer-${Math.floor(Math.random() * 10) + 1}`,
      plan_type: planTypes[Math.floor(Math.random() * planTypes.length)],
      payer_modifier_description: `Payer-specific modifier ${modifierCode} description`
    })
  }

  return modifiers
}

/**
 * Generates provision data for contracts
 * @private
 * @param {Object} req - Express request object
 * @param {string} contractId - Contract ID to generate provisions for
 * @returns {Array} Array of provision objects
 */
function generateProvisions(req, contractId) {
  const provisions = []
  const planTypes = ['PPO', 'HMO', 'EPO', 'POS']
  const provisionTypes = [
    'Pre-authorization required',
    'Referral required',
    'Step therapy',
    'Prior authorization',
    'Quantity limits',
    'Age restrictions',
    'Diagnosis restrictions'
  ]

  for (let i = 0; i < 30; i++) {
    provisions.push({
      id: `provision-${contractId}-${i}`,
      contract_id: contractId,
      payer_id: `payer-${Math.floor(Math.random() * 10) + 1}`,
      plan_type: planTypes[Math.floor(Math.random() * planTypes.length)],
      description: provisionTypes[Math.floor(Math.random() * provisionTypes.length)]
    })
  }

  return provisions
}

/**
 * Gets payer data (default payers list)
 * @private
 * @param {Object} req - Express request object
 * @returns {Array} Array of payer objects
 */
function getPayers(req) {
  const db = loadDatabase(req)

  // Check if payers exist in the database scenario, otherwise use defaults
  return db.payers || [
    { id: 'payer-1', external_payer_id: 'EXT-AETNA-001', payer_name: 'Aetna' },
    { id: 'payer-2', external_payer_id: 'EXT-UHC-002', payer_name: 'United Healthcare' },
    { id: 'payer-3', external_payer_id: 'EXT-CIGNA-003', payer_name: 'Cigna' },
    { id: 'payer-4', external_payer_id: 'EXT-BCBS-004', payer_name: 'Blue Cross Blue Shield' },
    { id: 'payer-5', external_payer_id: 'EXT-HUMANA-005', payer_name: 'Humana' },
    { id: 'payer-6', external_payer_id: 'EXT-KAISER-006', payer_name: 'Kaiser Permanente' },
    { id: 'payer-7', external_payer_id: 'EXT-ANTHEM-007', payer_name: 'Anthem' },
    { id: 'payer-8', external_payer_id: 'EXT-CENTENE-008', payer_name: 'Centene' },
    { id: 'payer-9', external_payer_id: 'EXT-MOLINA-009', payer_name: 'Molina Healthcare' },
    { id: 'payer-10', external_payer_id: 'EXT-WELLCARE-010', payer_name: 'WellCare' },
    { id: 'payer-11', external_payer_id: 'EXT-MEDICARE-011', payer_name: 'Medicare' },
    { id: 'payer-12', external_payer_id: 'EXT-MEDICAID-012', payer_name: 'Medicaid' },
    { id: 'payer-13', external_payer_id: 'EXT-TRICARE-013', payer_name: 'Tricare' },
    { id: 'payer-14', external_payer_id: 'EXT-CVS-014', payer_name: 'CVS Health' },
    { id: 'payer-15', external_payer_id: 'EXT-OPTUM-015', payer_name: 'Optum' }
  ]
}

/**
 * CONTRACTS ENDPOINTS
 *
 * Contract Status Flow:
 * 1. POST /true-pay/contracts → Creates contract with status 'created'
 * 2. POST /contracts/upload/agent → Initiates upload, sets status to 'uploading'
 * 3. GET /contracts/:contractId/upload/progress (SSE) → Tracks upload progress
 *    - Sends 'uploading' progress events with receivedBytes/totalBytes
 *    - Sends 'uploaded' completion event when file upload finishes
 *    - Updates contract status to 'processing' (chargemaster workflow starts)
 * 4. After ~15 seconds of processing → Updates contract status to 'draft'
 *
 * Contract Status Enum (from schema):
 * - 'created': Contract created, awaiting file upload
 * - 'uploading': File upload in progress (internal status during upload)
 * - 'processing': File uploaded, chargemaster workflow running (internal status)
 * - 'draft': Processing complete, ready for review
 * - 'active': Published and in use
 * - 'inactive': Deactivated
 * - 'expired': Past end date
 * - 'uploading-error': Upload failed (internal status)
 * - 'processing-error': Processing failed (internal status)
 *
 * Note: The JSON schema only defines 4 statuses (active, draft, expired, inactive),
 * but the application uses additional internal statuses for workflow tracking
 * (created, uploading, processing, uploading-error, processing-error).
 */

// POST /true-pay/contracts - Create a new contract
app.post('/true-pay/contracts', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const contractData = req.body

  // Generate unique ID
  const contractId = generateGuid()

  // Validate required fields
  if (!contractData.contract_name || !contractData.payer_id || !contractData.organization_ids) {
    res.status(400).json({
      error: 'Missing required fields: contract_name, payer_id, organization_ids'
    })
    return
  }

  // Testing behavior: If contract name contains 'create' and 'error', throw exception
  const nameLC = contractData.contract_name.toLowerCase()
  if (nameLC.includes('create') && nameLC.includes('error')) {
    console.log(`[Mock API] Simulating create error for contract: ${contractData.contract_name}`)
    res.status(500).json({
      error: 'Internal server error during contract creation',
      message: 'Failed to create contract - database connection error (simulated for testing)'
    })
    return
  }

  // Build contract object matching ContractSchema (TruePay schema)
  const contract = {
    id: contractId,
    contract_name: contractData.contract_name,
    payer_id: contractData.payer_id,
    organization_ids: contractData.organization_ids,
    effective_date_start: contractData.effective_date_start,
    effective_date_end: contractData.effective_date_end,
    status: 'created' // New contracts start in 'created' status
  }

  // Store contract in database
  // Initialize contracts array if it doesn't exist or isn't an array
  if (!Array.isArray(db.contracts)) {
    // Generate initial fake contracts if none exist
    db.contracts = generateContracts(50, req)
  }

  // Add the new contract to the array
  db.contracts.push(contract)
  saveDatabase(req, db)

  console.log(`[Mock API] Created contract: ${contract.contract_name} (ID: ${contractId})`)

  // Return full contract object matching ContractSchema
  res.status(201).json(contract)
})

// GET /true-pay/contracts - List all contracts (changed from POST /contracts/list)
app.get('/true-pay/contracts', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  // Initialize contracts array if it doesn't exist or isn't an array
  if (!Array.isArray(db.contracts)) {
    // Generate a random number of contracts between 50 and 150
    const count = Math.floor(Math.random() * (150 - 50 + 1)) + 50
    db.contracts = generateContracts(count, req)
    saveDatabase(req, db)
  }

  res.json(buildListParamsResponse(db.contracts, req.query))
})

// All contract charges endpoint - GET /true-pay/charges (no contract filter)
// MUST be defined before /true-pay/contracts/:id to avoid route matching issues
app.get('/true-pay/charges', async (req, res) => {
  await waitABit()
  const charges = generateCharges(req, null)

  res.json(buildListParamsResponse(charges, req.query))
})

// Create a new standard charge - POST /true-pay/charges
app.post('/true-pay/charges', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  // Generate a new ID for the charge
  const chargeId = `charge-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

  // Create the new charge with the generated ID
  const newCharge = {
    ...req.body,
    id: chargeId
  }

  // Store in database (optional - for persistent fake data)
  if (!db.charges) {
    db.charges = []
  }
  db.charges.push(newCharge)
  saveDatabase(req, db)

  // Return the created charge
  res.status(201).json(newCharge)
})

// Update an existing standard charge - PUT /true-pay/charges/:chargeId
app.put('/true-pay/charges/:chargeId', async (req, res) => {
  await waitABit()
  const { chargeId } = req.params
  const db = loadDatabase(req)

  // Find the charge in the database
  if (!db.charges) {
    return res.status(404).json({
      error: `Standard charge with ID ${chargeId} not found`
    })
  }

  const chargeIndex = db.charges.findIndex(c => c.id === chargeId)

  if (chargeIndex === -1) {
    return res.status(404).json({
      error: `Standard charge with ID ${chargeId} not found`
    })
  }

  // Update the charge (merge with existing data)
  const updatedCharge = {
    ...db.charges[chargeIndex],
    ...req.body,
    id: chargeId // Ensure ID cannot be changed
  }

  db.charges[chargeIndex] = updatedCharge
  saveDatabase(req, db)

  // Return the updated charge
  res.json(updatedCharge)
})

// Delete a standard charge - DELETE /true-pay/charges/:chargeId
app.delete('/true-pay/charges/:chargeId', async (req, res) => {
  await waitABit()
  const { chargeId } = req.params
  const db = loadDatabase(req)

  // Find the charge in the database
  if (!db.charges) {
    return res.status(404).json({
      error: `Standard charge with ID ${chargeId} not found`
    })
  }

  const chargeIndex = db.charges.findIndex(c => c.id === chargeId)

  if (chargeIndex === -1) {
    return res.status(404).json({
      error: `Standard charge with ID ${chargeId} not found`
    })
  }

  // Remove the charge
  db.charges.splice(chargeIndex, 1)
  saveDatabase(req, db)

  // Return success message
  res.json({
    message: `Standard charge ${chargeId} deleted successfully`
  })
})

// Payers endpoint - returns TruePay payer schema (id, external_payer_id, payer_name)
// MUST be defined before /true-pay/contracts/:id to avoid route matching issues
app.get('/true-pay/contracts/payers', async (req, res) => {
  await waitABit()
  const payers = getPayers(req)

  res.json(buildListParamsResponse(payers, req.query))
})

// Payers endpoint - GET /true-pay/payers (standalone, not contract-specific)
app.get('/true-pay/payers', async (req, res) => {
  await waitABit()
  const payers = getPayers(req)

  res.json(buildListParamsResponse(payers, req.query))
})

// Contract-specific charges endpoint - GET /true-pay/contracts/:id/charges
app.get('/true-pay/contracts/:id/charges', async (req, res) => {
  await waitABit()
  const { id } = req.params
  const charges = generateCharges(req, id)

  res.json(buildListParamsResponse(charges, req.query))
})

// Contract modifiers endpoint - GET /true-pay/contracts/:id/modifiers
app.get('/true-pay/contracts/:id/modifiers', async (req, res) => {
  await waitABit()
  const { id } = req.params
  const modifiers = generateModifiers(req, id)

  res.json(buildListParamsResponse(modifiers, req.query))
})

// Contract provisions endpoint - GET /true-pay/contracts/:id/provisions
app.get('/true-pay/contracts/:id/provisions', async (req, res) => {
  await waitABit()
  const { id } = req.params
  const provisions = generateProvisions(req, id)

  res.json(buildListParamsResponse(provisions, req.query))
})

// Contract details endpoint - GET /true-pay/contracts/:id
// Defined after other routes to prevent conflicts
app.get('/true-pay/contracts/:id', async (req, res) => {
  await waitABit()
  const { id } = req.params
  const db = loadDatabase(req)

  // Check if contracts exist in the database, if not generate them
  if (!db.contracts) {
    const count = Math.floor(Math.random() * (150 - 50 + 1)) + 50
    db.contracts = generateContracts(count, req)
    saveDatabase(req, db)
  }

  // Find the contract by ID
  const contract = db.contracts.find(c => c.id === id)

  if (!contract) {
    return res.status(404).json({
      error: `Contract with ID ${id} not found`
    })
  }

  // Return response matching ContractDetailsGetResponseSchema (ContractSchema)
  res.json(contract)
})

// Update contract - PUT /true-pay/contracts/:id
// Mirrors ContractsController.updateContract: merges the partial body onto the
// existing contract (ContractsPutRequestSchema fields are all optional).
app.put('/true-pay/contracts/:id', async (req, res) => {
  await waitABit()
  const { id } = req.params
  const db = loadDatabase(req)

  if (!db.contracts) {
    const count = Math.floor(Math.random() * (150 - 50 + 1)) + 50
    db.contracts = generateContracts(count, req)
    saveDatabase(req, db)
  }

  const contractIndex = db.contracts.findIndex(c => c.id === id)

  if (contractIndex === -1) {
    return res.status(404).json({
      error: `Contract with ID ${id} not found`
    })
  }

  const updatedContract = {
    ...db.contracts[contractIndex],
    ...req.body,
    id
  }

  db.contracts[contractIndex] = updatedContract
  saveDatabase(req, db)

  console.log(`[Mock API] Updated contract: ${updatedContract.contract_name} (ID: ${id})`)

  res.json(updatedContract)
})

// Activate contract - POST /true-pay/contracts/:id/activate
app.post('/true-pay/contracts/:id/activate', async (req, res) => {
  await waitABit()
  const { id } = req.params
  const db = loadDatabase(req)

  if (!db.contracts) {
    return res.status(404).json({
      error: `Contract with ID ${id} not found`
    })
  }

  const contract = db.contracts.find(c => c.id === id)

  if (!contract) {
    return res.status(404).json({
      error: `Contract with ID ${id} not found`
    })
  }

  // Update status to active
  contract.status = 'active'
  saveDatabase(req, db)

  res.json(contract)
})

// Deactivate contract - POST /true-pay/contracts/:id/deactivate
app.post('/true-pay/contracts/:id/deactivate', async (req, res) => {
  await waitABit()
  const { id } = req.params
  const db = loadDatabase(req)

  if (!db.contracts) {
    return res.status(404).json({
      error: `Contract with ID ${id} not found`
    })
  }

  const contract = db.contracts.find(c => c.id === id)

  if (!contract) {
    return res.status(404).json({
      error: `Contract with ID ${id} not found`
    })
  }

  // Update status to inactive
  contract.status = 'inactive'
  saveDatabase(req, db)

  res.json(contract)
})

// Agent-based contract upload endpoint
// POST /true-pay/contracts/:contractId/upload/agent
app.post('/true-pay/contracts/:contractId/upload/agent', async (req, res) => {
  await waitABit('short')
  const db = loadDatabase(req)
  const { contractId } = req.params

  // Find the contract
  const contract = db.contracts?.find(c => c.id === contractId)

  if (!contract) {
    res.status(404).json({ error: `Contract with ID ${contractId} not found` })
    return
  }

  // Generate a unique file ID (deterministic from contractId for progress tracking)
  const fileId = generateGuid()

  // Update contract status to 'uploading'
  contract.status = 'uploading'
  contract.updated_at = new Date().toISOString()
  saveDatabase(req, db)

  console.log(`[Mock API] Starting contract file upload via agent, contractId: ${contractId}, fileId: ${fileId}`)

  // Return 201 Created to indicate upload has started
  // Client will connect to SSE endpoint for progress tracking
  // Must match ContractUploadResponseSchema
  res.status(201).json({
    fileId,
    receivedBytes: 0,
    totalBytes: 2500000, // Simulated 2.5 MB file
    status: 'in_progress',
    uploadId: generateGuid()
  })
})

// SSE endpoint for real-time upload progress tracking
// Client opens this connection before starting the upload
app.get('/true-pay/contracts/:contractId/upload/progress', (req, res) => {
  const { contractId } = req.params
  const db = loadDatabase(req)

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no') // Disable nginx buffering

  // Send initial connection event
  res.write(`data: ${JSON.stringify({ type: 'connected', contractId })}\n\n`)

  // Generate fileId (in real implementation, this would be derived from contractId)
  const fileId = generateGuid()

  // Check if this should simulate an upload error
  const contract = db.contracts?.find(c => c.id === contractId)
  const contractNameLC = contract?.contract_name?.toLowerCase() || ''
  const shouldSimulateUploadError = contractNameLC.includes('upload') && contractNameLC.includes('error')
  const shouldSimulateProcessingError = contractNameLC.includes('processing') && contractNameLC.includes('error')

  // Simulate upload progress with realistic buffering
  const totalBytes = 2500000 // 2.5 MB
  let receivedBytes = 0
  const startTime = Date.now()
  const uploadDuration = 3000 // 3 seconds for upload

  let progressInterval = null
  let processingTimeout = null

  // Phase 1: Upload progress (uploading status)
  progressInterval = setInterval(() => {
    const elapsedTime = Date.now() - startTime

    // Calculate progress with some randomness for realism
    const baseProgress = Math.min(elapsedTime / uploadDuration, 1)
    const jitter = (Math.random() - 0.5) * 0.05 // +/- 5% jitter
    const progress = Math.max(0, Math.min(1, baseProgress + jitter))

    receivedBytes = Math.floor(progress * totalBytes)

    const progressData = {
      fileId,
      receivedBytes,
      totalBytes,
      status: 'uploading'
    }

    res.write(`data: ${JSON.stringify(progressData)}\n\n`)

    // When upload completes, send uploaded event and transition to processing
    if (receivedBytes >= totalBytes) {
      clearInterval(progressInterval)

      // Testing behavior: Simulate upload error
      if (shouldSimulateUploadError) {
        const errorData = {
          fileId,
          status: 'error',
          error: 'Upload failed - connection timeout (simulated for testing)'
        }
        res.write(`data: ${JSON.stringify(errorData)}\n\n`)

        // Update contract status to 'uploading-error'
        const contract = db.contracts?.find(c => c.id === contractId)
        if (contract) {
          contract.status = 'uploading-error'
          contract.updated_at = new Date().toISOString()
          saveDatabase(req, db)
          console.log(`[Mock API] Contract ${contractId} status: uploading -> uploading-error (simulated error)`)
        }

        res.end()
        return
      }

      // Send upload complete event
      const completeData = {
        fileId,
        size: totalBytes,
        status: 'uploaded',
        uploadedAt: new Date().toISOString()
      }
      res.write(`data: ${JSON.stringify(completeData)}\n\n`)

      // Update contract status to 'processing' in database
      const contract = db.contracts?.find(c => c.id === contractId)
      if (contract) {
        contract.status = 'processing'
        contract.updated_at = new Date().toISOString()
        saveDatabase(req, db)
        console.log(`[Mock API] Contract ${contractId} status: uploading -> processing`)
      }

      // Send processing status event immediately
      const processingData = {
        fileId,
        status: 'processing',
        message: 'Processing chargemaster file...'
      }
      res.write(`data: ${JSON.stringify(processingData)}\n\n`)

      // Phase 2: Processing phase (5 seconds)
      // In real implementation, the chargemaster workflow runs here
      // This should continue even if the SSE connection closes
      processingTimeout = setTimeout(() => {
        // Reload database to ensure we have the latest state
        const dbUpdated = loadDatabase(req)

        // Testing behavior: Simulate processing error
        const contractUpdated = dbUpdated.contracts?.find(c => c.id === contractId)
        if (shouldSimulateProcessingError) {
          if (contractUpdated) {
            contractUpdated.status = 'processing-error'
            contractUpdated.updated_at = new Date().toISOString()
            saveDatabase(req, dbUpdated)
            console.log(`[Mock API] Contract ${contractId} status: processing -> processing-error (simulated error)`)
          }

          // Send error status event if connection is still open
          if (!res.writableEnded) {
            const errorData = {
              fileId,
              status: 'error',
              error: 'Processing failed - unable to parse chargemaster file (simulated for testing)'
            }
            res.write(`data: ${JSON.stringify(errorData)}\n\n`)
            res.end()
          }
          return
        }

        // Update contract status to 'draft' when processing completes
        if (contractUpdated) {
          contractUpdated.status = 'draft'
          contractUpdated.updated_at = new Date().toISOString()
          saveDatabase(req, dbUpdated)
          console.log(`[Mock API] Contract ${contractId} status: processing -> draft (processing complete)`)
        }

        // Send draft status event if connection is still open
        if (!res.writableEnded) {
          const draftData = {
            fileId,
            status: 'draft',
            message: 'Processing complete, contract ready for review'
          }
          res.write(`data: ${JSON.stringify(draftData)}\n\n`)

          // Close SSE connection after sending draft status
          res.end()
        }
      }, 5000) // 5 seconds for processing
    }
  }, 200) // Update every 200ms for smooth progress

  // Cleanup on client disconnect
  // Don't clear processingTimeout - let it complete to update contract to draft
  req.on('close', () => {
    if (progressInterval) clearInterval(progressInterval)
    // Note: We intentionally DON'T clear processingTimeout here
    // so that the contract status can still be updated to 'draft'
    // even if the client closes the SSE connection early
    console.log(`[Mock API] SSE connection closed for contract ${contractId}, processing will continue in background`)
  })
})

// Contract template endpoint
app.get('/true-pay/contracts/template', async (req, res) => {
  await waitABit()

  // Generate a sample CSV template for contracts
  const csvTemplate = [
    'CPT Code,Modifier,Description,Charge Amount,Unit Type,Plan Type,Contract Type,Effective Date,End Date,Notes',
    '99213,,Office Visit Level 3,150.00,per_service,Commercial,Fee-for-Service,2024-01-01,2025-12-31,Standard office visit',
    '99214,,Office Visit Level 4,200.00,per_service,Commercial,Fee-for-Service,2024-01-01,2025-12-31,Comprehensive office visit',
    '99385,,Annual Wellness Visit,175.00,per_service,Medicare,Capitation,2024-01-01,2025-12-31,Preventive care',
    '36415,,Routine Venipuncture,25.00,per_service,All,Fee-for-Service,2024-01-01,2025-12-31,Blood draw',
    '80053,,Comprehensive Metabolic Panel,45.00,per_service,All,Fee-for-Service,2024-01-01,2025-12-31,Lab test',
    '93000,,Electrocardiogram,75.00,per_service,Commercial,Fee-for-Service,2024-01-01,2025-12-31,Diagnostic test',
    '90834,,Psychotherapy 45 minutes,125.00,per_service,All,Fee-for-Service,2024-01-01,2025-12-31,Mental health service',
    '97110,,Therapeutic Exercise,80.00,per_service,Commercial,Fee-for-Service,2024-01-01,2025-12-31,Physical therapy'
  ].join('\n')

  res.json({ template: csvTemplate })
})

// Scenarios management endpoints
app.get('/scenarios', async (req, res) => {
  await waitABit()
  const scenariosIndex = loadScenariosIndex()
  const config = loadConfig()
  const scenariosWithMetadata = Array.isArray(scenariosIndex.scenarios)
    ? scenariosIndex.scenarios.map(scenario => ({
        ...scenario,
        ...loadScenarioMetadataByFile(scenario.file)
      }))
    : []

  res.json({
    ...scenariosIndex,
    scenarios: scenariosWithMetadata,
    currentDefault: getDefaultScenario(),
    configuredDefault: config.defaultScenario,
    environmentOverride: process.env.SCENARIO || null,
    commandLineArg: scenarioArg || null,
    serverInfo: {
      port: port,
      mode: 'fake',
      uptime: process.uptime()
    }
  })
})

app.get('/scenarios/:scenarioId', async (req, res) => {
  await waitABit()
  const { scenarioId } = req.params
  const scenarioData = loadScenario(scenarioId)
  res.json({
    scenarioId,
    data: scenarioData,
    meta: {
      name: scenarioData.name,
      description: scenarioData.description,
      manualTest: isPlainObject(scenarioData.manualTest)
        ? scenarioData.manualTest
        : null
    }
  })
})

// Switch to a scenario temporarily (copy to db.json without changing config)
app.post('/scenarios/switch/:scenarioId', async (req, res) => {
  await waitABit()
  const { scenarioId } = req.params

  try {
    // Copy the scenario data to db.json
    const copySuccess = copyScenarioToDatabase(scenarioId)
    if (!copySuccess) {
      return res.status(500).json({
        success: false,
        message: `Failed to switch to scenario '${scenarioId}'`,
        error: 'Scenario data could not be copied'
      })
    }

    // Get current config to show what the default still is
    const config = loadConfig()

    res.json({
      success: true,
      message: `Switched to scenario: ${scenarioId} (data copied to db.json)`,
      currentScenario: scenarioId,
      defaultScenario: config.defaultScenario,
      note: 'This is a temporary switch - the default scenario setting was not changed'
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to switch scenario',
      error: error.message
    })
  }
})

// Set default scenario at runtime
app.post('/scenarios/default/:scenarioId', async (req, res) => {
  await waitABit()
  const { scenarioId } = req.params

  try {
    // First, copy the scenario data to db.json
    const copySuccess = copyScenarioToDatabase(scenarioId)
    if (!copySuccess) {
      return res.status(500).json({
        success: false,
        message: `Failed to copy scenario '${scenarioId}' to database`,
        error: 'Scenario data could not be copied'
      })
    }

    // Then update the config
    const config = loadConfig()
    const previousDefault = config.defaultScenario
    config.defaultScenario = scenarioId

    const configPath = path.join(__dirname, CONFIG_PATH)
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2))

    res.json({
      success: true,
      message: `Default scenario set to: ${scenarioId} and data copied to db.json`,
      previousDefault: previousDefault,
      newDefault: scenarioId,
      dataCopied: true
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update default scenario',
      error: error.message
    })
  }
})

// Reset to no default scenario (use original db.json)
app.delete('/scenarios/default', async (req, res) => {
  await waitABit()

  try {
    const config = loadConfig()
    const previousDefault = config.defaultScenario
    config.defaultScenario = null

    const configPath = path.join(__dirname, CONFIG_PATH)
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2))

    res.json({
      success: true,
      message: 'Default scenario reset (db.json remains as-is)',
      previousDefault: previousDefault,
      note: 'The current db.json file will continue to be used for all operations'
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to reset default scenario',
      error: error.message
    })
  }
})

// Create a new scenario
app.post('/scenarios/create', async (req, res) => {
  await waitABit()

  try {
    const { name, templateScenario, description } = req.body

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Scenario name is required',
        error: 'Invalid or missing name parameter'
      })
    }

    const scenarioName = name.trim()

    // Generate scenario ID from name (lowercase, replace spaces with hyphens)
    const scenarioId = scenarioName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

    if (!scenarioId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scenario name: must contain at least one alphanumeric character',
        error: 'Scenario name must contain alphanumeric characters'
      })
    }

    // Check if scenario ID already exists
    const scenariosIndex = loadScenariosIndex()
    const existingScenario = scenariosIndex.scenarios.find(s => s.id === scenarioId)
    if (existingScenario) {
      return res.status(409).json({
        success: false,
        message: `Scenario with ID '${scenarioId}' already exists`,
        error: 'Scenario already exists'
      })
    }

    let sourceData
    let sourceName

    if (templateScenario && templateScenario.trim().length > 0) {
      // Use existing scenario as template
      const templateScenarioObj = scenariosIndex.scenarios.find(s => s.id === templateScenario.trim())
      if (!templateScenarioObj) {
        return res.status(404).json({
          success: false,
          message: `Template scenario '${templateScenario}' not found`,
          error: 'Template scenario not found'
        })
      }

      const templatePath = path.join(__dirname, SCENARIOS_PATH, templateScenarioObj.file)
      if (!fs.existsSync(templatePath)) {
        return res.status(500).json({
          success: false,
          message: `Template scenario file '${templateScenarioObj.file}' not found`,
          error: 'Template scenario file missing'
        })
      }

      sourceData = JSON.parse(fs.readFileSync(templatePath))
      sourceName = `template scenario '${templateScenario}'`
    } else {
      // Use current db.json as template
      const dbPath = path.join(__dirname, 'db.json')
      if (!fs.existsSync(dbPath)) {
        return res.status(500).json({
          success: false,
          message: 'db.json not found. Please switch to a scenario first or specify a template scenario.',
          error: 'No source data available'
        })
      }

      sourceData = JSON.parse(fs.readFileSync(dbPath))
      sourceName = 'current db.json'
    }

    // Update the scenario metadata
    sourceData.name = scenarioName
    sourceData.description = description && description.trim().length > 0
      ? description.trim()
      : `Custom scenario created from ${sourceName}`

    // Create new scenario file
    const scenarioFileName = `${scenarioId}.json`
    const scenarioFilePath = path.join(__dirname, SCENARIOS_PATH, scenarioFileName)
    fs.writeFileSync(scenarioFilePath, JSON.stringify(sourceData, null, 2))

    // Add to scenarios index
    const newScenarioEntry = {
      id: scenarioId,
      file: scenarioFileName,
      name: scenarioName,
      description: sourceData.description,
      useCase: 'Custom testing scenario'
    }

    scenariosIndex.scenarios.push(newScenarioEntry)
    const scenariosIndexPath = path.join(__dirname, SCENARIOS_PATH, 'index.json')
    fs.writeFileSync(scenariosIndexPath, JSON.stringify(scenariosIndex, null, 2))

    res.json({
      success: true,
      message: `Successfully created scenario: ${scenarioName}`,
      scenario: {
        id: scenarioId,
        name: scenarioName,
        file: scenarioFileName,
        description: sourceData.description,
        source: sourceName
      }
    })

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create scenario',
      error: error.message
    })
  }
})

// Delete a scenario
app.delete('/scenarios/:scenarioId', async (req, res) => {
  await waitABit()

  try {
    const { scenarioId } = req.params

    if (!scenarioId || typeof scenarioId !== 'string' || scenarioId.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Scenario ID is required',
        error: 'Invalid or missing scenarioId parameter'
      })
    }

    // Load scenarios index
    const scenariosIndex = loadScenariosIndex()
    const scenarioToDelete = scenariosIndex.scenarios.find(s => s.id === scenarioId)

    if (!scenarioToDelete) {
      return res.status(404).json({
        success: false,
        message: `Scenario '${scenarioId}' not found`,
        error: 'Scenario not found'
      })
    }

    // Check if this is the current active scenario
    if (scenariosIndex.currentDefault === scenarioId) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete active scenario '${scenarioId}'. Please switch to another scenario first.`,
        error: 'Cannot delete active scenario'
      })
    }

    // Check if this is the configured default scenario
    if (scenariosIndex.configuredDefault === scenarioId) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete configured default scenario '${scenarioId}'. Please set another scenario as default first.`,
        error: 'Cannot delete default scenario'
      })
    }

    // Delete the scenario file
    const scenarioFilePath = path.join(__dirname, SCENARIOS_PATH, scenarioToDelete.file)
    if (fs.existsSync(scenarioFilePath)) {
      fs.unlinkSync(scenarioFilePath)
    }

    // Remove from scenarios index
    scenariosIndex.scenarios = scenariosIndex.scenarios.filter(s => s.id !== scenarioId)
    const scenariosIndexPath = path.join(__dirname, SCENARIOS_PATH, 'index.json')
    fs.writeFileSync(scenariosIndexPath, JSON.stringify(scenariosIndex, null, 2))

    res.json({
      success: true,
      message: `Successfully deleted scenario: ${scenarioToDelete.name}`,
      deletedScenario: {
        id: scenarioId,
        name: scenarioToDelete.name,
        file: scenarioToDelete.file
      }
    })

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete scenario',
      error: error.message
    })
  }
})

// Multi-connection organization update - PUT /organizations/multiconnection/:organizationId
// Must be registered before PUT /organizations/:organizationId to avoid route shadowing
app.put('/organizations/multiconnection/:organizationId', async (req, res) => {
  await waitABit()
  const { organizationId } = req.params
  const updateData = req.body
  const db = loadDatabase(req)

  if (!updateData || typeof updateData !== 'object') {
    return res.status(400).json({ error: 'Invalid request body' })
  }
  if (!db.organizations_all || !Array.isArray(db.organizations_all)) {
    return res.status(404).json({ error: 'No organizations found in database' })
  }

  // Same shape rules as OrganizationUpdateRequestSchemaWithMultipleConnections, so a
  // payload fake mode accepts is one the real middleware would accept too.
  if (Array.isArray(updateData.connections)) {
    const connectionTypeCounts = updateData.connections.reduce((counts, connection) => {
      counts[connection?.type] = (counts[connection?.type] || 0) + 1
      return counts
    }, {})

    if (updateData.connections.length === 0) {
      return res.status(400).json({ error: 'At least one connection is required' })
    }
    if (updateData.connections.length > 2) {
      return res.status(400).json({ error: 'Maximum of 2 connections allowed' })
    }
    if ((connectionTypeCounts.sql || 0) > 1 || (connectionTypeCounts.smb || 0) > 1) {
      return res
        .status(400)
        .json({ error: 'Maximum of 1 SQL connection and 1 SMB connection allowed' })
    }
  }

  const orgIndex = db.organizations_all.findIndex(org => org.id === organizationId)
  if (orgIndex === -1) {
    return res.status(404).json({ error: `Organization '${organizationId}' not found` })
  }

  const existingOrg = db.organizations_all[orgIndex]

  // If connections array is provided, apply each entry the way
  // OrganizationsController.updateOrganizationWithMultipleConnections does, so
  // fake mode exercises the same contract the middleware enforces:
  //  - an entry's own id wins when the organization already references it,
  //    otherwise the entry binds to the connection_ids slot at its index;
  //  - an entry whose credentials cannot be resolved is skipped (the stored
  //    connection at that slot, if any, is preserved untouched);
  //  - anything else is updated in place, or created when the slot is empty or
  //    references a connection record that no longer exists (orphan repair).
  let updatedConnections = existingOrg.connections
  let updatedConnectionIds = existingOrg.connection_ids
  if (updateData.connections && Array.isArray(updateData.connections)) {
    const existingConns = existingOrg.connections || []
    const existingConnectionsById = new Map(existingConns.map(c => [c.id, c]))
    const existingConnectionIds = Array.isArray(existingOrg.connection_ids)
      ? existingOrg.connection_ids
      : existingConns.map(c => c.id).filter(Boolean)
    const now = new Date().toISOString()

    updatedConnections = []
    updateData.connections.forEach((update, index) => {
      const resolvedId =
        update.id && existingConnectionIds.includes(update.id)
          ? update.id
          : existingConnectionIds[index]
      const existingConnection = resolvedId
        ? existingConnectionsById.get(resolvedId)
        : undefined

      if (!connectionUpdateHasCredentials(update, existingConnection)) {
        // Nothing to write. Keep whatever is already stored in this slot.
        if (existingConnection) {
          updatedConnections.push(existingConnection)
        }
        return
      }

      if (existingConnection) {
        updatedConnections.push({
          ...existingConnection,
          ...update,
          id: existingConnection.id,
          updated_at: now
        })
        return
      }

      // Empty or orphaned slot — the connection record is created here.
      updatedConnections.push({
        ...update,
        id: `conn-${generateGuid()}`,
        type: update.type || update.config?.type || 'sql',
        frequency: update.frequency || existingOrg.frequency || 'daily',
        updated_at: now
      })
    })

    updatedConnectionIds = updatedConnections.map(c => c.id).filter(Boolean)
  }

  // Keep legacy 'connection' (singular) in sync with its counterpart in the
  // updated connections array. OrganizationEntity prefers this field over
  // connections[0], so stale data here would shadow the merged update.
  const updatedLegacyConnection =
    existingOrg.connection && updatedConnections
      ? updatedConnections.find(c => c.id === existingOrg.connection?.id) ?? existingOrg.connection
      : existingOrg.connection

  const updatedOrg = {
    ...existingOrg,
    name: updateData.name !== undefined ? updateData.name : existingOrg.name,
    description: updateData.description !== undefined ? updateData.description : existingOrg.description,
    ehr_vendor_id: updateData.ehr_vendor_id !== undefined ? updateData.ehr_vendor_id : existingOrg.ehr_vendor_id,
    administrators: updateData.administrators !== undefined ? updateData.administrators : existingOrg.administrators,
    notes: updateData.notes !== undefined ? updateData.notes : existingOrg.notes,
    frequency: updateData.frequency !== undefined ? updateData.frequency : existingOrg.frequency,
    connection: updatedLegacyConnection,
    connections: updatedConnections,
    connection_ids: updatedConnectionIds,
    updated_at: new Date().toISOString()
  }

  db.organizations_all[orgIndex] = updatedOrg
  syncOrganizationHealthState(db)
  const syncedOrg = db.organizations_all[orgIndex]
  saveDatabase(req, db)

  res.json(syncedOrg)
})

// Update an organization by ID
app.put('/organizations/:organizationId', async (req, res) => {
  await waitABit()
  const { organizationId } = req.params
  const updateData = req.body
  const db = loadDatabase(req)

  // Validate request body
  if (!updateData || typeof updateData !== 'object') {
    return res.status(400).json({
      error: 'Invalid request body'
    })
  }

  // Validate required fields
  if (updateData.name && updateData.name.trim().length === 0) {
    return res.status(400).json({
      error: 'Error while updating organization: Name is required'
    })
  }

  if (updateData.administrators && (!Array.isArray(updateData.administrators) || updateData.administrators.length === 0)) {
    return res.status(400).json({
      error: 'Error while updating organization: At least one administrator is required'
    })
  }

  if (!db.organizations_all || !Array.isArray(db.organizations_all)) {
    return res.status(404).json({
      error: `No organizations found in database`
    })
  }

  const orgIndex = db.organizations_all.findIndex(org => org.id === organizationId)
  if (orgIndex === -1) {
    return res.status(404).json({
      error: `Organization '${organizationId}' not found`
    })
  }

  // Update the organization with the new data
  const existingOrg = db.organizations_all[orgIndex]
  const updatedOrg = {
    ...existingOrg,
    name: updateData.name !== undefined ? updateData.name : existingOrg.name,
    description: updateData.description !== undefined ? updateData.description : existingOrg.description,
    ehr_vendor_id: updateData.ehr_vendor_id !== undefined ? updateData.ehr_vendor_id : existingOrg.ehr_vendor_id,
    administrators: updateData.administrators !== undefined ? updateData.administrators : existingOrg.administrators,
    notes: updateData.notes !== undefined ? updateData.notes : existingOrg.notes,
    frequency: updateData.frequency !== undefined ? updateData.frequency : existingOrg.frequency,
    frequency_start_time: updateData.frequency_start_time !== undefined ? updateData.frequency_start_time : existingOrg.frequency_start_time,
    updated_at: new Date().toISOString()
  }

  db.organizations_all[orgIndex] = updatedOrg
  syncOrganizationHealthState(db)
  const syncedOrg = db.organizations_all[orgIndex]
  saveDatabase(req, db)

  res.json(syncedOrg)
})

// Delete an organization by ID
app.delete('/organizations/:organizationId', async (req, res) => {
  await waitABit()
  const { organizationId } = req.params
  const db = loadDatabase(req)

  if (!db.organizations_all || !Array.isArray(db.organizations_all)) {
    return res.status(404).json({
      success: false,
      message: `No organizations found in database`,
      error: 'Not found'
    })
  }

  const orgIndex = db.organizations_all.findIndex(org => org.id === organizationId)
  if (orgIndex === -1) {
    return res.status(404).json({
      success: false,
      message: `Organization '${organizationId}' not found`,
      error: 'Not found'
    })
  }

  const deletedOrg = db.organizations_all.splice(orgIndex, 1)[0]
  syncOrganizationHealthState(db)
  saveDatabase(req, db)
  res.json({
    success: true,
    message: `Organization '${organizationId}' deleted successfully`,
    deletedOrganization: deletedOrg
  })
})

// Serve the main landing page
app.get('/', (req, res) => {
  const indexPath = path.join(__dirname, 'index.html')
  res.sendFile(indexPath)
})

// Serve the test scenarios page
app.get('/test-scenarios', (req, res) => {
  const testPagePath = path.join(__dirname, 'test-scenarios.html')
  res.sendFile(testPagePath)
})

// Serve README content as HTML
app.get('/readme', async (req, res) => {
  await waitABit()
  try {
    const readmePath = path.join(__dirname, 'README.md')
    if (fs.existsSync(readmePath)) {
      const readmeContent = fs.readFileSync(readmePath, 'utf8')
      // Simple markdown to HTML conversion for basic formatting
      const htmlContent = markdownToHtml(readmeContent)
      res.send(htmlContent)
    } else {
      res.status(404).json({ error: 'README not found' })
    }
  } catch (error) {
    res.status(500).json({ error: 'Error reading README file' })
  }
})

/**
 * Simple markdown to HTML converter for basic formatting
 * @private
 */
function markdownToHtml(markdown) {
  return markdown
    // Headers
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    // Code blocks
    .replace(/```bash\n([\s\S]*?)\n```/g, '<pre><code>$1</code></pre>')
    .replace(/```json\n([\s\S]*?)\n```/g, '<pre><code>$1</code></pre>')
    .replace(/```javascript\n([\s\S]*?)\n```/g, '<pre><code>$1</code></pre>')
    .replace(/```\n([\s\S]*?)\n```/g, '<pre><code>$1</code></pre>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // Bold
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    // Line breaks
    .replace(/\n/g, '<br>')
}

app.get('/configuration_sub_menu', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  res.json(db['configurationSubMenu'])
})
app.get('/auth/microsoft', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const config = db?.microsoft?.config ?? {}
  const savedConfig = db?.microsoft?.savedConfig ?? {}
  const result = { ...config, ...savedConfig }
  res.json(result)
})
app.put('/auth/microsoft', async (req, res) => {
  await waitABit()
  const settings = req.body
  const db = loadDatabase(req)
  db.microsoft.savedConfig = settings
  saveDatabase(req, db)
  res.json(db.microsoft.savedConfig)
})
app.get('/entra/grant-access', async (req, res) => {
  const db = loadDatabase(req)
  const response = db.microsoft.grantAccess
  res.json(response)
})

app.post('/auth/request-magic-link', (req, res) => {
  const db = loadDatabase(req)
  const { email } = req.body
  const response = db.magicLinkConfig.requestEmail
  response.message = response.message.replace('(email)', email)
  res.json(response)
})
app.get('/auth/verify-magic-link', (req, res) => {
  // reference: https://ailevate.atlassian.net/wiki/spaces/eng/pages/180617278/Authentication
  const errorParam = (req?.query?.code === '555555' && 'email_invalid_code')
    || (req.query.code === '123456' && 'email_expired_code')
    || null
  if (errorParam) {
    const redirectUrl = `/login/return?error=${errorParam}`
    res.redirect(redirectUrl)
    return
  }
  const db = loadDatabase(req)
  const response = db.magicLinkConfig.verifyToken
  res.json(response)
})
app.post('/internal/auth/login', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const email = String(req.body?.email || '').trim().toLowerCase()
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (!emailRegex.test(email)) {
    return res.status(400).json({
      success: false,
      error: 'invalid_email_format'
    })
  }

  const deniedEmails = Array.isArray(db?.internalAuth?.deniedEmails)
    ? db.internalAuth.deniedEmails
        .filter(value => typeof value === 'string')
        .map(value => value.trim().toLowerCase())
    : []

  const deniedDomains = Array.isArray(db?.internalAuth?.deniedDomains)
    ? db.internalAuth.deniedDomains
        .filter(value => typeof value === 'string')
        .map(value => value.trim().toLowerCase())
    : []

  const denyByConfiguredEmail = deniedEmails.includes(email)
  const denyByConfiguredDomain = deniedDomains.some(
    domain => domain && email.endsWith(`@${domain}`)
  )
  const denyByConveniencePattern = email.includes('denied')

  if (
    denyByConfiguredEmail ||
    denyByConfiguredDomain ||
    denyByConveniencePattern
  ) {
    return res.status(403).json({
      success: false,
      error: 'access_denied'
    })
  }

  const defaultRoles = Array.isArray(db?.internalAuth?.defaultRoles)
    ? db.internalAuth.defaultRoles.filter(value => typeof value === 'string')
    : ['role_admin']

  const existingUser =
    db?.profile?.user && typeof db.profile.user === 'object'
      ? db.profile.user
      : {}
  const now = new Date().toISOString()

  db.profile = {
    ...(db?.profile && typeof db.profile === 'object' ? db.profile : {}),
    user: {
      ...existingUser,
      name:
        typeof existingUser.name === 'string' && existingUser.name
          ? existingUser.name
          : 'Internal User',
      email,
      active:
        typeof existingUser.active === 'boolean' ? existingUser.active : true,
      roles: defaultRoles.length > 0 ? defaultRoles : ['role_admin'],
      groups: Array.isArray(existingUser.groups)
        ? existingUser.groups
        : ['Internal Users'],
      createdAt:
        typeof existingUser.createdAt === 'string'
          ? existingUser.createdAt
          : now,
      lastSignIn: now,
      authTypes: ['INTERNAL']
    }
  }

  saveDatabase(req, db)

  return res.json({
    success: true,
    message: 'Internal login successful'
  })
})
app.get('/auth/email', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const defaultMagicLinkConfig = {
    name: 'Test Magic Link',
    description: 'Fallback fake magic link setting',
    active: true,
    type: 'magiclink',
    protocol: 'Ailevate',
    signupEnabled: true,
    activateNewAccount: false,
    linkExpiryTime: 3600,
    emailSubject: '',
    defaultRoleId: '',
    sortId: 2
  }

  const defaultMagicLinkSavedConfig = {
    signup_enabled: true,
    activate_new_account: false,
    link_expiry_time: 300,
    email_subject: 'Login to Revenue Recovery',
    default_role_id: 'role_contributor'
  }

  const config = db?.magicLink?.config ?? defaultMagicLinkConfig
  const savedConfig = db?.magicLink?.savedConfig ?? defaultMagicLinkSavedConfig

  res.json({ ...config, ...savedConfig })
})
app.put('/auth/email', async (req, res) => {
  await waitABit()
  const settings = req.body
  const db = loadDatabase(req)
  if (!db.magicLink) {
    db.magicLink = {
      config: {},
      savedConfig: {},
      requestEmail: {
        success: true,
        message: 'Magic link requested for (email)'
      },
      verifyToken: {
        success: true
      }
    }
  }
  db.magicLink.savedConfig = settings
  saveDatabase(req, db)
  res.json(db.magicLink.savedConfig)
})

app.get('/security/config', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  res.json(db.securitySettings)
})

app.post('/security/config', async (req, res) => {
  await waitABit()
  const { config } = req.body

  if (!config) {
    return res.status(400).json({
      success: false,
      error: 'Config is required'
    })
  }

  const db = loadDatabase(req)

  // Update the security settings with the new config
  db.securitySettings.properties = config

  // Save the updated database
  saveDatabase(req, db)

  res.json({
    success: true,
    message: 'Security settings updated successfully'
  })
})

// Denial Code endpoint - handles bar chart data
app.post('/kpi/denial_code', async (req, res) => {
  await waitABit()

  const db = loadDatabase(req)
  const kpiData = db.kpiData || {}
  const body = req.body

  // Check if groupBy is requested
  if (body?.series?.groupBy === 'payer') {
    // Return grouped data by payer
    if (kpiData.denial_code_by_payer) {
      return res.json(kpiData.denial_code_by_payer)
    }

    // Return empty grouped structure
    return res.json({
      chartData: {
        data: []
      }
    })
  }

  // Return non-grouped denial code data
  if (kpiData.denial_code) {
    return res.json(kpiData.denial_code)
  }

  // Return empty simple structure
  return res.json({
    chartData: {
      data: []
    }
  })
})

// Denied Claims Expanded endpoint - handles time series by top 5 payers
app.post('/kpi/denied_claims_expanded', async (req, res) => {
  await waitABit()

  const db = loadDatabase(req)
  const kpiData = db.kpiData || {}

  // Check if we should use dynamic generation based on date range in request
  const dateRange = req.body?.dateRange
  const dateFrom = dateRange?.start
  const dateTo = dateRange?.end

  console.log('🔍 Fake API: denied_claims_expanded request', { dateFrom, dateTo, body: req.body })

  const getDateRangeBucketType = (daysDiff, bucketCount) => {
    if (daysDiff >= 365) return 'FULL_YEAR'
    if (daysDiff >= 90) return 'QUARTER'
    if (daysDiff >= 28) return 'FULL_MONTH'
    if (bucketCount === 6) return 'SIX_BUCKETS'
    if (bucketCount === 5) return 'FIVE_BUCKETS'
    return 'DAILY'
  }

  const normalizeDeniedClaimsExpandedResponse = (
    chartData,
    startDate,
    endDate,
    intervalDays
  ) => {
    const sourceData = Array.isArray(chartData?.data) ? chartData.data : []
    const rangeStart = startDate ? new Date(startDate) : new Date()
    const rangeEnd = endDate ? new Date(endDate) : new Date(rangeStart)
    const safeIntervalDays = Math.max(intervalDays || 1, 1)

    const normalizedData = sourceData.map((bucket, index) => {
      const bucketStartDate =
        bucket?.bucketLabelStartDate ||
        bucket?.bucketLabel ||
        new Date(
          rangeStart.getTime() + index * safeIntervalDays * 24 * 60 * 60 * 1000
        ).toISOString()

      const bucketStart = new Date(bucketStartDate)
      const bucketEndDate =
        bucket?.bucketLabelEndDate ||
        new Date(
          bucketStart.getTime() + (safeIntervalDays - 1) * 24 * 60 * 60 * 1000
        ).toISOString()

      return {
        bucketLabel: bucket?.bucketLabel || bucketStartDate,
        bucketLabelStartDate: bucketStartDate,
        bucketLabelEndDate: bucketEndDate,
        data: Array.isArray(bucket?.data) ? bucket.data : []
      }
    })

    const daysDiff = Math.max(
      1,
      Math.ceil((rangeEnd - rangeStart) / (1000 * 60 * 60 * 24))
    )

    return {
      chartData: {
        dateRangeBucketType: getDateRangeBucketType(daysDiff, normalizedData.length),
        data: normalizedData
      }
    }
  }

  // Helper function to generate denied claims data for a date range
  const generateDeniedClaimsData = (startDate, endDate, intervalDays) => {
    const payers = ['United Healthcare', 'Cigna', 'Aetna', 'Blue Cross', 'Medicare']
    const data = []

    let currentDate = new Date(startDate)
    const end = new Date(endDate)

    while (currentDate < end) {
      const bucketData = {
        bucketLabel: currentDate.toISOString(),
        bucketLabelStartDate: currentDate.toISOString(),
        bucketLabelEndDate: new Date(
          currentDate.getTime() + (intervalDays - 1) * 24 * 60 * 60 * 1000
        ).toISOString(),
        data: payers.map(payer => ({
          payer: payer,
          amount: Math.floor(Math.random() * 20000) + 20000, // Random amount between 20k-40k
          deniedClaims: Math.floor(Math.random() * 80) + 80 // Random count between 80-160
        }))
      }
      data.push(bucketData)

      // Move to next interval
      currentDate.setDate(currentDate.getDate() + intervalDays)
    }

    return data
  }

  // If date range is provided, generate data dynamically
  if (dateFrom && dateTo) {
    const start = new Date(dateFrom)
    const end = new Date(dateTo)
    const daysDiff = Math.ceil((end - start) / (1000 * 60 * 60 * 24))

    console.log('📊 Fake API: Generating data for', { daysDiff, start, end })

    let intervalDays
    if (daysDiff >= 300) {
      // Year or more - quarterly buckets (roughly 90 days)
      intervalDays = 90
    } else if (daysDiff >= 60) {
      // 2+ months - monthly buckets (30 days)
      intervalDays = 30
    } else if (daysDiff >= 20) {
      // 3+ weeks - weekly buckets (7 days)
      intervalDays = 7
    } else {
      // Short range - daily buckets (1 day)
      intervalDays = 1
    }

    console.log('📊 Fake API: Using interval', intervalDays, 'days')

    const generatedData = generateDeniedClaimsData(start, end, intervalDays)

    console.log('📊 Fake API: Generated', generatedData.length, 'buckets')

    return res.json(
      normalizeDeniedClaimsExpandedResponse(
        { data: generatedData },
        start,
        end,
        intervalDays
      )
    )
  }

  // Return denied claims expanded data from scenario
  if (kpiData.denied_claims_expanded) {
    console.log('📊 Fake API: Using scenario data')

    const start = dateFrom ? new Date(dateFrom) : new Date()
    const end = dateTo ? new Date(dateTo) : new Date(start)
    const daysDiff = Math.max(
      1,
      Math.ceil((end - start) / (1000 * 60 * 60 * 24))
    )

    const intervalDays = Math.max(
      1,
      Math.floor(daysDiff / Math.max(1, kpiData.denied_claims_expanded?.chartData?.data?.length || 1))
    )

    return res.json(
      normalizeDeniedClaimsExpandedResponse(
        kpiData.denied_claims_expanded.chartData,
        start,
        end,
        intervalDays
      )
    )
  }

  // Return empty structure
  console.log('📊 Fake API: No data available')
  return res.json(
    normalizeDeniedClaimsExpandedResponse(
      { data: [] },
      dateFrom ? new Date(dateFrom) : new Date(),
      dateTo ? new Date(dateTo) : (dateFrom ? new Date(dateFrom) : new Date()),
      1
    )
  )
})

let welcomeMessageTypeIndex = -1
app.post('/kpi/:kpi', async (req, res) => {
  await waitABit()
  //get the kpi from the request
  const kpi = req.params.kpi
  //console.log('/kpi/:kpi kpi:', kpi);
  if (kpi === '__proto__' || kpi === 'constructor' || kpi === 'prototype') {
    return res.status(400).json({
      status: 400,
      message: 'Invalid KPI parameter'
    })
  }

  // Load scenario-based data
  const db = loadDatabase(req)
  const kpiData = db.kpiData || {}

  //special keys:
  if(kpi === 'welcome') {
    const normalizeWelcomePayload = payload => {
      if (!payload || typeof payload !== 'object') return payload

      const potentialRevenue = payload?.data?.potentialRevenue
      if (!potentialRevenue || typeof potentialRevenue !== 'object') {
        return payload
      }

      if (
        !potentialRevenue.selectedDateRangeAmount
        && potentialRevenue.lastMonthAmount
      ) {
        return {
          ...payload,
          data: {
            ...payload.data,
            potentialRevenue: {
              ...potentialRevenue,
              selectedDateRangeAmount: potentialRevenue.lastMonthAmount
            }
          }
        }
      }

      return payload
    }

    // Use scenario-specific welcome data if available, otherwise generate
    if (kpiData.welcome) {
      return res.json(normalizeWelcomePayload(kpiData.welcome))
    }

    // Fallback to original random generation for backward compatibility
    const WELCOME_MESSAGE_TYPES = ['no_ehr_connection', 'highest_claim', 'services_denial', 'highest_service', 'high_confidence_claims']
    welcomeMessageTypeIndex++
    if (welcomeMessageTypeIndex > WELCOME_MESSAGE_TYPES.length - 1) {
      welcomeMessageTypeIndex = 0
    }
    const welcomeMessageType = WELCOME_MESSAGE_TYPES[welcomeMessageTypeIndex]
    const testWelcomeMessageNoData = false

    // Helper function to generate date ranges for potential revenue
    function generatePotentialRevenueData() {
      const lastMonth = new Date()
      lastMonth.setMonth(lastMonth.getMonth() - 1)
      lastMonth.setDate(1)
      const lastDayOfLastMonth = new Date(lastMonth.getFullYear(), lastMonth.getMonth() + 1, 0)

      const lastYear = new Date()
      lastYear.setFullYear(lastYear.getFullYear() - 1)
      lastYear.setDate(1)
      lastYear.setMonth(0)
      const endOfLastYear = new Date(lastYear.getFullYear(), 11, 31)

      return {
        selectedDateRangeAmount: {
          dateRange: {
            start: lastMonth.toISOString().split('T')[0],
            end: lastDayOfLastMonth.toISOString().split('T')[0]
          },
          amount: Math.floor(Math.random() * 500000) + 50000 // 50k to 550k
        },
        lastYearAmount: {
          dateRange: {
            start: lastYear.toISOString().split('T')[0],
            end: endOfLastYear.toISOString().split('T')[0]
          },
          amount: Math.floor(Math.random() * 5000000) + 500000 // 500k to 5.5M
        }
      }
    }

    // Generate response based on message type
    switch(welcomeMessageType) {
      case 'no_ehr_connection':
        return res.json({
          messageType: welcomeMessageType,
          data: {}
        })

      case 'highest_claim':
        return res.json({
          messageType: welcomeMessageType,
          data: {
            highestClaim: testWelcomeMessageNoData ? null : {
              claimId: generateGuid(),
              claimAmount: Math.floor(Math.random() * 1000000) + 100000 // 100k to 1.1M
            },
            potentialRevenue: generatePotentialRevenueData()
          }
        })

      case 'services_denial':
        return res.json({
          messageType: welcomeMessageType,
          data: {
            mostDeniedService: testWelcomeMessageNoData ? null : {
              serviceCode: ['99213', '99214', '99215', '99202', '99203'][Math.floor(Math.random() * 5)],
              count: Math.floor(Math.random() * 50) + 10 // 10 to 59 denials
            },
            potentialRevenue: generatePotentialRevenueData()
          }
        })

      case 'highest_service':
        return res.json({
          messageType: welcomeMessageType,
          data: {
            highestService: testWelcomeMessageNoData ? null : {
              claimId: generateGuid(),
              procedureCode: ['99213', '99214', '99215', '99381', '99385'][Math.floor(Math.random() * 5)],
              potentialAmount: Math.floor(Math.random() * 800000) + 200000 // 200k to 1M
            },
            potentialRevenue: generatePotentialRevenueData()
          }
        })

      case 'high_confidence_claims':
        return res.json({
          messageType: welcomeMessageType,
          data: {
            potentialRevenue: generatePotentialRevenueData(),
            count: testWelcomeMessageNoData ? 0 : Math.floor(Math.random() * 1000) + 1 // 1 to 1000
          }
        })

      default:
        return res.json({
          messageType: welcomeMessageType,
          data: {}
        })
    }
  }

  // Supported KPI keys
  const KPI_KEYS = [
    'total_revenue',
    'potential_revenue',
    'denied_claims',
    'claim_value',
    'revenue_recollection_rate',
    'accounts_receivable',
    'write_off_ratio'
  ]

  // Validate KPI key
  if (!KPI_KEYS.includes(kpi)) {
    return res.status(400).json({
      status: 400,
      message: `Invalid KPI: ${kpi}. Supported KPIs: ${KPI_KEYS.join(', ')}`
    })
  }

  // Check if scenario has specific data for this KPI
  if (kpiData[kpi]) {
    const scenarioKpiData = kpiData[kpi]

    // Process the request with scenario data as base
    const body = req.body
    const response = { ...scenarioKpiData }


    // Add chart data if series is requested and not already present
    if (body.series && !response.chartData) {
      response.chartData = generateChartDataFromScenario(kpi, response.currentValue, body)
    }
    // Add comparison value if requested and not already present
    if (body.comparison && !response.comparisonValue && response.currentValue) {
      // Generate a variation of the current value for comparison (up to 50% variance)
      const currentVal = response.currentValue.value
      const variation = currentVal * (0.5 + Math.random() * 1.0) // ±50% variation
      response.comparisonValue = {
        unit: response.currentValue.unit,
        value: Math.floor(variation)
      }
    }

    return res.json(response)
  }

  // Fallback to original random generation for scenarios without KPI data
  //get the request body (a json object)
  const body = req.body

  // Helper functions for scenario-based data generation, mutates currentValue
  function generateChartDataFromScenario(kpi, currentValue, body) {
    console.log('generateChartDataFromScenario kpi:', kpi, 'currentValue:', currentValue, 'body:', body)
    if (!currentValue) return { data: [] }
    const data = []
    const startDate = new Date(body.dateRange.start)
    const endDate = new Date(body.dateRange.end)
    const timeDiff = endDate.getTime() - startDate.getTime()
    const dayDiff = Math.ceil(timeDiff / (1000 * 3600 * 24))

    // Use the actual number of days in the date range (one tick per day)
    const actualLength = dayDiff + 1
    console.log('actualLength', actualLength)
    const baseValue = currentValue.value

    for (let i = 0; i < actualLength; i++) {
      // Generate one data point per day
      const date = new Date(startDate.getTime() + (i * 24 * 60 * 60 * 1000))
      // Generate values around the current value with some variation
      const variation = baseValue * (0.7 + Math.random() * 0.6) // ±30% variation
      data.push({
        key: date.toISOString().split('T')[0], // YYYY-MM-DD format
        value: Math.floor(variation)
      })
    }

    // Check if groupBy is requested for ChartDataGroupBySchema format
    if (body?.series?.groupBy === 'payer') {
      // Comprehensive list of realistic insurance payers with varying name lengths
      const allPayers = [
        'Aetna', 'Anthem Blue Cross Blue Shield', 'Blue Cross Blue Shield', 'Cigna Healthcare',
        'Humana', 'UnitedHealthcare', 'Kaiser Permanente', 'Molina Healthcare',
        'Centene Corporation', 'WellCare Health Plans', 'Independence Blue Cross',
        'Health Net', 'AmeriHealth', 'Highmark', 'CareFirst BlueCross BlueShield',
        'Florida Blue', 'Horizon Blue Cross Blue Shield of New Jersey',
        'Blue Cross Blue Shield of Michigan', 'Priority Health', 'Oscar Health',
        'Bright Health', 'Friday Health Plans', 'Ambetter', 'Celtic Insurance',
        'Simply Healthcare Plans', 'Sunshine Health', 'Devoted Health',
        'Clover Health', 'Alignment Healthcare', 'Medicare', 'Medicaid',
        'TRICARE', 'Veterans Affairs', 'Coventry Health Care', 'HealthPartners',
        'Group Health Cooperative', 'SelectHealth', 'Rocky Mountain Health Plans',
        'Presbyterian Health Plan', 'Blue Cross Blue Shield of North Carolina',
        'Excellus BlueCross BlueShield'
      ]

      // Randomly select between 5-15 payers for variety
      const numPayers = Math.floor(Math.random() * 11) + 5 // 5-15 payers
      const selectedPayers = [...allPayers].sort(() => Math.random() - 0.5).slice(0, numPayers)

      // Final randomization of the selected payers order
      selectedPayers.sort(() => Math.random() - 0.5)

      const byPayerData = {
        data: selectedPayers.map(payer => ({
          label: payer,
          currentValue: {
            unit: currentValue.unit,
            value: Math.floor(baseValue * (0.5 + Math.random() * 1.0))
          },
          data: data.map(point => ({
            key: point.key,
            value: Math.floor(point.value * (0.5 + Math.random() * 1.0)),
            count: Math.floor(Math.random() * 50) + 1
          }))
        }))
      }
      let grandTotal = 0
      let grandCountTotal = 0
      //make this more realistic by adding all the numbers and updating the current value
      byPayerData.data.forEach(series => {
        const total = series.data.reduce((sum, point) => sum + point.value, 0)
        const countTotal = series.data.reduce((sum, point) => sum + point.count, 0)
        series.currentValue.value = countTotal
        grandTotal += total
        grandCountTotal += countTotal
      })
      //update the current value to be the grand total of all payers (counts for denial codes)
      currentValue.value = grandCountTotal

      return byPayerData
    }

    // Return simple ChartDataSchema format
    return { data }
  }

  // Helper function to determine unit based on KPI
  const getKPIUnit = (kpiKey) => {
    switch (kpiKey) {
      case 'total_revenue':
      case 'potential_revenue':
      case 'claim_value':
      case 'accounts_receivable':
        return 'currency'
      case 'denied_claims':
        return 'count'
      case 'revenue_recollection_rate':
      case 'write_off_ratio':
        return 'percentage'
      default:
        return 'count'
    }
  }

  // Helper function to generate random value based on KPI and unit
  const generateRandomValue = (kpiKey, unit, allowNull = false) => {
    if (allowNull && Math.random() < 0.1) {
      return null
    }
    switch (unit) {
      case 'currency':
        return Math.floor(Math.random() * 1000000) + 50000 // 50k to 1M
      case 'percentage':
        return Math.floor(Math.random() * 100) + 1 // 1-100%
      case 'count':
        return Math.floor(Math.random() * 1000) + 1 // 1-1000
      case 'days':
        return Math.floor(Math.random() * 365) + 1 // 1-365 days
      default:
        return Math.floor(Math.random() * 100) + 1
    }
  }


  const unit = getKPIUnit(kpi)
  const response = {}
  const curVal = generateRandomValue(kpi, unit, true)
  // current value should be set to null explicitly, then set if the value coming back is not null
  response.currentValue = null
  if(curVal !== null) response.currentValue = {
    unit: unit,
    value: curVal
  }

  // Include comparison value if requested
  if (body.comparison) {
    response.comparisonValue = null
    if(curVal !== null) {
      // Generate a variation of the current value for comparison (up to 50% variance)
      const variation = curVal * (0.5 + Math.random() * 1.0) // ±50% variation
      response.comparisonValue = {
        unit: unit,
        value: Math.floor(variation)
      }
    }
  }
  switch(kpi) {
    case 'denied_claims':
      {
      response.breakdownData = {
        "data": [
            {
                "label": "aging_buckets",
                "currentValue": {
                    "unit": "count",
                    "value": 655
                },
                "data": [
                    {
                        "key": "0-30",
                        "value": 234
                    },
                    {
                        "key": "31-60",
                        "value": 543
                    },
                    {
                        "key": "61-90",
                        "value": 65
                    },
                    {
                        "key": ">90",
                        "value": 654
                    }
                ]
            }
        ]
    }
  }    break
  case 'write_off_ratio':
    {
      response.breakdownData = {
        "data": [
            {
                "label": "carc_codes",
                "currentValue": {
                    "unit": "count",
                    "value": 12
                },
                "data": [
                    {
                        "key": "CO234",
                        "value": 234
                    },
                    {
                        "key": "CO543",
                        "value": 543
                    },
                    {
                        "key": "CO065",
                        "value": 65
                    }
                  ]
            }
        ]
      }

    }
    break
  }

  // Include chart data if series is requested
  if(body.series) response.chartData = generateChartDataFromScenario(kpi, response.currentValue, body)

  res.json(response)
})

function getFakeAccounts(db) {
  if (!db.accounts) {
    db.accounts = { accounts: [] }
  }

  if (!Array.isArray(db.accounts.accounts)) {
    db.accounts.accounts = []
  }

  return db.accounts.accounts
}

function normalizeFakeAccount(account) {
  return {
    name: account.name || 'Unknown user',
    email: account.email,
    active: account.active === true,
    roles: Array.isArray(account.roles) ? account.roles : [],
    groups: Array.isArray(account.groups) ? account.groups : [],
    createdAt: account.createdAt,
    lastSignIn: account.lastSignIn,
    authTypes: Array.isArray(account.authTypes) ? account.authTypes : []
  }
}

function accountToListParamsUserRow(account) {
  const user = normalizeFakeAccount(account)

  return {
    user,
    'user.email.keyword': user.email,
    'user.name.keyword': user.name,
    'user.roles.keyword': user.roles,
    'user.lastSignIn': user.lastSignIn,
    'user.authTypes.keyword': user.authTypes,
    'user.active': user.active
  }
}

app.get('/users/list', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const rows = getFakeAccounts(db).map(accountToListParamsUserRow)
  res.json(buildListParamsResponse(rows, req.query))
})

app.get('/users/:email', async (req, res) => {
  await waitABit()
  const email = String(req.params.email || '').toLowerCase()
  const db = loadDatabase(req)
  const account = getFakeAccounts(db).find(
    user => String(user.email || '').toLowerCase() === email
  )

  if (!account) {
    return res.status(404).json({
      status: 404,
      message: `User ${email} not found`
    })
  }

  res.json({ user: normalizeFakeAccount(account) })
})

app.delete('/users/:email', async (req, res) => {
  await waitABit()
const email = req.params.email
   const db = loadDatabase(req)
  //if email contains 'really.allow.delete' then actually delete the user
  if (email.includes('really.allow.delete')) {
    const deletedUser = db.accounts.accounts.find(u => u.email === email)
    db.accounts.accounts = db.accounts.accounts.filter(user => user.email !== email)
    // Remove deleted user from org administrators if they were an admin
    if (deletedUser && Array.isArray(deletedUser.roles) && deletedUser.roles.includes('role_admin')) {
      db.organizations_all = (db.organizations_all ?? []).map(org => {
        if (!Array.isArray(org.administrators) || !org.administrators.includes(email)) return org
        return { ...org, administrators: org.administrators.filter(a => a !== email), updated_at: new Date().toISOString() }
      })
      syncOrganizationHealthState(db)
    }
    saveDatabase(req, db)
    return res.json({ success: true, message: `User ${email} deleted` })
  }
  //if email contains 'test.delete.failure' then return an error
  if (email.includes('test.delete.failure')) {
    return res.status(500).json({
      status: 500,
      message: `Failed to delete ${email}`
    })
  }
  // otherwise just pretend to delete the user
  // and return a success message
  res.json({ success: true, message: `User ${email} deleted` })
})
app.post('/users/:email', async (req, res) => {
  // This is an upsert operation, so if the user exists, it will be updated, otherwise it will be created
  await waitABit()
  const email = req.params.email
  if( !email || !email.includes('@')) {
    return res.status(400).json({
      status: 400,
      message: 'Invalid email parameter'
    })
  }
  const db = loadDatabase(req)
  if(!req.body || !req.body.user) {
    return res.status(400).json({
      status: 400,
      message: 'Invalid request body, expected { user: { roles: [], active: true } }'
    })
  }

  // Initialize accounts structure if it doesn't exist
  if (!db.accounts) {
    db.accounts = { accounts: [] }
  }
  if (!db.accounts.accounts) {
    db.accounts.accounts = []
  }

  const userData = req.body.user
  // Check if the user already exists
  let existingUserAccount = db.accounts.accounts.find(user => user.email === email)
  // Capture previous roles in a local variable before any mutation so we can
  // detect demotion below without polluting the stored user object.
  const prevRoles = existingUserAccount && Array.isArray(existingUserAccount.roles)
    ? [...existingUserAccount.roles]
    : []
  if (existingUserAccount) {
    // If the user exists, ONLY allow update of their roles and active status
    //console.log(`Updating user ${email} with data:`, userData)
    if(userData.roles !== undefined) existingUserAccount.roles = userData.roles
    if(userData.active !== undefined) existingUserAccount.active = userData.active === true
    //console.log(`Updated user ${email} with roles: ${existingUserAccount.roles} and active status: ${existingUserAccount.active}`)

  } else {
    // Create a new user
    const roles = userData.roles || []
    const active = userData.active !== undefined ? userData.active === true : false
    const newUser = {
      email: email,
      roles,
      active,
      authTypes: [],
    }
    db.accounts.accounts.push(newUser)
  }
  // Save the updated database
  // If the user was demoted from admin role, remove them from any org's administrators
  // array so stored data stays consistent before re-evaluating health.
  if (existingUserAccount) {
    const hadAdminRole = prevRoles.includes('role_admin')
    const hasAdminRole = Array.isArray(existingUserAccount.roles) && existingUserAccount.roles.includes('role_admin')
    if (hadAdminRole && !hasAdminRole && Array.isArray(db.organizations_all)) {
      db.organizations_all = db.organizations_all.map(org => {
        if (!Array.isArray(org.administrators) || !org.administrators.includes(email)) {
          return org
        }
        return {
          ...org,
          administrators: org.administrators.filter(a => a !== email),
          updated_at: new Date().toISOString()
        }
      })
    }
  }
  // Re-evaluate organization health now that user roles may have changed.
  syncOrganizationHealthState(db)
  saveDatabase(req, db)
  res.json({"success":true,"message":"User created/updated successfully"})
})

app.get('/user_management/roles', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const roles = db?.roles?.roles ?? []
  res.json(roles)
})
app.post('/user_management/bulk/update', async (req, res) => {
  await waitABit()
  const { emails, properties } = req.body
  if (!emails || !Array.isArray(emails) || !properties) {
    return res.status(400).json({
      success: false,
      message: 'Invalid request format',
      updated: 0,
      failed: emails ? emails.length : 0,
      errors: [{
        message: 'Request must include emails array and properties object'
      }]
    })
  }

  const db = loadDatabase(req)
  const updatedEmails = []
  const failedEmails = []
  const errors = []

  // Process each email
  for (const email of emails) {
    // Find the user with the given email
    const userIndex = db.accounts.accounts.findIndex(user => user.email === email)

    if (userIndex !== -1) {
      // User found - update properties
      const user = db.accounts.accounts[userIndex]

      // Update each property if provided
      if (properties.active !== undefined) {
        user.active = properties.active
      }

      if (properties.roles && Array.isArray(properties.roles)) {
        user.roles = properties.roles
      }

      if (properties.authTypes && Array.isArray(properties.authTypes)) {
        user.authTypes = properties.authTypes
      }

      updatedEmails.push(email)
    } else {
      // User not found
      failedEmails.push(email)
      errors.push({
        email,
        reason: 'User not found'
      })
    }
  }

  // Save the updated database
  if (updatedEmails.length > 0) {
    // If any updated users lost admin role, remove them from org administrators
    // and re-evaluate org health so stored data stays consistent.
    // Only clean up org admin references when roles are explicitly being changed
    // to a non-admin value. If properties.roles is absent the update is for other
    // fields (e.g. active) and we must not remove legitimate admins from orgs.
    const rolesAreBeingSet = Array.isArray(properties.roles)
    const isNewRoleAdmin = rolesAreBeingSet && properties.roles.includes('role_admin')
    if (rolesAreBeingSet && !isNewRoleAdmin) {
      for (const email of updatedEmails) {
        if (Array.isArray(db.organizations_all)) {
          db.organizations_all = db.organizations_all.map(org => {
            if (!Array.isArray(org.administrators) || !org.administrators.includes(email)) {
              return org
            }
            const updatedOrg = {
              ...org,
              administrators: org.administrators.filter(a => a !== email),
              updated_at: new Date().toISOString()
            }
            return updatedOrg
          })
        }
      }
    }
    syncOrganizationHealthState(db)
    saveDatabase(req, db)
  }

  // Return appropriate response
  const success = failedEmails.length === 0
  res.json({
    success,
    updated: updatedEmails.length,
    failed: failedEmails.length,
    errors: errors.length > 0 ? errors : undefined,
    message: success
      ? `Successfully updated ${updatedEmails.length} users`
      : `Updated ${updatedEmails.length} users, ${failedEmails.length} failed`
  })
})
app.post('/user_management/bulk/delete', async (req, res) => {
  await waitABit()
  const { emails } = req.body

  if (!emails || !Array.isArray(emails)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid request format',
      deleted: 0,
      failed: 0,
      errors: [{
        message: 'Request must include emails array'
      }]
    })
  }

  const db = loadDatabase(req)
  const deletedEmails = []
  const failedEmails = []
  const errors = []

  // Process each email
  for (const email of emails) {
    // Find the user with the given email
    const userIndex = db.accounts.accounts.findIndex(user => user.email === email)

    if (userIndex !== -1) {
      // User found - remove from array
      db.accounts.accounts.splice(userIndex, 1)
      deletedEmails.push(email)
    } else {
      // User not found
      failedEmails.push(email)
      errors.push({
        email,
        reason: 'User not found'
      })
    }
  }

  // Save the updated database if any users were deleted
  if (deletedEmails.length > 0) {
    // Remove deleted users from org administrators arrays and re-evaluate health.
    // We don't filter by role — updateByQuery is a no-op for non-admins.
    db.organizations_all = (db.organizations_all ?? []).map(org => {
      if (!Array.isArray(org.administrators)) return org
      const filtered = org.administrators.filter(a => !deletedEmails.includes(a))
      if (filtered.length === org.administrators.length) return org
      return { ...org, administrators: filtered, updated_at: new Date().toISOString() }
    })
    syncOrganizationHealthState(db)
    saveDatabase(req, db)
  }

  // Return appropriate response
  const success = failedEmails.length === 0
  res.json({
    success,
    deleted: deletedEmails.length,
    failed: failedEmails.length,
    errors: errors.length > 0 ? errors : undefined,
    message: success
      ? `Successfully deleted ${deletedEmails.length} users`
      : `Deleted ${deletedEmails.length} users, ${failedEmails.length} failed`
  })
})
app.post('/user_management/roles/users', async (req, res) => {
  const roleId = req.body.roleId
  const bookmark = req.body.bookmark
  const pageSize = 10
  await waitABit()
  const db = loadDatabase(req)

  // Filter users by role
  const allRoleUsers = db.roles.users.filter(user => user.role_id === roleId)

  // Find the starting index based on bookmark
  let startIndex = 0
  if (bookmark) {
    // If bookmark is provided, find the index after the bookmarked email
    const bookmarkIndex = allRoleUsers.findIndex(user => user.email === bookmark)
    if (bookmarkIndex !== -1) {
      startIndex = bookmarkIndex + 1
    }
  }

  // Get the current page of users
  const endIndex = Math.min(startIndex + pageSize, allRoleUsers.length)
  const currentPageUsers = allRoleUsers.slice(startIndex, endIndex)

  // Get emails for the current page
  const userEmails = currentPageUsers.map(user => user.email)

  // Determine if there are more pages and set the next bookmark
  const hasMorePages = endIndex < allRoleUsers.length
  const nextBookmark = hasMorePages ? currentPageUsers[currentPageUsers.length - 1].email : undefined

  res.json({
    users: userEmails,
    bookmark: nextBookmark
  })
})

/**
 * Builds the full normalized claims array for the given database,
 * applying required field defaults.
 * Single source of truth used by both /claims and /claims/filter-options.
 */
function buildNormalizedClaims(db) {
  const claims = Array.isArray(db?.claims) ? db.claims : []

  return assignClaimsToRealOrganizations(normalizeClaimsCollection(claims), db)
}

// Distributes claims across the scenario's real organizations so the global organization
// filter is actually exercisable in fake mode. Seed claims historically share a placeholder
// `organization_id` (e.g. 'org-001') that matches no real organization, which would make the
// filter a no-op. Claims that already reference a real organization are left untouched; the
// rest are assigned deterministically (round-robin) across the available organizations.
function assignClaimsToRealOrganizations(claims, db) {
  const orgIds = (Array.isArray(db?.organizations_all) ? db.organizations_all : [])
    .map(org => org?.id)
    .filter(id => typeof id === 'string')

  if (orgIds.length === 0) {
    return claims
  }

  const realOrgIds = new Set(orgIds)

  return claims.map((claim, index) => {
    if (realOrgIds.has(claim.organization_id)) {
      return claim
    }

    return { ...claim, organization_id: orgIds[index % orgIds.length] }
  })
}

function buildNormalizedClaimsV2(db) {
  const claims = Array.isArray(db?.claims_v2) ? db.claims_v2 : []

  return normalizeClaimsCollection(claims)
}

// Valid medical-policy coverage outcomes (claims/entities/coverage.json enum).
const VALID_COVERAGE_OUTCOMES = new Set([
  'meets_medical_policy',
  'not_covered_by_medical_policy',
  'dx_not_supported_by_policy',
  'uncertain'
])

// Backfills the service-line fields required by the current ClaimSummary schema.
// Some legacy seed claims predate schema tightening and omit `diagnosis`, adjustment
// `nature`/`type`/`created_at`, or coverage subfields — which fails client-side validation.
function normalizeClaimService(service) {
  if (!service || typeof service !== 'object') {
    return service
  }

  const normalized = { ...service }

  const fallbackDate =
    (typeof normalized.dates?.start === 'string' && normalized.dates.start.includes('T') && normalized.dates.start) ||
    '2024-01-01T00:00:00Z'

  // `diagnosis` is a required array on each service line.
  if (!Array.isArray(normalized.diagnosis)) {
    normalized.diagnosis = []
  }

  // Each adjustment requires `nature`, `type`, `created_at`, and `amount`.
  if (Array.isArray(normalized.adjustments)) {
    normalized.adjustments = normalized.adjustments.map(adjustment => {
      const adj = { ...adjustment }

      if (typeof adj.nature !== 'string') adj.nature = 'contractual'
      if (typeof adj.type !== 'string') adj.type = 'CARC'
      if (typeof adj.created_at !== 'string') adj.created_at = fallbackDate
      if (typeof adj.amount !== 'number') adj.amount = 0

      return adj
    })
  }

  // `coverage` is optional, but when present it must be a complete, valid object.
  if (normalized.coverage && typeof normalized.coverage === 'object') {
    const coverage = { ...normalized.coverage }

    coverage.coverage_outcome = VALID_COVERAGE_OUTCOMES.has(coverage.coverage_outcome)
      ? coverage.coverage_outcome
      : 'uncertain'

    if (typeof coverage.coverage_reason !== 'string') {
      coverage.coverage_reason = 'Coverage analysis unavailable.'
    }

    if (typeof coverage.confidence !== 'number') {
      coverage.confidence = 0.5
    }

    if (!coverage.code_support || typeof coverage.code_support !== 'object') {
      coverage.code_support = {
        cpt_supported: false,
        dx_supported_any: false,
        matched_dx_codes: [],
        policy_icd10_count: 0
      }
    }

    normalized.coverage = coverage
  }

  return normalized
}

function normalizeClaimsCollection(claims) {
  if (!Array.isArray(claims)) {
    return []
  }

  return claims.map(claim => {
    const updatedClaim = { ...claim }

    updatedClaim.claimId = updatedClaim.claimId || updatedClaim.id || `CLM${String(Math.floor(Math.random() * 900000) + 100000)}`
    updatedClaim.id = updatedClaim.id || updatedClaim.claimId
    // _id mirrors the ES document id — required by ClaimSummarySchema
    updatedClaim._id = updatedClaim._id || updatedClaim.id

    // Backfill service-line fields required by the current schema (legacy seed data).
    if (Array.isArray(updatedClaim.services)) {
      updatedClaim.services = updatedClaim.services.map(normalizeClaimService)
    }

    // --- Legacy field normalization ---

    // claimStatus (flat) → status (canonical)
    if (!updatedClaim.status && updatedClaim.claimStatus) {
      updatedClaim.status = updatedClaim.claimStatus
    }

    if (!updatedClaim.status && (updatedClaim.appealStatus || updatedClaim.appeal_status)) {
      updatedClaim.status = mapAppealStatusToLegacyClaimStatus(
        updatedClaim.appealStatus ?? updatedClaim.appeal_status
      )
    }

    // lastUpdated (flat) → source_modified_at (canonical)
    // Keep lastUpdated as-is so sort/display code that references it still works.
    if (!updatedClaim.source_modified_at && updatedClaim.lastUpdated) {
      updatedClaim.source_modified_at = updatedClaim.lastUpdated
    }

    // patientName + patientId (flat) → patient object (canonical)
    if (!updatedClaim.patient && (updatedClaim.patientName || updatedClaim.patientId)) {
      const { firstname, lastname } = parsePatientDisplayName(
        updatedClaim.patientName || ''
      )
      updatedClaim.patient = {
        firstname: firstname || undefined,
        lastname: lastname || undefined,
        id: updatedClaim.patientId || undefined
      }
    }

    // --- End legacy field normalization ---

    if (!updatedClaim.payer) {
      const payerName = ['Medicare', 'Aetna', 'Cigna', 'United Healthcare', 'Blue Cross Blue Shield'][Math.floor(Math.random() * 5)]
      updatedClaim.payer = { name: payerName, id: payerName.toLowerCase().replace(/\s+/g, '-') }
    } else if (typeof updatedClaim.payer === 'string') {
      updatedClaim.payer = { name: updatedClaim.payer, id: updatedClaim.payer.toLowerCase().replace(/\s+/g, '-') }
    } else if (typeof updatedClaim.payer === 'object' && !updatedClaim.payer.id) {
      // Payer object is missing id — derive it from the name
      updatedClaim.payer = { ...updatedClaim.payer, id: (updatedClaim.payer.name || '').toLowerCase().replace(/\s+/g, '-') }
    }

    if (!updatedClaim.hasOwnProperty('allowedAmount') || !updatedClaim.hasOwnProperty('billedAmount') ||
        !updatedClaim.hasOwnProperty('paidAmount') || !updatedClaim.hasOwnProperty('deniedAmount')) {

      if (!updatedClaim.potentialAmount) {
        const baseAmount = Math.floor(Math.random() * 200000) + 10000
        return {
          ...updatedClaim,
          potentialAmount: baseAmount,
          lastUpdated: updatedClaim.lastUpdated || updatedClaim.source_modified_at || new Date().toISOString(),
          allowedAmount: Math.round(baseAmount * 0.8),
          billedAmount: Math.round(baseAmount * 1.2),
          paidAmount: Math.round(baseAmount * 0.4),
          deniedAmount: Math.round(baseAmount * 0.6)
        }
      } else {
        const baseAmount = updatedClaim.potentialAmount
        return {
          ...updatedClaim,
          lastUpdated: updatedClaim.lastUpdated || updatedClaim.source_modified_at || new Date().toISOString(),
          allowedAmount: Math.round(baseAmount * 0.8),
          billedAmount: Math.round(baseAmount * 1.2),
          paidAmount: Math.round(baseAmount * 0.4),
          deniedAmount: Math.round(baseAmount * 0.6)
        }
      }
    }

    updatedClaim.lastUpdated = updatedClaim.lastUpdated || updatedClaim.source_modified_at || new Date().toISOString()
    return updatedClaim
  })
}

function slugifyString(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function toISODateOnly(value) {
  if (!value) {
    return null
  }

  const asString = String(value)
  if (/^\d{4}-\d{2}-\d{2}$/.test(asString)) {
    return asString
  }

  const parsed = new Date(asString)
  if (Number.isNaN(parsed.getTime())) {
    return null
  }

  return parsed.toISOString().slice(0, 10)
}

function toISOStringSafe(value) {
  if (!value) {
    return null
  }

  const parsed = new Date(String(value))
  if (Number.isNaN(parsed.getTime())) {
    return null
  }

  return parsed.toISOString()
}

function normalizeAppealStatus(value) {
  const normalized = String(value || '').toLowerCase()
  if (
    normalized === 'created' ||
    normalized === 'approved' ||
    normalized === 'submitted' ||
    normalized === 'denied'
  ) {
    return normalized
  }

  return null
}

function mapAppealStatusToLegacyClaimStatus(status) {
  const normalizedStatus = normalizeAppealStatus(status)

  if (normalizedStatus === 'created') {
    return 'not_started'
  }

  if (normalizedStatus === 'submitted') {
    return 'in_progress'
  }

  if (normalizedStatus === 'approved' || normalizedStatus === 'denied') {
    return 'complete'
  }

  return 'not_started'
}

function mapLegacyStatusToAppealStatus(status, deniedAmount) {
  const normalizedStatus = String(status || '').toLowerCase()
  const deniedAmountNumber = Number(deniedAmount)
  const hasDeniedAmount =
    Number.isFinite(deniedAmountNumber) && deniedAmountNumber > 0

  if (normalizedStatus === 'unsolvable') {
    return 'denied'
  }

  if (normalizedStatus === 'complete') {
    return hasDeniedAmount ? 'submitted' : 'approved'
  }

  if (normalizedStatus === 'in_progress' || normalizedStatus === 'not_started') {
    return 'created'
  }

  return hasDeniedAmount ? 'denied' : 'approved'
}

function deterministicDaysUntilDue(seed) {
  const value = String(seed || '')
  let hash = 0
  for (let i = 0; i < value.length; i++) {
    hash = (hash << 5) - hash + value.charCodeAt(i)
    hash |= 0
  }

  const min = -14
  const max = 45
  const range = max - min + 1
  return min + (Math.abs(hash) % range)
}

function calculateDaysUntilDueFromDueDate(dueDateValue) {
  if (!dueDateValue) {
    return null
  }

  const parsedDueDate = new Date(String(dueDateValue))
  if (Number.isNaN(parsedDueDate.getTime())) {
    return null
  }

  const now = new Date()
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  )

  const dueDateUtc = Date.UTC(
    parsedDueDate.getUTCFullYear(),
    parsedDueDate.getUTCMonth(),
    parsedDueDate.getUTCDate()
  )

  const millisecondsInDay = 24 * 60 * 60 * 1000

  return Math.floor((dueDateUtc - todayUtc) / millisecondsInDay)
}

function resolveClaimFlowV2AppealDeadline(encounter, daysUntilDue) {
  const explicitAppealDeadline =
    encounter?.appealDeadline || encounter?.appeal_deadline

  const normalizedExplicitDeadline = toISODateOnly(explicitAppealDeadline)
  if (normalizedExplicitDeadline) {
    // The encounter schema requires a full ISO datetime (with time + offset),
    // not a date-only string — anchor date-only values to midnight UTC.
    return `${normalizedExplicitDeadline}T00:00:00.000Z`
  }

  if (!Number.isInteger(daysUntilDue)) {
    return null
  }

  const now = new Date()
  const appealDeadline = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  )
  appealDeadline.setUTCDate(appealDeadline.getUTCDate() + daysUntilDue)

  return appealDeadline.toISOString()
}

function deriveClaimDueDate(claim) {
  const explicitDueDate =
    claim?.dueDate ||
    claim?.due_date ||
    claim?.timelyFiling?.dueDate ||
    claim?.timely_filing?.due_date

  if (explicitDueDate) {
    return explicitDueDate
  }

  const providedDaysUntilDue = Number.isInteger(claim?.daysUntilDue)
    ? claim.daysUntilDue
    : Number.isInteger(claim?.days_until_due)
      ? claim.days_until_due
      : null

  if (Number.isInteger(providedDaysUntilDue)) {
    const now = new Date()
    const dueDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    )
    dueDate.setUTCDate(dueDate.getUTCDate() + providedDaysUntilDue)
    return dueDate.toISOString()
  }

  return null
}

function extractPayerName(record) {
  if (
    typeof record?.payer?.name === 'string' &&
    record.payer.name.trim().length > 0
  ) {
    return record.payer.name
  }

  if (
    typeof record?.payerName === 'string' &&
    record.payerName.trim().length > 0
  ) {
    return record.payerName
  }

  if (typeof record?.payer === 'string' && record.payer.trim().length > 0) {
    return record.payer
  }

  return ''
}

function extractPayerId(record, payerName) {
  if (typeof record?.payer?.id === 'string' && record.payer.id.trim().length > 0) {
    return record.payer.id
  }

  if (typeof record?.payerId === 'string' && record.payerId.trim().length > 0) {
    return record.payerId
  }

  const slug = slugifyString(payerName)
  return slug || 'unknown-payer'
}

function parsePatientDisplayName(value) {
  const normalized = String(value || '')
    .trim()
    .replace(/\s+/g, ' ')

  if (!normalized) {
    return {
      firstname: undefined,
      lastname: undefined
    }
  }

  if (!normalized.includes(',')) {
    const parts = normalized.split(' ')

    if (parts.length === 1) {
      return {
        firstname: normalized,
        lastname: undefined
      }
    }

    const lastname = parts.pop()
    const firstname = parts.join(' ')

    return {
      firstname: firstname || undefined,
      lastname: lastname || undefined
    }
  }

  const [rawLastName, rawGivenNames] = normalized.split(',', 2)
  const lastname = rawLastName.trim()
  const firstname = (rawGivenNames || '').trim()

  return {
    firstname: firstname || undefined,
    lastname: lastname || undefined
  }
}

function formatPatientDisplayName({ firstname, middlename, lastname, fullName }) {
  const givenNames = [firstname, middlename]
    .map(value => String(value || '').trim())
    .filter(Boolean)
    .join(' ')

  const normalizedLastName = String(lastname || '').trim()

  if (normalizedLastName && givenNames) {
    return `${normalizedLastName}, ${givenNames}`
  }

  if (normalizedLastName || givenNames) {
    return normalizedLastName || givenNames
  }

  const normalizedFullName = String(fullName || '')
    .trim()
    .replace(/\s+/g, ' ')

  if (!normalizedFullName) {
    return ''
  }

  if (!normalizedFullName.includes(',')) {
    return normalizedFullName
  }

  const parsedFullName = parsePatientDisplayName(normalizedFullName)

  if (parsedFullName.lastname && parsedFullName.firstname) {
    return `${parsedFullName.lastname}, ${parsedFullName.firstname}`
  }

  return normalizedFullName
}

function extractPatientDisplayName(record) {
  return (
    formatPatientDisplayName({
      firstname: record?.patient?.firstname,
      middlename: record?.patient?.middlename || record?.patient?.middleName,
      lastname: record?.patient?.lastname,
      fullName: record?.patient?.name || record?.patientName
    }) || ''
  )
}

function formatEncounterPatientDisplayName(record) {
  const patientName = extractPatientDisplayName(record)

  if (!patientName || patientName.includes(',')) {
    return patientName
  }

  const nameParts = patientName
    .split(' ')
    .map(value => value.trim())
    .filter(Boolean)

  if (nameParts.length < 2) {
    return patientName
  }

  const lastname = nameParts[nameParts.length - 1] || ''
  const givenNames = nameParts.slice(0, -1).join(' ')

  if (!lastname || !givenNames) {
    return patientName
  }

  return `${lastname}, ${givenNames}`
}

// Fake-only: the display claim id is deliberately formatted so it is obviously
// different from the routing id used in the details URL. The app already
// prefixes display ids (CLM-/ENC-/SL-) when rendering, so we avoid those
// prefixes here and use a clear `<routingId>--displayid` suffix instead. The
// routing id (claim.id / the real backend's ES _id) is what `/beta/claims/:id`
// resolves against. Deriving from the routing id keeps the list, recovery
// timeline, and claim detail page all showing the same display value.
function toFakeDisplayClaimId(routingId) {
  return `${routingId}--displayid`
}

// Anchors an appeal-deadline datetime at now + daysUntilDue (midnight UTC) — the
// value the "Days Until Due" column and its date-window filter derive days from.
// Shared by claim and service rows so both surface a deadline off the same claim.
function fakeAppealDeadlineFromDaysUntilDue(daysUntilDue) {
  if (!Number.isInteger(daysUntilDue)) {
    return undefined
  }

  const now = new Date()
  const deadline = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  )
  deadline.setUTCDate(deadline.getUTCDate() + daysUntilDue)
  return deadline.toISOString()
}

// Deterministic 10-digit provider NPI for a fake row. The analysed
// claim_services index does not carry provider.npi yet (the real ingest copies
// it from the claim/encounter provider), so we synthesize a stable value per
// claim keyed on its id. NPIs are 10 digits and never start with 0.
function fakeProviderNpiFromSeed(seed) {
  const text = String(seed ?? '')
  let hash = 0
  for (let index = 0; index < text.length; index++) {
    hash = (hash * 31 + text.charCodeAt(index)) % 1_000_000_000
  }
  return `1${String(hash).padStart(9, '0')}`
}

// id → display name for every organization the fake knows about, so list rows can
// carry organizationName (backs the hidden-by-default "Organization" column).
function buildOrganizationNameMap(db) {
  const map = {}
  const sources = [
    db?.organizations_all,
    db?.['organizations-ehr-vendors'],
    db?.organizations
  ]
  for (const source of sources) {
    const list = Array.isArray(source)
      ? source
      : Array.isArray(source?.data)
        ? source.data
        : []
    for (const org of list) {
      if (org?.id && org?.name) {
        map[String(org.id)] = String(org.name)
      }
    }
  }
  return map
}

// Ensures every CFv2 list row exposes the camelCase org + last-updated fields the
// grid columns and org-scoped detail links read: organizationId (powers `?orgId=`
// navigation) / organizationName (the "Organization" column), and both
// sourceModifiedAt and lastUpdated (the "Last Updated" column reads
// sourceModifiedAt on claims, lastUpdated elsewhere) — regardless of which
// variant the row builder happened to set.
function attachClaimFlowV2ListMetadata(rows, db) {
  const organizationNameById = buildOrganizationNameMap(db)

  for (const row of rows) {
    if (!row || typeof row !== 'object') {
      continue
    }

    const organizationId = row.organizationId ?? row.organization_id
    if (organizationId != null && organizationId !== '') {
      row.organizationId = String(organizationId)
      if (row.organization_id == null) {
        row.organization_id = String(organizationId)
      }
      const organizationName = organizationNameById[String(organizationId)]
      if (organizationName && row.organizationName == null) {
        row.organizationName = organizationName
      }
    }

    const lastModified =
      row.sourceModifiedAt ??
      row.source_modified_at ??
      row.lastUpdated ??
      row.updated_at
    if (lastModified != null) {
      if (row.sourceModifiedAt == null) {
        row.sourceModifiedAt = lastModified
      }
      if (row.lastUpdated == null) {
        row.lastUpdated = lastModified
      }
      if (row.source_modified_at == null) {
        row.source_modified_at = lastModified
      }
    }
  }

  return rows
}

function toClaimFlowV2ClaimRow(claim) {
  const rawClaimId =
    claim?._id ||
    claim?.uniqueId ||
    claim?.internalClaimId ||
    claim?.id ||
    claim?.claimId ||
    `CLM-${generateGuid()}`
  const claimId = toFakeDisplayClaimId(rawClaimId)
  const encounterId =
    claim?.encounter?.id || claim?.encounterId || claim?.encounter_id || ''

  const payerName = extractPayerName(claim)
  const payerId = extractPayerId(claim, payerName)

  const patientName = extractPatientDisplayName(claim) || `Patient ${claimId}`
  const patientId =
    claim?.patient?.id || claim?.patientId || `missing-${claimId}`

  const dateOfService =
    toISODateOnly(
      claim?.dateOfService ||
        claim?.date_of_service ||
        claim?.services?.[0]?.dates?.service ||
        claim?.encounter?.checkin ||
        claim?.source_created_at ||
        claim?.source_modified_at ||
        claim?.lastUpdated
    ) || new Date().toISOString().slice(0, 10)

  const dueDate = deriveClaimDueDate(claim)
  const computedDaysUntilDue = calculateDaysUntilDueFromDueDate(dueDate)
  const daysUntilDue = Number.isInteger(computedDaysUntilDue)
    ? computedDaysUntilDue
    : Number.isInteger(claim?.daysUntilDue)
      ? claim.daysUntilDue
      : Number.isInteger(claim?.days_until_due)
        ? claim.days_until_due
        : deterministicDaysUntilDue(claimId)

  // The "Days Until Due" column and its date-window filter read the appeal
  // deadline date (the frontend derives days from it), so anchor a deadline to
  // now + daysUntilDue (midnight UTC) — mirroring the encounter rows.
  const appealDeadline = fakeAppealDeadlineFromDaysUntilDue(daysUntilDue)

  const potentialAmountRaw =
    claim?.potentialAmount ??
    claim?.potential_amount ??
    claim?.deniedAmount ??
    claim?.billedAmount ??
    0
  const potentialAmount = Number.isFinite(Number(potentialAmountRaw))
    ? Number(potentialAmountRaw)
    : 0

  const services = Array.isArray(claim?.services) ? claim.services : []
  const denialCodes = Array.isArray(claim?.denialCodes) ? claim.denialCodes : []
  const tags = normalizeClaimFlowV2Tags(claim)

  const servicesCount = Number.isInteger(claim?.servicesCount)
    ? claim.servicesCount
    : Number.isInteger(claim?.services_count)
      ? claim.services_count
      : services.length > 0
        ? services.length
        : denialCodes.length > 0
          ? Math.min(Math.max(1, Math.ceil(denialCodes.length / 2)), 10)
          : 1

  let deniedServicesCount = Number.isInteger(claim?.deniedServicesCount)
    ? claim.deniedServicesCount
    : Number.isInteger(claim?.denied_services_count)
      ? claim.denied_services_count
      : null

  if (deniedServicesCount === null) {
    if (services.length > 0) {
      deniedServicesCount = services.filter(service => {
        const deniedAmount = Number(
          service?.payment?.denied_amount ?? service?.payment?.deniedAmount ?? 0
        )

        return (
          deniedAmount > 0 ||
          (Array.isArray(service?.adjustments) && service.adjustments.length > 0)
        )
      }).length

      if (deniedServicesCount === 0 && Number(claim?.deniedAmount ?? 0) > 0) {
        deniedServicesCount = Math.min(1, servicesCount)
      }
    } else if (denialCodes.length > 0) {
      deniedServicesCount = Math.min(denialCodes.length, servicesCount)
    } else {
      deniedServicesCount = 0
    }
  }

  const appealStatus =
    normalizeAppealStatus(claim?.appealStatus ?? claim?.appeal_status) ||
    mapLegacyStatusToAppealStatus(claim?.status, claim?.deniedAmount)

  const lastUpdated =
    toISOStringSafe(
      claim?.lastUpdated ||
        claim?.updated_at ||
        claim?.source_modified_at ||
        claim?.source_created_at
    ) || new Date(`${dateOfService}T00:00:00.000Z`).toISOString()

  const contractId = resolveClaimFlowV2ContractId(claim, claimId)

  // Mirrors the real API: rows carry denial codes resolved from the claim's
  // adjustments (with payer descriptions when present), falling back to the
  // claim's flattened denialCodes.
  const denialCodeItems = extractEncounterDenialCodes(claim)

  return {
    id: String(rawClaimId),
    // Carry the organization so the v2 grids can be filtered by the global org picker.
    organization_id: claim?.organization_id ?? claim?.organizationId,
    claimId: String(claimId),
    denialCodeItems: denialCodeItems.length > 0 ? denialCodeItems : undefined,
    tags,
    encounterId: encounterId ? String(encounterId) : undefined,
    encounter: encounterId
      ? {
          id: String(encounterId),
          checkin: dateOfService
        }
      : undefined,
    payer: {
      id: String(payerId),
      name: String(payerName)
    },
    contractId,
    dateOfService,
    daysUntilDue,
    appealDeadline,
    potentialAmount,
    appealStatus,
    status: appealStatus,
    deniedServicesCount,
    servicesCount,
    lastUpdated,
    patient: {
      id: String(patientId),
      name: String(patientName)
    },
    // Flattened aliases used by ListParams filter/sort mapping.
    'payer.id': String(payerId),
    'payer.name': String(payerName),
    date_of_service: dateOfService,
    days_until_due: daysUntilDue,
    appeal_deadline: appealDeadline,
    potential_amount: potentialAmount,
    'service_totals.potential_amount': potentialAmount,
    appeal_status: appealStatus,
    denied_services_count: deniedServicesCount,
    services_count: servicesCount,
    source_modified_at: lastUpdated,
    updated_at: lastUpdated,
    tags,
    'patient.id': String(patientId),
    'patient.name': String(patientName),
    'encounter.id': encounterId ? String(encounterId) : undefined,
    'encounter.checkin': dateOfService
  }
}

const CLAIM_FLOW_V2_PRESET_TAGS = [
  'not_started',
  'in_progress',
  'submitted',
  'needs_review',
  'pending_records',
  'medical_necessity',
  'coding_error',
  'authorization_issue',
  'urgent'
]

// Number of fake contracts seeded by `generateContracts` (IDs `contract-1` through
// `contract-{N}`). Keep in sync with the default count there so deterministic
// contract assignments link to real contracts in the fake DB.
const CLAIM_FLOW_V2_FAKE_CONTRACT_COUNT = 50

/**
 * Returns a deterministic contract ID for a fake claim, or `undefined` to
 * exercise the empty-state (~1 in 7 claims). The ID maps to one of the
 * contracts produced by `generateContracts`.
 *
 * @param {Object} claim Raw claim from db.
 * @param {string} claimId Resolved claim ID for deterministic seeding.
 */
function resolveClaimFlowV2ContractId(claim, claimId) {
  // Allow seeded fixtures to opt out by setting contractId to null/empty string.
  if (claim?.contractId === null || claim?.contract_id === null) {
    return undefined
  }

  if (typeof claim?.contractId === 'string' && claim.contractId.trim().length > 0) {
    return claim.contractId.trim()
  }
  if (typeof claim?.contract_id === 'string' && claim.contract_id.trim().length > 0) {
    return claim.contract_id.trim()
  }

  const seed = Array.from(String(claimId || '')).reduce(
    (total, character, index) => total + character.charCodeAt(0) * (index + 1),
    0
  )

  // Leave ~1 in 7 claims without a contract so the empty-state is exercised.
  if (seed % 7 === 0) {
    return undefined
  }

  const contractIndex = (seed % CLAIM_FLOW_V2_FAKE_CONTRACT_COUNT) + 1

  return `contract-${contractIndex}`
}

function normalizeClaimFlowV2Tags(claim) {
  const rawTags = Array.isArray(claim?.tags)
    ? claim.tags
    : Array.isArray(claim?.presetTags)
      ? claim.presetTags
      : []

  const normalizedTags = Array.from(
    new Set(
      rawTags
        .map(tag => String(tag || '').trim().toLowerCase())
        .filter(tag => CLAIM_FLOW_V2_PRESET_TAGS.includes(tag))
    )
  )

  if (normalizedTags.length > 0) {
    return normalizedTags
  }

  const seed = Array.from(String(claim?.id || claim?.claimId || '')).reduce(
    (total, character, index) => total + character.charCodeAt(0) * (index + 1),
    0
  )
  const primaryTag = CLAIM_FLOW_V2_PRESET_TAGS[
    seed % CLAIM_FLOW_V2_PRESET_TAGS.length
  ]
  const secondaryTag = CLAIM_FLOW_V2_PRESET_TAGS[
    (seed + 3) % CLAIM_FLOW_V2_PRESET_TAGS.length
  ]

  return primaryTag === secondaryTag ? [primaryTag] : [primaryTag, secondaryTag]
}

const CLAIM_FLOW_V2_POTENTIAL_REVENUE_BUCKET_FIXTURES = [
  {
    id: 'TST-CLAIM-BUCKET-0TO15K',
    encounterId: 'ENC-TST-BUCKET-0TO15K',
    payer: {
      id: 'fixture-aetna',
      name: 'Aetna Fixture'
    },
    patient: {
      id: 'PAT-TST-BUCKET-0TO15K',
      name: 'Taylor Bucket Low'
    },
    dateOfService: '2026-03-01',
    daysUntilDue: 12,
    potentialAmount: 12000,
    appealStatus: 'created',
    deniedServicesCount: 1,
    servicesCount: 2,
    lastUpdated: '2026-03-04T10:00:00.000Z',
    minPotentialAmount: 0,
    maxPotentialAmount: 15000
  },
  {
    id: 'TST-CLAIM-BUCKET-15KTO50K',
    encounterId: 'ENC-TST-BUCKET-15KTO50K',
    payer: {
      id: 'fixture-cigna',
      name: 'Cigna Fixture'
    },
    patient: {
      id: 'PAT-TST-BUCKET-15KTO50K',
      name: 'Jordan Bucket Mid'
    },
    dateOfService: '2026-03-02',
    daysUntilDue: 9,
    potentialAmount: 20000,
    appealStatus: 'approved',
    deniedServicesCount: 2,
    servicesCount: 3,
    lastUpdated: '2026-03-05T10:00:00.000Z',
    minPotentialAmount: 15000,
    maxPotentialAmount: 50000
  },
  {
    id: 'TST-CLAIM-BUCKET-50KTO100K',
    encounterId: 'ENC-TST-BUCKET-50KTO100K',
    payer: {
      id: 'fixture-humana',
      name: 'Humana Fixture'
    },
    patient: {
      id: 'PAT-TST-BUCKET-50KTO100K',
      name: 'Casey Bucket Upper'
    },
    dateOfService: '2026-03-03',
    daysUntilDue: 7,
    potentialAmount: 75000,
    appealStatus: 'submitted',
    deniedServicesCount: 2,
    servicesCount: 4,
    lastUpdated: '2026-03-06T10:00:00.000Z',
    minPotentialAmount: 50000,
    maxPotentialAmount: 100000
  },
  {
    id: 'TST-CLAIM-BUCKET-100KTO500K',
    encounterId: 'ENC-TST-BUCKET-100KTO500K',
    payer: {
      id: 'fixture-uhc',
      name: 'UnitedHealthcare Fixture'
    },
    patient: {
      id: 'PAT-TST-BUCKET-100KTO500K',
      name: 'Morgan Bucket High'
    },
    dateOfService: '2026-03-04',
    daysUntilDue: 5,
    potentialAmount: 250000,
    appealStatus: 'denied',
    deniedServicesCount: 3,
    servicesCount: 5,
    lastUpdated: '2026-03-07T10:00:00.000Z',
    minPotentialAmount: 100000,
    maxPotentialAmount: 500000
  },
  {
    id: 'TST-CLAIM-BUCKET-500KPLUS',
    encounterId: 'ENC-TST-BUCKET-500KPLUS',
    payer: {
      id: 'fixture-bcbs',
      name: 'BCBS Fixture'
    },
    patient: {
      id: 'PAT-TST-BUCKET-500KPLUS',
      name: 'Riley Bucket Max'
    },
    dateOfService: '2026-03-05',
    daysUntilDue: 3,
    potentialAmount: 750000,
    appealStatus: 'created',
    deniedServicesCount: 4,
    servicesCount: 6,
    lastUpdated: '2026-03-08T10:00:00.000Z',
    minPotentialAmount: 500000,
    maxPotentialAmount: null
  }
]

function hasMatchingPotentialRevenueBucketRow(rows, fixture) {
  return rows.some(row => {
    const potentialAmount = Number(row?.potentialAmount)

    if (!Number.isFinite(potentialAmount)) {
      return false
    }

    if (potentialAmount < fixture.minPotentialAmount) {
      return false
    }

    if (
      fixture.maxPotentialAmount !== null &&
      potentialAmount >= fixture.maxPotentialAmount
    ) {
      return false
    }

    return true
  })
}

function addMissingPotentialRevenueBucketFixtures(rowsById, fixtures, buildRow) {
  const rows = Array.from(rowsById.values())

  for (const fixture of fixtures) {
    if (hasMatchingPotentialRevenueBucketRow(rows, fixture)) {
      continue
    }

    const row = buildRow(fixture)
    rowsById.set(row.id, row)
    rows.push(row)
  }
}

function addMissingClaimFlowV2PotentialRevenueBucketFixtures(rowsById) {
  addMissingPotentialRevenueBucketFixtures(
    rowsById,
    CLAIM_FLOW_V2_POTENTIAL_REVENUE_BUCKET_FIXTURES,
    toClaimFlowV2ClaimRow
  )
}

const CLAIM_FLOW_V2_ENCOUNTER_POTENTIAL_REVENUE_BUCKET_FIXTURES =
  CLAIM_FLOW_V2_POTENTIAL_REVENUE_BUCKET_FIXTURES.map(fixture => ({
    id: fixture.encounterId,
    payer: fixture.payer,
    dateOfService: fixture.dateOfService,
    daysUntilDue: fixture.daysUntilDue,
    potentialAmount: fixture.potentialAmount,
    lastUpdated: fixture.lastUpdated,
    deniedServicesCount: fixture.deniedServicesCount,
    servicesCount: fixture.servicesCount,
    status: fixture.appealStatus,
    patientId: fixture.patient.id,
    minPotentialAmount: fixture.minPotentialAmount,
    maxPotentialAmount: fixture.maxPotentialAmount
  }))

function addMissingClaimFlowV2EncounterPotentialRevenueBucketFixtures(rowsById) {
  addMissingPotentialRevenueBucketFixtures(
    rowsById,
    CLAIM_FLOW_V2_ENCOUNTER_POTENTIAL_REVENUE_BUCKET_FIXTURES,
    toClaimFlowV2EncounterRow
  )
}

const CLAIM_FLOW_V2_ENCOUNTER_STATUS_FIXTURES = [
  {
    id: 'ENC-TST-STATUS-CREATED',
    payer: {
      id: 'payer-status-created',
      name: 'Status Created Payer'
    },
    dateOfService: '2026-02-10',
    daysUntilDue: 18,
    potentialAmount: 8400,
    lastUpdated: '2026-02-11T00:00:00.000Z',
    deniedServicesCount: 1,
    servicesCount: 3,
    status: 'created',
    patientId: 'PAT-TST-STATUS-CREATED'
  },
  {
    id: 'ENC-TST-STATUS-APPROVED',
    payer: {
      id: 'payer-status-approved',
      name: 'Status Approved Payer'
    },
    dateOfService: '2026-02-12',
    daysUntilDue: 22,
    potentialAmount: 16250,
    lastUpdated: '2026-02-13T00:00:00.000Z',
    deniedServicesCount: 1,
    servicesCount: 4,
    status: 'approved',
    patientId: 'PAT-TST-STATUS-APPROVED'
  },
  {
    id: 'ENC-TST-STATUS-SUBMITTED',
    payer: {
      id: 'payer-status-submitted',
      name: 'Status Submitted Payer'
    },
    dateOfService: '2026-02-14',
    daysUntilDue: 9,
    potentialAmount: 58200,
    lastUpdated: '2026-02-15T00:00:00.000Z',
    deniedServicesCount: 2,
    servicesCount: 5,
    status: 'submitted',
    patientId: 'PAT-TST-STATUS-SUBMITTED'
  },
  {
    id: 'ENC-TST-STATUS-DENIED',
    payer: {
      id: 'payer-status-denied',
      name: 'Status Denied Payer'
    },
    dateOfService: '2026-02-16',
    daysUntilDue: 4,
    potentialAmount: 145300,
    lastUpdated: '2026-02-17T00:00:00.000Z',
    deniedServicesCount: 3,
    servicesCount: 6,
    status: 'denied',
    patientId: 'PAT-TST-STATUS-DENIED'
  },
  {
    id: 'ENC-TST-STATUS-MIXED',
    payer: {
      id: 'payer-status-mixed',
      name: 'Status Mixed Payer'
    },
    dateOfService: '2026-02-18',
    daysUntilDue: 13,
    potentialAmount: 512000,
    lastUpdated: '2026-02-19T00:00:00.000Z',
    deniedServicesCount: 4,
    servicesCount: 7,
    status: 'mixed',
    patientId: 'PAT-TST-STATUS-MIXED'
  }
]

function addMissingClaimFlowV2EncounterStatusFixtures(rowsById) {
  const existingStatuses = new Set(
    Array.from(rowsById.values())
      .map(row => normalizeEncounterStatus(row?.status ?? row?.claim_status))
      .filter(Boolean)
  )

  for (const fixture of CLAIM_FLOW_V2_ENCOUNTER_STATUS_FIXTURES) {
    if (existingStatuses.has(fixture.status)) {
      continue
    }

    const row = toClaimFlowV2EncounterRow(fixture)
    rowsById.set(row.id, row)
    existingStatuses.add(fixture.status)
  }
}

function buildClaimFlowV2Rows(db) {
  const rowsById = new Map()

  const legacyClaims = buildNormalizedClaims(db)
  for (const claim of legacyClaims) {
    const row = toClaimFlowV2ClaimRow(claim)
    rowsById.set(row.id, row)
  }

  const seededClaimsV2 = Array.isArray(db?.claims_v2) ? db.claims_v2 : []
  for (const claimV2 of seededClaimsV2) {
    const row = toClaimFlowV2ClaimRow(claimV2)
    // A seed that reuses a legacy claim's id overwrites the richer legacy-derived
    // row. When the seed omits organization_id (most do), inherit it from the row
    // it replaces so the claim keeps the same org as its service rows (which are
    // still built from the legacy claim) — otherwise the org-scoped detail links
    // and the "Organization" column go inconsistent between the two lists.
    const existing = rowsById.get(row.id)
    if (existing && row.organization_id == null) {
      row.organization_id = existing.organization_id
    }
    rowsById.set(row.id, row)
  }

  addMissingClaimFlowV2PotentialRevenueBucketFixtures(rowsById)

  return attachClaimFlowV2ListMetadata(Array.from(rowsById.values()), db)
}

function normalizeEncounterStatus(value) {
  const normalized = String(value || '').toLowerCase()

  if (
    normalized === 'created' ||
    normalized === 'approved' ||
    normalized === 'submitted' ||
    normalized === 'denied' ||
    normalized === 'mixed'
  ) {
    return normalized
  }

  return 'mixed'
}

function toClaimFlowV2EncounterRow(encounter) {
  const encounterId =
    encounter?.id || encounter?.encounterId || `ENC-${generateGuid().slice(0, 8)}`

  const payerName = extractPayerName(encounter)
  const payerId = extractPayerId(encounter, payerName)
  const patientName = formatEncounterPatientDisplayName(encounter)

  const dateOfServiceRaw =
    toISODateOnly(
      encounter?.dateOfService ||
        encounter?.date_of_service ||
        encounter?.checkin ||
        encounter?.encounter?.checkin ||
        encounter?.lastUpdated ||
        encounter?.updated_at
    ) || new Date().toISOString().slice(0, 10)

  // Encounter schema expects a full ISO datetime for dateOfService/checkin.
  const dateOfService =
    toISOStringSafe(dateOfServiceRaw) ||
    new Date(`${dateOfServiceRaw}T00:00:00.000Z`).toISOString()

  const dueDate = encounter?.dueDate || encounter?.due_date
  const computedDaysUntilDue = calculateDaysUntilDueFromDueDate(dueDate)
  const daysUntilDue = Number.isInteger(computedDaysUntilDue)
    ? computedDaysUntilDue
    : Number.isInteger(encounter?.daysUntilDue)
      ? encounter.daysUntilDue
      : Number.isInteger(encounter?.days_until_due)
        ? encounter.days_until_due
        : deterministicDaysUntilDue(encounterId)

  const potentialAmountRaw =
    encounter?.potentialAmount ??
    encounter?.potential_amount ??
    encounter?.service_totals?.potential_amount
  const potentialAmount = Number.isFinite(Number(potentialAmountRaw))
    ? Number(potentialAmountRaw)
    : 0

  // The encounter list item requires numeric billed/paid/denied amounts. Read
  // the aggregated encounter totals (falling back to service_totals), default 0.
  const firstFiniteOrZero = (...values) => {
    for (const value of values) {
      const numeric = Number(value)
      if (Number.isFinite(numeric)) {
        return numeric
      }
    }
    return 0
  }
  const billedAmount = firstFiniteOrZero(
    encounter?.billedAmount,
    encounter?.billed_amount,
    encounter?.service_totals?.billed_amount
  )
  const paidAmount = firstFiniteOrZero(
    encounter?.paidAmount,
    encounter?.paid_amount,
    encounter?.service_totals?.paid_amount
  )
  const deniedAmount = firstFiniteOrZero(
    encounter?.deniedAmount,
    encounter?.denied_amount,
    encounter?.service_totals?.denied_amount
  )

  const lastUpdated =
    toISOStringSafe(
      encounter?.lastUpdated ||
        encounter?.updated_at ||
        encounter?.source_modified_at ||
        encounter?.source_created_at
    ) || dateOfService

  const deniedServicesCountRaw =
    encounter?.deniedServicesCount ?? encounter?.denied_services_count
  const deniedServicesCount = Number.isFinite(Number(deniedServicesCountRaw))
    ? Math.max(0, Math.trunc(Number(deniedServicesCountRaw)))
    : 0

  const servicesCountRaw = encounter?.servicesCount ?? encounter?.service_count
  const servicesCount = Number.isFinite(Number(servicesCountRaw))
    ? Math.max(0, Math.trunc(Number(servicesCountRaw)))
    : 0

  const status = normalizeEncounterStatus(
    encounter?.status ?? encounter?.claim_status
  )

  const denialCodes = Array.from(
    new Set(
      (Array.isArray(encounter?.denialCodes)
        ? encounter.denialCodes
        : Array.isArray(encounter?.denial_codes)
          ? encounter.denial_codes
          : []
      )
        .filter(code => typeof code === 'string' && code.trim().length > 0)
        .map(code => code.trim())
    )
  )

  const tags = normalizeClaimFlowV2Tags(encounter)
  const contractId = resolveClaimFlowV2ContractId(encounter, encounterId)
  const appealDeadline = resolveClaimFlowV2AppealDeadline(
    encounter,
    daysUntilDue
  )

  const patientId = String(
    encounter?.patientId ||
      encounter?.patient?.id ||
      encounter?.patient_id ||
      `missing-${encounterId}`
  )

  return {
    id: String(encounterId),
    // Carry the organization so the encounters grid can be org-filtered.
    organization_id: encounter?.organization_id ?? encounter?.organizationId,
    denialCodes: denialCodes.length > 0 ? denialCodes : undefined,
    tags: tags.length > 0 ? tags : undefined,
    contractId: contractId ?? undefined,
    appealDeadline: appealDeadline ?? undefined,
    payer: {
      id: String(payerId),
      name: String(payerName)
    },
    dateOfService,
    potentialAmount,
    billedAmount,
    paidAmount,
    deniedAmount,
    lastUpdated,
    deniedServicesCount,
    servicesCount,
    status,
    patientId,
    patientName: patientName || undefined,
    // Flattened aliases used by ListParams filter/sort mapping.
    'payer.id': String(payerId),
    'payer.name': String(payerName),
    checkin: dateOfService,
    'service_totals.potential_amount': potentialAmount,
    'service_totals.billed_amount': billedAmount,
    'service_totals.paid_amount': paidAmount,
    'service_totals.denied_amount': deniedAmount,
    updated_at: lastUpdated,
    denied_services_count: deniedServicesCount,
    service_count: servicesCount,
    claim_status: status,
    contract_id: contractId ?? undefined,
    appeal_deadline: appealDeadline ?? undefined,
    'patient.id': patientId,
    'patient.name': patientName || undefined
  }
}

function buildEncounterRowsFromLegacyClaims(claims) {
  const groupedByEncounterId = new Map()

  for (const claim of claims) {
    const encounterId =
      claim?.encounter?.id || claim?.encounterId || claim?.encounter_id

    if (!encounterId) {
      continue
    }

    if (!groupedByEncounterId.has(encounterId)) {
      groupedByEncounterId.set(encounterId, [])
    }

    groupedByEncounterId.get(encounterId).push(claim)
  }

  const rows = []

  for (const [encounterId, claimsForEncounter] of groupedByEncounterId) {
    const firstClaim = claimsForEncounter[0] || {}

    const payerName = extractPayerName(firstClaim)
    const payerId = extractPayerId(firstClaim, payerName)

    const patientId =
      firstClaim?.patient?.id || firstClaim?.patientId || `PAT-${encounterId}`

    const dateCandidates = claimsForEncounter
      .map(claim =>
        toISODateOnly(
          claim?.encounter?.checkin ||
            claim?.dateOfService ||
            claim?.date_of_service ||
            claim?.source_created_at ||
            claim?.source_modified_at
        )
      )
      .filter(Boolean)

    const sortedDateCandidates = [...dateCandidates].sort((left, right) =>
      String(left).localeCompare(String(right))
    )
    const dateOfService = sortedDateCandidates[0]

    const daysUntilDueCandidates = claimsForEncounter
      .map(claim => {
        const dueDate = deriveClaimDueDate(claim)
        const computedDays = calculateDaysUntilDueFromDueDate(dueDate)

        if (Number.isInteger(computedDays)) {
          return computedDays
        }

        if (Number.isInteger(claim?.daysUntilDue)) {
          return claim.daysUntilDue
        }

        if (Number.isInteger(claim?.days_until_due)) {
          return claim.days_until_due
        }

        return null
      })
      .filter(value => Number.isInteger(value))

    const potentialAmount = claimsForEncounter.reduce((total, claim) => {
      const value = Number(
        claim?.potentialAmount ?? claim?.potential_amount ?? claim?.deniedAmount
      )

      return Number.isFinite(value) ? total + value : total
    }, 0)

    // Sum the money columns across the encounter's claims (the encounter list
    // item requires numeric billed/paid/denied amounts).
    const sumClaimAmount = pick =>
      claimsForEncounter.reduce((total, claim) => {
        const value = Number(pick(claim))
        return Number.isFinite(value) ? total + value : total
      }, 0)
    const billedAmount = sumClaimAmount(
      claim =>
        claim?.billedAmount ??
        claim?.billed_amount ??
        claim?.service_totals?.billed_amount
    )
    const paidAmount = sumClaimAmount(
      claim =>
        claim?.paidAmount ??
        claim?.paid_amount ??
        claim?.service_totals?.paid_amount
    )
    const deniedAmount = sumClaimAmount(
      claim =>
        claim?.deniedAmount ??
        claim?.denied_amount ??
        claim?.service_totals?.denied_amount
    )

    const deniedServicesCount = claimsForEncounter.reduce((total, claim) => {
      const explicitCount = Number(
        claim?.deniedServicesCount ?? claim?.denied_services_count
      )
      if (Number.isFinite(explicitCount)) {
        return total + Math.max(0, Math.trunc(explicitCount))
      }

      const deniedAmount = Number(claim?.deniedAmount)
      return deniedAmount > 0 ? total + 1 : total
    }, 0)

    const servicesCount = claimsForEncounter.reduce((total, claim) => {
      const explicitCount = Number(claim?.servicesCount ?? claim?.service_count)
      if (Number.isFinite(explicitCount)) {
        return total + Math.max(0, Math.trunc(explicitCount))
      }

      if (Array.isArray(claim?.services)) {
        return total + claim.services.length
      }

      return total
    }, 0)

    const statuses = new Set(
      claimsForEncounter
        .map(claim => {
          const normalizedAppealStatus = normalizeAppealStatus(
            claim?.appealStatus ?? claim?.appeal_status
          )

          if (normalizedAppealStatus) {
            return normalizedAppealStatus
          }

          return mapLegacyStatusToAppealStatus(claim?.status, claim?.deniedAmount)
        })
        .filter(Boolean)
        .map(normalizeEncounterStatus)
    )

    const status =
      statuses.size === 1 ? Array.from(statuses)[0] : normalizeEncounterStatus('mixed')

    const lastUpdatedCandidates = claimsForEncounter
      .map(claim =>
        toISOStringSafe(
          claim?.lastUpdated || claim?.source_modified_at || claim?.source_created_at
        )
      )
      .filter(Boolean)

    const sortedLastUpdatedCandidates = [...lastUpdatedCandidates].sort((left, right) =>
      String(right).localeCompare(String(left))
    )
    const lastUpdated = sortedLastUpdatedCandidates[0]
    const patientName = formatEncounterPatientDisplayName(claimsForEncounter[0])
    const denialCodes = Array.from(
      new Set(
        claimsForEncounter.flatMap(claim =>
          extractEncounterDenialCodes(claim).map(item => item.code)
        )
      )
    )
    const tags = Array.from(
      new Set(claimsForEncounter.flatMap(claim => normalizeClaimFlowV2Tags(claim)))
    )

    rows.push(
      toClaimFlowV2EncounterRow({
        id: encounterId,
        organization_id: firstClaim?.organization_id,
        denialCodes,
        tags,
        payer: {
          id: payerId,
          name: payerName
        },
        dateOfService,
        daysUntilDue:
          daysUntilDueCandidates.length > 0
            ? Math.min(...daysUntilDueCandidates)
            : deterministicDaysUntilDue(encounterId),
        potentialAmount,
        billedAmount,
        paidAmount,
        deniedAmount,
        lastUpdated,
        deniedServicesCount,
        servicesCount,
        status,
        patientName: patientName || undefined,
        patientId
      })
    )
  }

  rows.sort((a, b) => {
    const dueDaysComparison = Number(a.daysUntilDue) - Number(b.daysUntilDue)
    if (dueDaysComparison !== 0) {
      return dueDaysComparison
    }

    return String(a.id).localeCompare(String(b.id))
  })

  return rows
}

function buildClaimFlowV2EncounterRows(db) {
  const rowsById = new Map()

  const seededEncountersV2 = Array.isArray(db?.encounters_v2) ? db.encounters_v2 : []
  for (const encounter of seededEncountersV2) {
    const row = toClaimFlowV2EncounterRow(encounter)
    rowsById.set(row.id, row)
  }

  if (rowsById.size === 0) {
    const legacyClaims = buildNormalizedClaims(db)
    const derivedRows = buildEncounterRowsFromLegacyClaims(legacyClaims)

    for (const row of derivedRows) {
      rowsById.set(row.id, row)
    }
  }

  if (rowsById.size === 0) {
    const fallbackRows = [
      {
        id: 'ENC-102938',
        payer: {
          id: 'payer-uhc',
          name: 'UnitedHealthcare'
        },
        dateOfService: '2026-02-15',
        daysUntilDue: 5,
        potentialAmount: 792,
        lastUpdated: '2026-02-15T00:00:00.000Z',
        deniedServicesCount: 2,
        servicesCount: 6,
        status: 'mixed',
        patientId: 'PAT-3001'
      },
      {
        id: 'ENC-001157',
        payer: {
          id: 'payer-aetna',
          name: 'Aetna'
        },
        dateOfService: '2026-02-15',
        daysUntilDue: 30,
        potentialAmount: 200,
        lastUpdated: '2026-01-05T00:00:00.000Z',
        deniedServicesCount: 1,
        servicesCount: 3,
        status: 'approved',
        patientId: 'PAT-3002'
      }
    ]

    for (const row of fallbackRows.map(toClaimFlowV2EncounterRow)) {
      rowsById.set(row.id, row)
    }
  }

  addMissingClaimFlowV2EncounterPotentialRevenueBucketFixtures(rowsById)
  addMissingClaimFlowV2EncounterStatusFixtures(rowsById)
  attachClaimFlowV2EncounterDenialCodeItems(db, rowsById)

  return attachClaimFlowV2ListMetadata(Array.from(rowsById.values()), db)
}

/**
 * Mirrors the real API's batched claims join: encounter rows carry rich
 * denialCodeItems (with payer descriptions when present) resolved from their
 * claims. Rows without a matching claim derive items from their seeded flat
 * codes (with fixture fallback descriptions). The flat `denialCodes` is a
 * query-time field in the real API, so rows never carry it in the payload.
 */
function attachClaimFlowV2EncounterDenialCodeItems(db, rowsById) {
  // Store each encounter's denial codes as the UNION across ALL of its claims
  // (matching the real backend: counts sum per code, first-seen description
  // wins). Collect every claim's items per encounter, then merge.
  const itemListsByEncounter = new Map()
  for (const claim of buildNormalizedClaims(db)) {
    const encounterId =
      claim?.encounter?.id || claim?.encounterId || claim?.encounter_id

    if (!encounterId) {
      continue
    }

    const items = extractEncounterDenialCodes(claim)
    if (items.length === 0) {
      continue
    }

    const key = String(encounterId)
    if (!itemListsByEncounter.has(key)) {
      itemListsByEncounter.set(key, [])
    }
    itemListsByEncounter.get(key).push(items)
  }

  for (const [key, itemLists] of itemListsByEncounter.entries()) {
    const row = rowsById.get(key)
    if (!row) {
      continue
    }

    rowsById.set(key, {
      ...row,
      denialCodeItems: mergeFakeDenialCodeItems(itemLists)
    })
  }

  // Rows the claims join did not cover: derive items from seeded flat codes,
  // then drop the flat field from every payload.
  for (const [key, row] of rowsById.entries()) {
    if (!row || typeof row !== 'object') {
      continue
    }

    const { denialCodes, ...rest } = row
    const items =
      !rest.denialCodeItems && Array.isArray(denialCodes)
        ? denialCodes
            .filter(code => typeof code === 'string' && code.length > 0)
            .map(code => ({
              code,
              count: 1,
              description: fakeDenialCodeFallbackDescription(code)
            }))
        : undefined

    rowsById.set(key, {
      ...rest,
      denialCodeItems:
        rest.denialCodeItems ?? (items && items.length > 0 ? items : undefined)
    })
  }
}

function toOptionalNumber(value) {
  if (value === null || value === undefined || value === '') {
    return undefined
  }

  const numericValue = Number(value)
  return Number.isFinite(numericValue) ? numericValue : undefined
}

/**
 * Fixture fallback descriptions per denial code, keyed by normalized code.
 * Mirrors the real resolver's `fallbackDescription` seam (a standardized
 * CARC/RARC dictionary): payer-provided adjustment text always wins; these only
 * fill gaps so every fake row shows a description like production data would.
 */
const FAKE_DENIAL_CODE_FALLBACK_DESCRIPTIONS = new Map([
  ['CO4', 'Procedure code is inconsistent with the modifier used'],
  ['CO16', 'Claim/service lacks information which is needed for adjudication'],
  ['CO18', 'Exact duplicate claim/service'],
  ['CO22', 'Care may be covered by another payer per coordination of benefits'],
  ['CO27', 'Expenses incurred after coverage terminated'],
  ['CO45', 'Charges exceed your contracted/legislated fee arrangement'],
  ['CO50', 'Non-covered services not deemed a medical necessity by the payer'],
  ['CO58', 'Treatment was deemed not medically necessary by the payer'],
  ['CO97', 'Service included in the allowance for another procedure billed on the same claim'],
  ['CO119', 'Benefit maximum for this time period has been reached'],
  ['CO151', 'Payment adjusted because the information submitted does not support this many services'],
  ['CO234', 'Procedure performed on the same day as another service; payment is not covered separately'],
  ['CO253', 'Sequestration - reduction in federal payment'],
  ['PR1', 'Deductible amount'],
  ['PR2', 'Coinsurance amount'],
  ['PR3', 'Co-payment amount'],
  ['PR204', 'Service not covered under the patient’s current benefit plan'],
  ['M51', 'Missing/incomplete/invalid procedure code(s)'],
  ['M76', 'Missing or incomplete prior authorization number'],
  ['M86', 'Service denied because payment already made for similar service'],
  ['M127', 'Missing patient medical record for this service'],
  ['N130', 'Consult plan benefit documents for restrictions on this service'],
  ['N290', 'Missing/incomplete/invalid rendering provider identifier'],
  ['B13', 'Previously paid; payment for this claim may be included in another payment'],
  ['B15', 'Service requires a qualifying service to be received and covered'],
  ['B16', 'New patient qualifications were not met']
])

function fakeDenialCodeFallbackDescription(code) {
  const normalized = String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')

  return FAKE_DENIAL_CODE_FALLBACK_DESCRIPTIONS.get(normalized)
}

// Sentinel emitted for adjustments that carry no CARC code — mirrors the
// canonical UNKNOWN_DENIAL_CODE_SENTINEL. It is a REAL stored value in
// denial_code_items.code, so it flows through display and the distinct facet
// like any other code (the frontend no longer pins it).
const FAKE_UNKNOWN_DENIAL_CODE = '(unknown)'

// A service is paid (approved) when it has no denied amount and a positive paid
// amount — mirrors the canonical isServicePaid. Denial codes are suppressed for
// paid services everywhere they surface.
function isFakeServicePaid(service) {
  const payment = service?.payment || {}
  const denied = Number(payment.denied_amount) || 0
  const paid = Number(payment.paid_amount) || 0
  return denied <= 0 && paid > 0
}

// Shape count/description maps into the sorted DenialCodeItem list (count desc,
// then code asc), filling gaps from the fixture fallback dictionary.
function fakeDenialCodeItemsFromCounts(codeCounts, codeDescriptions) {
  return Array.from(codeCounts.entries())
    .map(([code, count]) => ({
      code,
      count,
      description:
        codeDescriptions.get(code) ??
        fakeDenialCodeFallbackDescription(code) ??
        undefined
    }))
    .sort((left, right) => {
      if (right.count !== left.count) {
        return right.count - left.count
      }

      return left.code.localeCompare(right.code)
    })
}

// Aggregate a service list's CARC/RARC codes into denial-code items, mirroring
// the canonical resolveClaimDenialCodeItems: paid services are suppressed, each
// distinct code is counted once per adjustment, and an adjustment with no CARC
// contributes the '(unknown)' sentinel (alongside any RARC remark code).
function buildFakeDenialCodeItemsFromServices(
  services,
  { excludePaidServices = true } = {}
) {
  const codeCounts = new Map()
  const codeDescriptions = new Map()
  const list = Array.isArray(services) ? services : []

  for (const service of list) {
    if (excludePaidServices && isFakeServicePaid(service)) {
      continue
    }

    const adjustments = Array.isArray(service?.adjustments)
      ? service.adjustments
      : []

    for (const adjustment of adjustments) {
      const description =
        typeof adjustment?.description === 'string' &&
        adjustment.description.trim().length > 0
          ? adjustment.description.trim()
          : null

      const codes = new Set()
      let hasCarc = false

      const carc =
        typeof adjustment?.carc_code === 'string'
          ? adjustment.carc_code.trim()
          : ''
      if (carc.length > 0) {
        codes.add(carc)
        hasCarc = true
      }

      const rarc =
        typeof adjustment?.rarc_code === 'string'
          ? adjustment.rarc_code.trim()
          : ''
      if (rarc.length > 0) {
        codes.add(rarc)
      }

      if (!hasCarc) {
        codes.add(FAKE_UNKNOWN_DENIAL_CODE)
      }

      for (const code of codes) {
        codeCounts.set(code, (codeCounts.get(code) || 0) + 1)
        if (description !== null && !codeDescriptions.has(code)) {
          codeDescriptions.set(code, description)
        }
      }
    }
  }

  return fakeDenialCodeItemsFromCounts(codeCounts, codeDescriptions)
}

// Union denial-code item lists across an encounter's claims: sum counts per
// code, first-seen description wins. Mirrors the canonical merge on the write
// side (service-ai-claim `_merge_denial_code_items`).
function mergeFakeDenialCodeItems(itemLists) {
  const codeCounts = new Map()
  const codeDescriptions = new Map()

  for (const items of itemLists || []) {
    for (const item of items || []) {
      const code = typeof item?.code === 'string' ? item.code.trim() : ''
      if (code.length === 0) {
        continue
      }
      codeCounts.set(code, (codeCounts.get(code) || 0) + (Number(item.count) || 0))
      const description =
        typeof item?.description === 'string' &&
        item.description.trim().length > 0
          ? item.description.trim()
          : null
      if (description !== null && !codeDescriptions.has(code)) {
        codeDescriptions.set(code, description)
      }
    }
  }

  return fakeDenialCodeItemsFromCounts(codeCounts, codeDescriptions)
}

// Per-claim denial-code items: aggregate from the claim's (non-paid) services,
// then fall back to the claim's flat `denialCodes` when no adjustment-derived
// codes exist (seed-only claims_v2 rows carry only the flat array).
function extractEncounterDenialCodes(claim) {
  if (!claim || typeof claim !== 'object') {
    return []
  }

  const items = buildFakeDenialCodeItemsFromServices(claim.services)
  if (items.length > 0) {
    return items
  }

  const codeCounts = new Map()
  if (Array.isArray(claim.denialCodes)) {
    for (const code of claim.denialCodes) {
      if (typeof code !== 'string' || code.trim().length === 0) {
        continue
      }
      const normalizedCode = code.trim()
      codeCounts.set(normalizedCode, (codeCounts.get(normalizedCode) || 0) + 1)
    }
  }

  return fakeDenialCodeItemsFromCounts(codeCounts, new Map())
}

function buildClaimFlowV2EncounterClaimsRows(db, encounterId) {
  const rows = buildClaimFlowV2Rows(db)

  return rows.filter(row => {
    const rowEncounterId =
      row?.encounterId || row?.['encounter.id'] || row?.encounter?.id

    return String(rowEncounterId || '') === String(encounterId)
  })
}

function buildClaimFlowV2EncounterDetail(db, encounterId) {
  const rows = buildClaimFlowV2EncounterRows(db)
  const encounterRow = rows.find(row => String(row.id) === String(encounterId))

  if (!encounterRow) {
    return null
  }

  const normalizedClaims = buildNormalizedClaims(db)
  const encounterClaims = normalizedClaims.filter(claim => {
    const claimEncounterId =
      claim?.encounter?.id || claim?.encounterId || claim?.encounter_id

    return String(claimEncounterId || '') === String(encounterId)
  })

  const firstClaim = encounterClaims[0]
  const patientName = firstClaim ? formatEncounterPatientDisplayName(firstClaim) : ''

  const contractPolicyPlanId = firstClaim?.services?.find(service => {
    return (
      typeof service?.coverage?.policy_plan_id === 'string' &&
      service.coverage.policy_plan_id.trim().length > 0
    )
  })?.coverage?.policy_plan_id

  // Union across ALL the encounter's claims (matches the encounters list and the
  // real backend), not just the first claim.
  const denialCodes = mergeFakeDenialCodeItems(
    encounterClaims.map(claim => extractEncounterDenialCodes(claim))
  )
  const appealDeadline = encounterRow.appealDeadline

  return {
    // EncounterGetResponse is a discriminated union on `matchType`; a by-id
    // lookup is always the unique match.
    matchType: 'unique',
    ...encounterRow,
    claimId: firstClaim?.id || firstClaim?.claimId,
    patientName: patientName || encounterRow.patientName || undefined,
    providerNpi:
      typeof firstClaim?.provider?.npi === 'string' &&
      firstClaim.provider.npi.trim().length > 0
        ? firstClaim.provider.npi
        : undefined,
    billedAmount: toOptionalNumber(
      firstClaim?.billedAmount ?? firstClaim?.service_totals?.billed_amount
    ),
    allowedAmount: toOptionalNumber(
      firstClaim?.allowedAmount ?? firstClaim?.service_totals?.allowed_amount
    ),
    paidAmount: toOptionalNumber(
      firstClaim?.paidAmount ?? firstClaim?.service_totals?.paid_amount
    ),
    deniedAmount: toOptionalNumber(
      firstClaim?.deniedAmount ?? firstClaim?.service_totals?.denied_amount
    ),
    contractId:
      resolveClaimFlowV2ContractId(firstClaim, encounterId) ??
      encounterRow.contractId ??
      undefined,
    contractPolicyPlanId:
      typeof contractPolicyPlanId === 'string' && contractPolicyPlanId.trim().length > 0
        ? contractPolicyPlanId
        : undefined,
    appealDeadline: appealDeadline ?? undefined,
    denialCodes: denialCodes.length > 0 ? denialCodes : undefined,
    denialCodeItems: denialCodes.length > 0 ? denialCodes : undefined
  }
}

const TEMPORARY_SERVICE_FIXTURE_ID_PREFIX = 'temp-service-fixture-'

function normalizeServiceAppealStatus(value, deniedAmount) {
  const normalized = String(value || '').toLowerCase()

  if (normalized === 'mixed') {
    return 'mixed'
  }

  const parsedAppealStatus = normalizeAppealStatus(normalized)
  if (parsedAppealStatus) {
    return parsedAppealStatus
  }

  return mapLegacyStatusToAppealStatus(normalized, deniedAmount)
}

function toClaimFlowV2ServiceRow({ claim, service, serviceIndex = 0 }) {
  // Routing id: the claim's ES _id in the real backend; used for the details URL.
  const claimRoutingId = String(
    claim?._id || claim?.id || claim?.claimId || `CLM-${generateGuid()}`
  )
  // Display id: shown on the recovery timeline claim tag (mirrors the real
  // claim_services.claim_id), deliberately distinct from the routing id.
  const claimId = toFakeDisplayClaimId(claimRoutingId)
  const serviceBaseId = String(
    service?.id || service?.serviceId || `service-${serviceIndex + 1}`
  )
  const serviceId = `${serviceBaseId}_${claimRoutingId}`

  const payerName = extractPayerName(claim)
  const payerId = extractPayerId(claim, payerName)

  const patientId =
    claim?.patient?.id || claim?.patientId || `missing-patient-${claimId}`
  const patientName =
    claim?.patient?.firstname ||
    claim?.patientName ||
    `Patient ${String(patientId).slice(-4)}`

  const claimStatus = String(claim?.status || claim?.claimStatus || 'created')

  const billedAmountRaw =
    service?.payment?.billed_amount ??
    claim?.billedAmount ??
    claim?.service_totals?.billed_amount
  const allowedAmountRaw =
    service?.payment?.allowed_amount ??
    claim?.allowedAmount ??
    claim?.service_totals?.allowed_amount
  const paidAmountRaw =
    service?.payment?.paid_amount ??
    claim?.paidAmount ??
    claim?.service_totals?.paid_amount
  const deniedAmountRaw =
    service?.payment?.denied_amount ??
    claim?.deniedAmount ??
    claim?.service_totals?.denied_amount
  const potentialAmountRaw =
    service?.payment?.potential_amount ??
    claim?.potentialAmount ??
    claim?.service_totals?.potential_amount ??
    deniedAmountRaw

  const billedAmount = Number.isFinite(Number(billedAmountRaw))
    ? Number(billedAmountRaw)
    : null
  const allowedAmount = Number.isFinite(Number(allowedAmountRaw))
    ? Number(allowedAmountRaw)
    : null
  const paidAmount = Number.isFinite(Number(paidAmountRaw))
    ? Number(paidAmountRaw)
    : null
  const deniedAmount = Number.isFinite(Number(deniedAmountRaw))
    ? Number(deniedAmountRaw)
    : null
  const potentialAmount = Number.isFinite(Number(potentialAmountRaw))
    ? Number(potentialAmountRaw)
    : null

  const nowIso = new Date().toISOString()
  const serviceStart =
    toISOStringSafe(
      service?.dates?.start ||
        service?.dates?.service ||
        claim?.dateOfService ||
        claim?.source_modified_at ||
        claim?.lastUpdated
    ) || nowIso
  const serviceEnd =
    toISOStringSafe(service?.dates?.end || service?.dates?.service) || serviceStart

  const dueDate = deriveClaimDueDate(claim)
  const computedDaysUntilDue = calculateDaysUntilDueFromDueDate(dueDate)
  const daysUntilDue = Number.isInteger(computedDaysUntilDue)
    ? computedDaysUntilDue
    : Number.isInteger(claim?.daysUntilDue)
      ? claim.daysUntilDue
      : Number.isInteger(claim?.days_until_due)
        ? claim.days_until_due
        : deterministicDaysUntilDue(serviceId)

  const adjustments = Array.isArray(service?.adjustments) ? service.adjustments : []
  const carcCodes = adjustments
    .map(adjustment => adjustment?.carc_code)
    .filter(value => typeof value === 'string' && value.length > 0)
  const rarcCodes = adjustments
    .map(adjustment => adjustment?.rarc_code)
    .filter(value => typeof value === 'string' && value.length > 0)

  const fallbackDenialCodes = Array.isArray(claim?.denialCodes)
    ? claim.denialCodes.filter(code => typeof code === 'string' && code.length > 0)
    : []

  const denialCode =
    carcCodes[0] || rarcCodes[0] || fallbackDenialCodes[0] || null

  // Per-service denial-code items — each claim_services row carries its OWN
  // aggregated denial_code_items now (paid services suppressed, '(unknown)'
  // sentinel). This is what the services grid/detail and the services
  // denial-codes filter read.
  const serviceDenialCodeItems = buildFakeDenialCodeItemsFromServices([service])

  const coverageOutcome =
    service?.coverage?.coverage_outcome ||
    (Number(deniedAmount ?? 0) > 0 ? 'denied' : 'covered')

  const appealStatus = normalizeServiceAppealStatus(
    claim?.appealStatus ?? claim?.appeal_status ?? claimStatus,
    deniedAmount
  )

  const procedureCode =
    service?.procedure?.value ? String(service.procedure.value) : undefined
  const procedureType =
    service?.procedure?.type ? String(service.procedure.type) : 'cpt'
  // The analysed claim_services index does not carry a service line number yet
  // (the submission's lineNumber is dropped upstream in the analysis pipeline),
  // so this field is absent: the column renders "—" and the service_line
  // distinct filter is empty — matching staging. No procedure-type fallback
  // (AI-14325). Wire this to the real field once the pipeline propagates it.
  const serviceLine = undefined

  // The "Appeal Deadline"/"Days Until Due" columns derive from the claim's due
  // date (daysUntilDue above is already claim-scoped), so surface a deadline off
  // it — same anchoring as the claim and encounter rows.
  const appealDeadline = fakeAppealDeadlineFromDaysUntilDue(daysUntilDue)

  // "Last Updated" (sourceModifiedAt/lastUpdated) is inherited from the owning
  // claim — claim_services rows don't carry their own modified timestamp.
  const lastUpdated =
    toISOStringSafe(
      claim?.lastUpdated ||
        claim?.updated_at ||
        claim?.source_modified_at ||
        claim?.source_created_at
    ) || serviceStart

  // Provider NPI is sourced from the claim/encounter provider (claim_services
  // doesn't denormalize provider.npi yet). Synthesize a stable value per claim
  // when the fixture omits it so the column renders.
  const providerNpi = String(
    claim?.provider?.npi ||
      claim?.rendering_provider?.npi ||
      claim?.billing_provider?.npi ||
      service?.provider?.npi ||
      fakeProviderNpiFromSeed(claimRoutingId)
  )

  return {
    id: serviceId,
    // Carry the owning claim's organization so the services grid can be org-filtered.
    organization_id: claim?.organization_id ?? claim?.organizationId,
    organizationId: claim?.organizationId ?? claim?.organization_id,
    providerNpi,
    lastUpdated,
    appealDeadline,
    appeal_deadline: appealDeadline,
    claimId,
    // Routing id carried alongside the display claimId so the recovery timeline
    // can link the tag to the claim details page (mirrors the backend's
    // RecoveryTimelineService.resolveClaimEsIdMap lookup).
    claimRoutingId,
    encounterId:
      claim?.encounter?.id || claim?.encounterId || claim?.encounter_id || undefined,
    description: service?.procedure?.description || 'Service line item',
    procedureCode,
    procedureType,
    serviceLine,
    denialCode,
    denialCodeItems:
      serviceDenialCodeItems.length > 0 ? serviceDenialCodeItems : undefined,
    daysUntilDue,
    billedAmount,
    allowedAmount,
    paidAmount,
    deniedAmount,
    potentialAmount,
    claimStatus,
    appealStatus,
    carcCodes,
    rarcCodes,
    serviceStart,
    serviceEnd,
    coverageOutcome,
    patientId: String(patientId),
    patientName: String(patientName),
    payer: {
      id: String(payerId),
      name: String(payerName)
    },
    // Additional fields for fake ListParams filtering/sorting mappings.
    serviceBaseId,
    encounter_id:
      claim?.encounter?.id || claim?.encounterId || claim?.encounter_id || undefined,
    claim_status: claimStatus,
    days_until_due: daysUntilDue,
    appeal_status: appealStatus,
    service_line: serviceLine,
    denial_code: denialCode,
    'payer.id': String(payerId),
    'payer.name': String(payerName),
    procedure: {
      value: procedureCode,
      type: procedureType
    },
    payment: {
      billed_amount: billedAmount,
      allowed_amount: allowedAmount,
      paid_amount: paidAmount,
      denied_amount: deniedAmount,
      potential_amount: potentialAmount
    },
    dates: {
      start: serviceStart,
      end: serviceEnd
    },
    coverage: {
      coverage_outcome: coverageOutcome
    }
  }
}

function buildClaimFlowV2ServiceRows(db) {
  const rowsById = new Map()
  const claims = buildNormalizedClaims(db)

  for (const claim of claims) {
    const services = Array.isArray(claim?.services) ? claim.services : []

    for (const [index, service] of services.entries()) {
      const row = toClaimFlowV2ServiceRow({
        claim,
        service,
        serviceIndex: index
      })
      rowsById.set(row.id, row)
    }
  }

  if (rowsById.size === 0) {
    const fallbackClaim = claims[0] || {
      id: 'fixture-claim-001',
      payer: {
        id: 'fixture-payer',
        name: 'Fixture Payer'
      },
      patient: {
        id: 'fixture-patient',
        firstname: 'Fixture'
      },
      status: 'created',
      deniedAmount: 125,
      potentialAmount: 125
    }

    const fallbackClaimId = String(
      fallbackClaim?.id || fallbackClaim?.claimId || 'fixture-claim-001'
    )

    const fallbackRow = toClaimFlowV2ServiceRow({
      claim: fallbackClaim,
      service: {
        id: `${TEMPORARY_SERVICE_FIXTURE_ID_PREFIX}${fallbackClaimId}`,
        procedure: {
          type: 'cpt',
          value: '99213',
          description: 'Temporary service fixture row for fake API testing'
        },
        payment: {
          billed_amount:
            fallbackClaim?.billedAmount ??
            fallbackClaim?.service_totals?.billed_amount ??
            300,
          paid_amount:
            fallbackClaim?.paidAmount ??
            fallbackClaim?.service_totals?.paid_amount ??
            0,
          denied_amount:
            fallbackClaim?.deniedAmount ??
            fallbackClaim?.service_totals?.denied_amount ??
            125,
          potential_amount:
            fallbackClaim?.potentialAmount ??
            fallbackClaim?.service_totals?.potential_amount ??
            125
        },
        adjustments: [
          {
            carc_code: '45'
          }
        ]
      },
      serviceIndex: 0
    })

    rowsById.set(fallbackRow.id, fallbackRow)
  }

  return attachClaimFlowV2ListMetadata(Array.from(rowsById.values()), db)
}

app.get('/beta/claims', async (req, res) => {
  await waitABit()

  const failingSort = shouldFailClaimsV2Sort(req.query)

  if (failingSort) {
    return res.status(500).json({
      error: `Fake mode configured to fail Claim Flow v2 claims sorting for field '${failingSort.field}'`
    })
  }

  const db = loadDatabase(req)
  const rows = buildClaimFlowV2Rows(db)
  res.json(buildListParamsResponse(rows, req.query))
})

/**
 * Builds a recovery timeline response from service rows.
 * Mirrors the backend RecoveryTimelineService.buildTimeline() logic.
 * @param {Array} serviceRows - Flat array of service row objects with claimId, dates, payment.
 * @param {string} [filterToServiceId] - If provided, scopes serviceLines/summary to this service only.
 * @returns {object} RecoveryTimelineResponse shape.
 */
function buildRecoveryTimeline(serviceRows, filterToServiceId) {
  // Deduplicate by service baseId (composite IDs include _claimId suffix)
  const uniqueMap = new Map()
  for (const row of serviceRows) {
    const baseId = row.serviceBaseId || row.id
    if (!uniqueMap.has(baseId)) {
      uniqueMap.set(baseId, row)
    }
  }
  const uniqueServices = [...uniqueMap.values()]

  if (uniqueServices.length === 0) {
    const today = new Date().toISOString().slice(0, 10)
    return {
      currency: 'USD',
      range: { from: today, to: today, granularity: 'day' },
      summary: { allowedAmount: 0, recoveredAmount: 0, recoveryRate: 0 },
      claims: [],
      serviceLines: []
    }
  }

  // Group services by claim (keyed by the display claim id) and remember each
  // claim's routing id so the marker can link to the claim details page.
  const claimServiceMap = new Map()
  const claimRoutingIdByDisplayId = new Map()
  for (const svc of uniqueServices) {
    const claimId = svc.claimId || 'unknown'
    if (!claimRoutingIdByDisplayId.has(claimId)) {
      claimRoutingIdByDisplayId.set(claimId, svc.claimRoutingId || claimId)
    }
    const bucket = claimServiceMap.get(claimId) || []
    bucket.push(svc)
    claimServiceMap.set(claimId, bucket)
  }

  // Representative date per claim (earliest service start)
  const claimDateMap = new Map()
  for (const [claimId, claimServices] of claimServiceMap) {
    const earliest = claimServices.reduce((min, s) => {
      const d = s.dates?.start || s.serviceStart || ''
      return d < min ? d : min
    }, claimServices[0].dates?.start || claimServices[0].serviceStart || '')
    claimDateMap.set(claimId, earliest.slice(0, 10))
  }

  // Sort claim IDs by date
  const sortedClaimIds = [...claimServiceMap.keys()].sort((a, b) =>
    (claimDateMap.get(a) || '').localeCompare(claimDateMap.get(b) || '')
  )
  const sortedClaimDates = sortedClaimIds.map(id => claimDateMap.get(id) || '')

  // Stagger same-day claims so their ReferenceLine tags don't overlap on the
  // chart. Claims sharing a calendar date get 6-hour offsets within that day
  // (00:00, 06:00, 12:00, 18:00 UTC). The tooltip formatter truncates to the
  // date portion so the label still reads as the original date.
  const MS_PER_HOUR = 60 * 60 * 1000
  const dateSlotsUsed = new Map() // date string -> next slot index
  const claimDisplayDate = new Map() // claimId -> ISO string used for chart x position
  for (const claimId of sortedClaimIds) {
    const date = claimDateMap.get(claimId) || ''
    const slot = dateSlotsUsed.get(date) ?? 0
    dateSlotsUsed.set(date, slot + 1)
    const baseMs = new Date(`${date}T00:00:00Z`).getTime()
    const offsetMs = slot * 6 * MS_PER_HOUR
    const isoWithOffset = new Date(baseMs + offsetMs).toISOString().replace(/\.\d{3}Z$/, 'Z')
    claimDisplayDate.set(claimId, isoWithOffset)
  }

  // Scope to target service if filtering
  const targetServices = filterToServiceId
    ? uniqueServices.filter(s => String(s.id) === String(filterToServiceId) || String(s.serviceBaseId) === String(filterToServiceId))
    : uniqueServices

  // If filterToServiceId didn't match by full id, try matching the base id portion
  const resolvedTargets = targetServices.length > 0
    ? targetServices
    : uniqueServices.filter(s => String(s.id).startsWith(String(filterToServiceId)))

  const finalTargets = resolvedTargets.length > 0 ? resolvedTargets : uniqueServices

  // Build claim markers using staggered display dates, with per-claim financials.
  const claims = sortedClaimIds.map(claimId => {
    const claimServices = claimServiceMap.get(claimId) || []
    // Only include services that are in the filtered target set (when a
    // specific service is requested, the tooltip should reflect that scope).
    const relevantServices = claimServices.filter(s => finalTargets.includes(s))
    const billedAmount = relevantServices.reduce(
      (sum, s) => sum + (s.allowedAmount ?? s.payment?.allowed_amount ?? 0),
      0
    )
    const recoveredAmount = relevantServices.reduce(
      (sum, s) => sum + (s.paidAmount ?? s.payment?.paid_amount ?? 0),
      0
    )
    const deniedAmount = Math.max(0, billedAmount - recoveredAmount)
    return {
      // Routing id: the claim's ES _id in the real backend, used for the
      // details URL. Resolved from the service row's claimRoutingId.
      id: claimRoutingIdByDisplayId.get(claimId) || claimId,
      // Display id: shown on the tag (the `<routingId>--displayid` value).
      claimId,
      date: claimDisplayDate.get(claimId) || claimDateMap.get(claimId) || '',
      billedAmount,
      deniedAmount,
      recoveredAmount
    }
  })

  // Build step-function points per service line
  const serviceLines = finalTargets.map(svc => {
    const ownClaimId = svc.claimId || 'unknown'
    const ownClaimDate = claimDateMap.get(ownClaimId) || ''
    const paidAmount = svc.paidAmount ?? svc.payment?.paid_amount ?? 0

    // A service line with no payment has no recovery events, so the real
    // backend returns an empty points array (there is no step function to
    // plot). Mirror that here: synthesizing zero-value points would hide the
    // $0-paid bug this fixture is meant to exercise.
    const points =
      paidAmount > 0
        ? sortedClaimDates.map(date => ({
            date,
            recoveredAmount: date >= ownClaimDate ? paidAmount : 0
          }))
        : []

    const procedureCode = svc.procedureCode || svc.procedure?.value || ''
    const procedureType = svc.procedureType || svc.procedure?.type || 'cpt'
    const label = procedureCode
      ? `${procedureType}-${procedureCode}`
      : svc.id

    return {
      id: svc.id,
      label,
      claimId: ownClaimId,
      points
    }
  })

  // Summary
  const allowedAmount = finalTargets.reduce(
    (sum, s) => sum + (s.allowedAmount ?? s.payment?.allowed_amount ?? 0),
    0
  )
  const recoveredAmount = finalTargets.reduce(
    (sum, s) => sum + (s.paidAmount ?? s.payment?.paid_amount ?? 0),
    0
  )
  const recoveryRate = allowedAmount > 0 ? recoveredAmount / allowedAmount : 0

  // Range spans the full encounter
  const allDates = uniqueServices
    .flatMap(s => [s.dates?.start || s.serviceStart, s.dates?.end || s.serviceEnd])
    .filter(Boolean)
    .map(d => d.slice(0, 10))
    .sort()

  const rangeFrom = allDates[0] || new Date().toISOString().slice(0, 10)
  const rangeTo = allDates[allDates.length - 1] || rangeFrom

  // Granularity
  const fromMs = new Date(`${rangeFrom}T00:00:00Z`).getTime()
  const toMs = new Date(`${rangeTo}T00:00:00Z`).getTime()
  const daysDiff = (toMs - fromMs) / (1000 * 60 * 60 * 24)
  const granularity = daysDiff <= 90 ? 'day' : daysDiff <= 365 ? 'week' : 'month'

  return {
    currency: 'USD',
    range: { from: rangeFrom, to: rangeTo, granularity },
    summary: { allowedAmount, recoveredAmount, recoveryRate },
    claims,
    serviceLines
  }
}

app.get('/beta/encounters', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const rows = buildClaimFlowV2EncounterRows(db)
  res.json(buildListParamsResponse(rows, req.query))
})

app.get('/beta/encounters/:encounterId/claims', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const rows = buildClaimFlowV2EncounterClaimsRows(db, req.params.encounterId)
  res.json(buildListParamsResponse(rows, req.query))
})

app.get('/beta/encounters/:encounterId', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const encounter = buildClaimFlowV2EncounterDetail(db, req.params.encounterId)

  if (!encounter) {
    return res
      .status(404)
      .json({ error: `Encounter ${req.params.encounterId} not found` })
  }

  return res.json(encounter)
})

app.get('/beta/encounters/:encounterId/timeline', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const encounterId = req.params.encounterId

  // IDs containing "MISSING" are intentional empty-state demo fixtures.
  if (String(encounterId).toUpperCase().includes('MISSING')) {
    const today = new Date().toISOString().slice(0, 10)
    return res.json({
      currency: 'USD',
      range: { from: today, to: today, granularity: 'day' },
      summary: { allowedAmount: 0, recoveredAmount: 0, recoveryRate: 0 },
      claims: [],
      serviceLines: []
    })
  }

  const serviceRows = buildClaimFlowV2ServiceRows(db)

  // Filter services belonging to this encounter
  const encounterServices = serviceRows.filter(
    row => String(row.encounterId || row.encounter_id || '') === String(encounterId)
  )

  const timeline = buildRecoveryTimeline(encounterServices)
  return res.json(timeline)
})

app.get('/beta/services', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const rows = buildClaimFlowV2ServiceRows(db)
  res.json(buildListParamsResponse(rows, req.query))
})

app.get('/beta/services/:serviceId', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const rows = buildClaimFlowV2ServiceRows(db)
  const serviceId = String(req.params.serviceId)
  const orgId = req.query.orgId ? String(req.query.orgId) : undefined
  const claimId = req.query.claimId ? String(req.query.claimId) : undefined

  // Match by the service's business id. The list links carry the base service
  // id (serviceBaseId); older/direct links use the composite row id. A base id
  // can repeat across claim versions and organizations, so narrow by the org
  // and claim scope the list passes — mirroring the real getServiceDetails,
  // which filters claim_services by `id` + `organization_id` (with a claim
  // fallback) and only disambiguates when no org is given.
  let matches = rows.filter(
    row =>
      String(row.serviceBaseId) === serviceId || String(row.id) === serviceId
  )
  if (orgId) {
    matches = matches.filter(row => String(row.organization_id) === orgId)
  }
  if (claimId) {
    matches = matches.filter(
      row =>
        String(row.claimRoutingId) === claimId ||
        String(row.claimId) === claimId ||
        String(row.claim_id) === claimId
    )
  }

  if (matches.length === 0) {
    return res.status(404).json({ error: `Service ${serviceId} not found` })
  }

  // ServiceGetResponse is a discriminated union on `matchType`. Multiple rows
  // share a business id only across organizations; when the caller gave no
  // orgId, hand back the candidates so the UI can disambiguate.
  if (matches.length > 1 && !orgId) {
    return res.json({
      matchType: 'ambiguous',
      serviceId,
      matches: matches.map(row => ({
        ...row,
        organizationId: row.organization_id
      }))
    })
  }

  return res.json({ matchType: 'unique', ...matches[0] })
})

app.get('/beta/services/:serviceId/timeline', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const serviceId = req.params.serviceId

  // IDs containing "MISSING" are intentional empty-state demo fixtures.
  if (String(serviceId).toUpperCase().includes('MISSING')) {
    const today = new Date().toISOString().slice(0, 10)
    return res.json({
      currency: 'USD',
      range: { from: today, to: today, granularity: 'day' },
      summary: { allowedAmount: 0, recoveredAmount: 0, recoveryRate: 0 },
      claims: [],
      serviceLines: []
    })
  }

  const serviceRows = buildClaimFlowV2ServiceRows(db)
  const orgId = req.query.orgId ? String(req.query.orgId) : undefined
  const claimId = req.query.claimId ? String(req.query.claimId) : undefined

  // Resolve the target service by its base or composite id, scoped by org/claim
  // — the list links carry the base service id, same as the detail endpoint.
  let candidates = serviceRows.filter(
    row =>
      String(row.serviceBaseId) === String(serviceId) ||
      String(row.id) === String(serviceId)
  )
  if (orgId) {
    candidates = candidates.filter(row => String(row.organization_id) === orgId)
  }
  if (claimId) {
    candidates = candidates.filter(
      row =>
        String(row.claimRoutingId) === claimId ||
        String(row.claimId) === claimId ||
        String(row.claim_id) === claimId
    )
  }
  const targetService = candidates[0]

  if (!targetService) {
    return res
      .status(404)
      .json({ error: `Service ${serviceId} not found` })
  }

  const encounterId = targetService.encounterId || targetService.encounter_id

  // Get all services for the same encounter for claim reference lines
  const encounterServices = encounterId
    ? serviceRows.filter(
        row => String(row.encounterId || row.encounter_id || '') === String(encounterId)
      )
    : [targetService]

  const timeline = buildRecoveryTimeline(encounterServices, targetService.id)
  return res.json(timeline)
})

app.post('/feedback', async (_req, res) => {
  await waitABit()
  return res.json({ status: 'success' })
})

function transformClaimDetail(claim) {
  // Routing id stays as the claim's id; the display id is formatted distinctly
  // so the detail page matches the list/timeline (`<routingId>--displayid`).
  claim.id = claim.id || claim.claimId
  claim.claimId = toFakeDisplayClaimId(claim.id)

  // encounter - required object with at least an id
  if (!claim.encounter) {
    claim.encounter = { id: claim.encounterId || claim.encounter_id || `ENC-${claim.id}` }
  }

  // organization_id - required string
  if (!claim.organization_id) {
    claim.organization_id = claim.organizationId || 'org-001'
  }

  // patient - ensure firstname and lastname exist
  if (!claim.patient) {
    claim.patient = { id: 'unknown', firstname: 'Unknown', lastname: 'Patient' }
  } else {
    if (!claim.patient.firstname || !claim.patient.lastname) {
      // Attempt to derive from a combined "name" field
      const fullName = claim.patient.name || ''
      const nameParts = fullName.trim().split(/\s+/)
      if (!claim.patient.firstname) {
        claim.patient.firstname = nameParts[0] || 'Unknown'
      }
      if (!claim.patient.lastname) {
        claim.patient.lastname = nameParts.slice(1).join(' ') || 'Patient'
      }
    }
  }

  // Add required fields that may be missing from database
  // summary - human-readable summary
  if (!claim.summary) {
    const patientName = claim.patient
      ? `${claim.patient.firstname || ''} ${claim.patient.lastname || ''}`.trim()
      : 'Unknown Patient'
    const payerName = typeof claim.payer === 'string'
      ? claim.payer
      : (claim.payer?.name || 'Unknown Payer')
    claim.summary = `Claim for ${patientName} with ${payerName}`
  }

  // provider - rendering/billing provider information
  if (!claim.provider) {
    claim.provider = {
      firstname: 'John',
      lastname: 'Provider',
      npi: '1234567890'
    }
  }

  // created_at - timestamp when claim record was created
  if (!claim.created_at) {
    claim.created_at = claim.source_created_at || claim.source_modified_at || new Date().toISOString()
  }

  // updated_at - timestamp of most recent update
  if (!claim.updated_at) {
    claim.updated_at = claim.source_modified_at || claim.created_at || new Date().toISOString()
  }

  // services - ensure it's an array (even if empty)
  if (!claim.services) {
    claim.services = []
  }

  // If services are empty but we have denial codes, generate synthetic services
  // This ensures denial codes show up in the claim details modal
  if (claim.services.length === 0 && claim.denialCodes && claim.denialCodes.length > 0) {
    // Group denial codes to distribute across services
    const codesPerService = Math.ceil(claim.denialCodes.length / Math.max(1, Math.floor(claim.denialCodes.length / 2)))
    const numServices = Math.ceil(claim.denialCodes.length / codesPerService)

    // Generate a service date based on the claim's source_modified_at or current date
    const serviceDate = claim.source_modified_at || new Date().toISOString()
    const serviceDateOnly = serviceDate.split('T')[0] // YYYY-MM-DD format

    for (let i = 0; i < numServices; i++) {
      const serviceCodes = claim.denialCodes.slice(i * codesPerService, (i + 1) * codesPerService)
      const serviceDeniedAmount = Math.round((claim.deniedAmount || 0) / numServices)

      claim.services.push({
        id: `service-${i + 1}`,
        line_number: i + 1,
        procedure: {
          type: 'cpt',
          value: ['99213', '99214', '99215', '99203', '99204'][i % 5], // Common CPT codes
          description: 'Office/outpatient visit'
        },
        dates: {
          service: serviceDateOnly,
          start: serviceDate,
          end: serviceDate,
          created_at: serviceDate,
          updated_at: serviceDate
        },
        diagnosis: [], // Empty array for diagnosis codes
        payment: {
          billed_amount: Math.round((claim.billedAmount || 0) / numServices),
          allowed_amount: 0,
          paid_amount: 0,
          denied_amount: serviceDeniedAmount,
          potential_amount: serviceDeniedAmount
        },
        adjustments: serviceCodes.map((code, idx) => ({
          carc_code: code.match(/^(CO|PR|OA|PI)/i) ? code : undefined,
          rarc_code: !code.match(/^(CO|PR|OA|PI)/i) ? code : undefined,
          amount: Math.round(serviceDeniedAmount / serviceCodes.length),
          description: `Adjustment for ${code}`,
          nature: 'denial', // Required field: nature of the adjustment
          type: 'contractual', // Required field: type of adjustment
          created_at: serviceDate // Required field: when adjustment was created
        }))
      })
    }
  }

  // Normalize all services to ensure required fields are present
  const claimDate = claim.source_modified_at || claim.created_at || new Date().toISOString()
  const recCreatedAt = toISOStringSafe(claimDate) || new Date().toISOString()
  for (const service of claim.services) {
    // diagnosis - required array
    if (!Array.isArray(service.diagnosis)) {
      service.diagnosis = []
    }

    // Give denied service lines a rich recommendation so the Appeal Comparison
    // and Documents Needed cards have data to render (paid lines get none — they
    // have no actionable denial). Shape mirrors serviceRecommendation so the
    // claim-detail parse keeps it: a corrected procedure + an added diagnosis
    // drive the comparison diff, and enhanced_recommendation.documentation_needed
    // drives the docs card.
    const svcDeniedAmount = Number(service?.payment?.denied_amount) || 0
    if (svcDeniedAmount > 0 && !service.recommendation) {
      const originalProcedure = service?.procedure?.value || '99213'
      const recommendedProcedure =
        originalProcedure === '99214' ? '99215' : '99214'
      service.recommendation = {
        created_at: recCreatedAt,
        confidence_score: 0.86,
        payment: { ...(service.payment || {}) },
        diagnosis: [
          {
            value: 'M25.511',
            type: 'ICD10',
            description: 'Pain in right shoulder'
          }
        ],
        procedure: {
          value: recommendedProcedure,
          type: 'CPT',
          description: 'Office/outpatient visit, higher complexity'
        },
        summary:
          'Recommend correcting the procedure level and appealing with supporting documentation.',
        enhanced_recommendation: {
          reference_id: String(service.id),
          action_path: 'appeal_admin',
          denial_root_cause: 'medical_necessity',
          reasoning:
            'Documentation supports a higher level of service and medical necessity for the billed procedure.',
          policy_evidence: [
            'Payer medical policy MP-2043 §3.2: moderate-to-high complexity office visits are covered when documentation supports medical necessity.'
          ],
          clinical_support_points: [
            'Chart notes document a detailed history and examination.',
            'The provider documented medical decision-making of moderate complexity.'
          ],
          recommended_icd10_codes: ['M25.511', 'Z79.899'],
          recommended_procedure_code: recommendedProcedure,
          appeal_arguments: [
            "The denied line meets the payer's medical-necessity criteria per MP-2043.",
            'Supporting clinical documentation omitted from the original submission is attached.'
          ],
          appeal_strength: 'strong',
          documentation_needed: [
            'Physician progress notes for the date of service',
            'Signed office-visit encounter note',
            'Diagnostic results supporting medical necessity'
          ],
          summary:
            'Appeal with corrected coding and supporting clinical documentation.',
          confidence_score: 0.86
        }
      }
    }

    // coverage - required object with specific enum values and sub-fields
    if (!service.coverage) {
      service.coverage = {}
    }
    const validCoverageOutcomes = [
      'meets_medical_policy',
      'not_covered_by_medical_policy',
      'dx_not_supported_by_policy',
      'uncertain'
    ]
    if (!validCoverageOutcomes.includes(service.coverage.coverage_outcome)) {
      // Map common shorthand values to valid enum values
      const outcomeMap = {
        covered: 'meets_medical_policy',
        partial: 'not_covered_by_medical_policy',
        denied: 'not_covered_by_medical_policy'
      }
      service.coverage.coverage_outcome =
        outcomeMap[service.coverage.coverage_outcome] || 'uncertain'
    }
    if (!service.coverage.coverage_reason) {
      service.coverage.coverage_reason = ''
    }
    if (service.coverage.confidence == null) {
      service.coverage.confidence = 0.5
    }
    // code_support shape per
    // library-nodejs-common/library-common-resources/src/schemas/claims/entities/coverage.ts
    // Required: cpt_supported, dx_supported_any, matched_dx_codes, policy_icd10_count.
    // Defaults are deliberately conservative ("supported / no matches / unknown
    // policy size") so existing fixtures without AI-pipeline data still parse.
    if (!service.coverage.code_support) {
      service.coverage.code_support = {}
    }
    const codeSupport = service.coverage.code_support
    if (typeof codeSupport.cpt_supported !== 'boolean') {
      codeSupport.cpt_supported = codeSupport.cpt_in_policy ?? true
    }
    if (typeof codeSupport.dx_supported_any !== 'boolean') {
      codeSupport.dx_supported_any = codeSupport.icd_in_policy ?? true
    }
    if (!Array.isArray(codeSupport.matched_dx_codes)) {
      codeSupport.matched_dx_codes = []
    }
    if (typeof codeSupport.policy_icd10_count !== 'number') {
      codeSupport.policy_icd10_count = 0
    }
    // Drop the legacy shorthand fields once they've been migrated.
    delete codeSupport.cpt_in_policy
    delete codeSupport.icd_in_policy

    // adjustments - ensure each has required fields
    if (Array.isArray(service.adjustments)) {
      for (const adj of service.adjustments) {
        if (!adj.nature) adj.nature = 'paid-or-adjusted'
        if (!adj.type) adj.type = 'payment-adjustment'
        if (!adj.created_at) adj.created_at = claimDate
        if (adj.amount == null) adj.amount = 0
      }
    } else {
      service.adjustments = []
    }
  }

  return claim
}

function resolveClaimDetailById(db, claimId) {
  // First, try to find the claim in the full normalized set (includes test claims) by id
  const allClaims = buildNormalizedClaims(db)
  const claim = allClaims.find(c => String(c.id) === String(claimId))
  if (claim) {
    return transformClaimDetail({ ...claim })
  }

  // Claim Flow v2 list rows are stored separately in claims_v2, so detail lookup
  // must fall back to that source when no legacy/detail claim entry exists.
  const allClaimsV2 = buildNormalizedClaimsV2(db)
  const claimV2 = allClaimsV2.find(c => String(c.id) === String(claimId))
  if (claimV2) {
    return transformClaimDetail({ ...claimV2 })
  }

  // Fallback: Check if the scenario has a static claim data object
  if (db.claim) {
    if (typeof db.claim === 'object') {
      const staticClaim = transformClaimDetail({ ...db.claim })
      // Override id to match the requested routing id from the URL.
      staticClaim.id = claimId
      staticClaim.claimId = toFakeDisplayClaimId(claimId)
      return staticClaim
    }

    if (typeof db.claim === 'string' && db.claim.endsWith('.json')) {
      // load the referenced json file
      const claimFilePath = path.join(__dirname, `${db.claim}`)
      if (fs.existsSync(claimFilePath)) {
        const claimData = JSON.parse(fs.readFileSync(claimFilePath))
        const staticClaim = transformClaimDetail({ ...claimData })
        // Override id to match the requested routing id from the URL.
        staticClaim.id = claimId
        staticClaim.claimId = toFakeDisplayClaimId(claimId)
        return staticClaim
      }
    }
  }

  return null
}

function buildClaimFlowV2MockFiles(claimId) {
  const safeClaimId =
    String(claimId || '')
      .trim()
      .replace(/[^a-zA-Z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'claim'

  return [
    {
      id: 'remittance-era',
      filename: `${safeClaimId}-remittance.era`,
      type: 'ERA',
      uploadedAt: '2026-04-05T14:18:00.000Z'
    },
    {
      id: 'submission-edi',
      filename: `${safeClaimId}-initial-submission.edi`,
      type: 'EDI',
      uploadedAt: '2026-04-05T14:02:00.000Z'
    },
    {
      id: 'denial-summary-pdf',
      filename: `${safeClaimId}-denial-summary.pdf`,
      type: 'PDF',
      uploadedAt: '2026-04-04T10:45:00.000Z'
    },
    {
      id: 'appeal-packet-pdf',
      filename: `${safeClaimId}-appeal-packet.pdf`,
      type: 'PDF',
      uploadedAt: '2026-04-03T16:32:00.000Z'
    },
    {
      id: 'payer-response-xml',
      filename: `${safeClaimId}-payer-response.xml`,
      type: 'XML',
      uploadedAt: '2026-04-02T09:11:00.000Z'
    },
    {
      id: 'reconciliation-csv',
      filename: `${safeClaimId}-reconciliation.csv`,
      type: 'CSV',
      uploadedAt: '2026-04-01T08:27:00.000Z'
    }
  ]
}

function getClaimFlowV2FileMimeType(fileType) {
  switch (fileType) {
    case 'CSV':
      return 'text/csv; charset=utf-8'
    case 'PDF':
      return 'application/pdf'
    case 'XML':
      return 'application/xml'
    case 'EDI':
    case 'ERA':
    case 'TXT':
      return 'text/plain; charset=utf-8'
    default:
      return 'application/octet-stream'
  }
}

function buildClaimFlowV2FileContent(claimId, claimFile) {
  switch (claimFile.type) {
    case 'EDI':
      return Buffer.from(
        [
          'ISA*00*          *00*          *ZZ*SENDERID       *ZZ*RECEIVERID     *260405*1402*^*00501*000000001*0*T*:~',
          'GS*HC*SENDERID*RECEIVERID*20260405*1402*1*X*005010X222A1~',
          `ST*837*${claimId}~`,
          `BHT*0019*00*${claimId}*20260405*1402*CH~`,
          'SE*4*0001~',
          'GE*1*1~',
          'IEA*1*000000001~'
        ].join('\n'),
        'utf-8'
      )
    case 'ERA':
      return Buffer.from(
        [
          'ISA*00*          *00*          *ZZ*PAYER          *ZZ*PROVIDER       *260405*1418*^*00501*000000002*0*T*:~',
          'GS*HP*PAYER*PROVIDER*20260405*1418*2*X*005010X221A1~',
          `ST*835*${claimId}~`,
          `TRN*1*${claimId}*1512345678~`,
          'SE*4*0002~',
          'GE*1*2~',
          'IEA*1*000000002~'
        ].join('\n'),
        'utf-8'
      )
    case 'PDF':
      return Buffer.from(
        [
          '%PDF-1.4',
          '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
          '2 0 obj << /Type /Pages /Count 1 /Kids [3 0 R] >> endobj',
          '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R /Resources << >> >> endobj',
          '4 0 obj << /Length 74 >> stream',
          'BT /F1 12 Tf 24 96 Td (Mock Claim File) Tj 0 -18 Td',
          `(${claimId} - ${claimFile.filename}) Tj ET`,
          'endstream endobj',
          'xref',
          '0 5',
          '0000000000 65535 f ',
          '0000000010 00000 n ',
          '0000000062 00000 n ',
          '0000000119 00000 n ',
          '0000000223 00000 n ',
          'trailer << /Root 1 0 R /Size 5 >>',
          'startxref',
          '347',
          '%%EOF'
        ].join('\n'),
        'utf-8'
      )
    case 'XML':
      return Buffer.from(
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<claimFile>',
          `  <claimId>${claimId}</claimId>`,
          `  <fileId>${claimFile.id}</fileId>`,
          `  <filename>${claimFile.filename}</filename>`,
          `  <uploadedAt>${claimFile.uploadedAt}</uploadedAt>`,
          '</claimFile>'
        ].join('\n'),
        'utf-8'
      )
    case 'CSV':
      return Buffer.from(
        [
          'claim_id,file_id,file_type,uploaded_at,filename',
          `${claimId},${claimFile.id},${claimFile.type},${claimFile.uploadedAt},${claimFile.filename}`
        ].join('\n'),
        'utf-8'
      )
    case 'TXT':
      return Buffer.from(
        `Mock file for claim ${claimId}\n${claimFile.filename}\n`,
        'utf-8'
      )
    default:
      return Buffer.from('', 'utf-8')
  }
}

function sendMissingClaimResponse(res, claimId) {
  return res.status(404).json({
    status: 404,
    message: `Claim with ID ${claimId} not found`
  })
}

function sendMissingClaimFileResponse(res, fileId) {
  return res.status(404).json({
    status: 404,
    message: `Claim file with ID ${fileId} not found`
  })
}

app.get('/beta/claims/:id/files', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const claim = resolveClaimDetailById(db, req.params.id)

  if (!claim) {
    return sendMissingClaimResponse(res, req.params.id)
  }

  return res.json(buildClaimFlowV2MockFiles(claim.id))
})

app.get('/beta/claims/:id/files/:fileId/download', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const claim = resolveClaimDetailById(db, req.params.id)

  if (!claim) {
    return sendMissingClaimResponse(res, req.params.id)
  }

  const claimFile = buildClaimFlowV2MockFiles(claim.id).find(
    file => file.id === req.params.fileId
  )

  if (!claimFile) {
    return sendMissingClaimFileResponse(res, req.params.fileId)
  }

  const fileBuffer = buildClaimFlowV2FileContent(claim.id, claimFile)

  res.setHeader('Content-Type', getClaimFlowV2FileMimeType(claimFile.type))
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${claimFile.filename}"`
  )
  res.setHeader('Content-Length', fileBuffer.length)
  res.end(fileBuffer)
})

// Claim-scoped services sub-resource, backing the claim-details Services tab.
// The real endpoint serves the service lines embedded on the parent claim
// document (not the denormalized claim_services index, which can lag), so the
// rows are filtered from the same per-claim builder the services grid uses —
// keeping the tab and the grid in lockstep here as they are in production,
// including the per-service denialCodeItems that drive the tab's badges and its
// "View Services with Denial Codes" toggle.
app.get('/beta/claims/:id/services', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const claimRouteId = String(req.params.id)
  const claim = resolveClaimDetailById(db, claimRouteId)

  if (!claim) {
    return sendMissingClaimResponse(res, claimRouteId)
  }

  const rows = buildClaimFlowV2ServiceRows(db).filter(
    row => String(row.claimRoutingId) === claimRouteId
  )

  return res.json(buildListParamsResponse(rows, req.query))
})

app.get('/beta/claims/:id', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const claim = resolveClaimDetailById(db, req.params.id)

  if (claim) {
    return res.json(claim)
  }

  return sendMissingClaimResponse(res, req.params.id)
})

app.post('/claims', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  if(db.claims_static) {
    return res.json(db.claims_static)
  }

  // Get request body parameters (new structure)
  const {
    pageSize = 50,
    search,
    sort,
    searchAfter,
    claimFilters = [],
    organizationIds = []
  } = req.body


  let claims = buildNormalizedClaims(db)

  // Filter by search if provided
  if (search && search.trim()) {
    const searchLower = search.toLowerCase().trim()
    claims = claims.filter(claim => {
      const payerName = typeof claim.payer === 'string' ? claim.payer : claim.payer?.name || ''
      const patientName = claim.patientName || `${claim.patient?.firstname ?? ''} ${claim.patient?.lastname ?? ''}`.trim()
      return (
        claim.claimId.toLowerCase().includes(searchLower) ||
        patientName.toLowerCase().includes(searchLower) ||
        payerName.toLowerCase().includes(searchLower)
      )
    })
  }

  // Filter by organization IDs when a non-empty selection is provided. An empty array
  // means "all organizations" (the global picker's show-all state), so no filtering.
  if (Array.isArray(organizationIds) && organizationIds.length > 0) {
    const selectedOrgIds = new Set(organizationIds)
    claims = claims.filter(claim => selectedOrgIds.has(claim.organization_id))
  }

  // Apply claimFilters (TERMS and RANGE) sent by the frontend
  if (Array.isArray(claimFilters) && claimFilters.length > 0) {
    claims = claims.filter(claim => {
      return claimFilters.every(filter => {
        if (filter.type === 'TERMS') {
          if (!filter.values || filter.values.length === 0) return true
          const valuesToMatch = filter.values.map(v => v.toLowerCase())
          switch (filter.field) {
            case 'id':
              return valuesToMatch.includes(
                String(claim.claimId ?? claim.id ?? '').toLowerCase()
              )
            case 'patientId':
              return valuesToMatch.includes((claim.patient?.id ?? '').toLowerCase())
            case 'patientName': {
              const name = `${claim.patient?.firstname ?? ''} ${claim.patient?.lastname ?? ''}`.trim().toLowerCase()
              return valuesToMatch.some(v => name.includes(v))
            }
            case 'payer': {
              const payerName = (claim.payer?.name ?? '').toLowerCase()
              return valuesToMatch.includes(payerName)
            }
            case 'claimStatus':
              return valuesToMatch.includes((claim.status ?? '').toLowerCase())
            case 'encounterId':
              return valuesToMatch.includes((claim.encounter?.id ?? '').toLowerCase())
            case 'denialCodes':
              return (claim.denialCodes ?? []).some(code =>
                valuesToMatch.includes(code.toLowerCase())
              )
            default:
              return true
          }
        }
        if (filter.type === 'RANGE') {
          const val = Number(claim[filter.field])
          if (filter.gte_value !== undefined && val < filter.gte_value) return false
          if (filter.lte_value !== undefined && val > filter.lte_value) return false
          return true
        }
        return true
      })
    })
  }

  // Sort claims if sort is provided
  if (sort && sort.field) {
    const { field, order = 'asc' } = sort
    claims.sort((a, b) => {
      let aValue = a[field]
      let bValue = b[field]

      // Handle different data types
      if (field === 'id') {
        aValue = String(a.claimId ?? a.id).toLowerCase()
        bValue = String(b.claimId ?? b.id).toLowerCase()
      } else if (field === 'potentialAmount' || field === 'allowedAmount' || field === 'billedAmount' ||
          field === 'paidAmount' || field === 'deniedAmount') {
        aValue = Number(aValue)
        bValue = Number(bValue)
      } else if (field === 'lastUpdated') {
        aValue = new Date(aValue)
        bValue = new Date(bValue)
      } else {
        aValue = String(aValue).toLowerCase()
        bValue = String(bValue).toLowerCase()
      }

      if (aValue < bValue) return order === 'asc' ? -1 : 1
      if (aValue > bValue) return order === 'asc' ? 1 : -1
      return 0
    })
  } else {
    // Default sort by lastUpdated desc
    claims.sort((a, b) => new Date(b.lastUpdated) - new Date(a.lastUpdated))
  }

  // Handle searchAfter pagination
  let startIndex = 0
  if (searchAfter && searchAfter.length > 0) {
    // Find the index after the searchAfter bookmark
    // For simplicity, we'll use the first value as lastUpdated and second as claimId
    const [lastUpdatedBookmark, claimIdBookmark] = searchAfter

    startIndex = claims.findIndex(claim => {
      const claimDate = new Date(claim.lastUpdated).toISOString()
      return claimDate <= lastUpdatedBookmark && claim.claimId === claimIdBookmark
    })

    // Start from the next item after the found bookmark
    if (startIndex !== -1) {
      startIndex += 1
    } else {
      startIndex = 0
    }
  }

  // Calculate pagination with pageSize
  const endIndex = Math.min(startIndex + pageSize, claims.length)
  const paginatedClaims = claims.slice(startIndex, endIndex)

  // Create searchAfter cursor for next page (if there are more results)
  let nextSearchAfter = undefined
  if (endIndex < claims.length && paginatedClaims.length > 0) {
    const lastClaim = paginatedClaims[paginatedClaims.length - 1]
    try {
    nextSearchAfter = [new Date(lastClaim.lastUpdated).toISOString(), lastClaim.claimId]
    }
    catch(ex) {
      console.error('Error generating nextSearchAfter for lastClaim', lastClaim)
    }
  }

  // Return response in new format
  res.json({
    docs: paginatedClaims,
    totals: {
      count: claims.length
    },
    searchAfter: nextSearchAfter
  })
})

app.post('/claims/encounters/:encounterId/edi\\:bulkDownload', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const encounterId = String(req.params.encounterId || '')

  const claims = buildNormalizedClaims(db)

  const encounterClaimIds = Array.from(
    new Set(
      claims
        .filter(
          claim =>
            claim?.encounter?.id === encounterId ||
            claim?.encounterId === encounterId ||
            claim?.encounter_id === encounterId
        )
        .map(claim => claim?.id || claim?.claimId)
        .filter(Boolean)
    )
  )

  const effectiveClaimIds =
    encounterClaimIds.length > 0
      ? encounterClaimIds
      : [`${encounterId || 'unknown-encounter'}-placeholder-claim`]

  const zipFileNames = effectiveClaimIds.map(
    claimId => `Claim_${sanitizeArchiveSegment(String(claimId), 'unknown')}.edi`
  )

  const includeManifest = req.body?.includeManifest !== false
  if (includeManifest) {
    zipFileNames.push('manifest.json')
  }

  const defaultArchiveBaseName = `encounter-${sanitizeArchiveSegment(
    encounterId,
    'unknown-encounter'
  )}-edi`
  const archiveBaseName = sanitizeArchiveSegment(
    req.body?.archiveName,
    defaultArchiveBaseName
  )

  const zipBuffer = buildFakeZipArchive(zipFileNames)

  res.setHeader('Content-Type', 'application/zip')
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${archiveBaseName}.zip"`
  )
  res.setHeader('Content-Length', zipBuffer.length)
  res.end(zipBuffer)
})

app.post('/claims/services/:serviceId/edi\\:bulkDownload', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const serviceId = String(req.params.serviceId || '')

  const serviceRows = buildClaimFlowV2ServiceRows(db)

  const serviceClaimIds = Array.from(
    new Set(
      serviceRows
        .filter(row => {
          const rowServiceId = String(row?.id || '')
          const serviceBaseId = String(row?.serviceBaseId || '')

          return rowServiceId === serviceId || serviceBaseId === serviceId
        })
        .map(row => row?.claimId)
        .filter(Boolean)
    )
  )

  const effectiveClaimIds =
    serviceClaimIds.length > 0
      ? serviceClaimIds
      : [`${serviceId || 'unknown-service'}-placeholder-claim`]

  const zipFileNames = effectiveClaimIds.map(
    claimId => `Claim_${sanitizeArchiveSegment(String(claimId), 'unknown')}.edi`
  )

  const includeManifest = req.body?.includeManifest !== false
  if (includeManifest) {
    zipFileNames.push('manifest.json')
  }

  const defaultArchiveBaseName = `service-${sanitizeArchiveSegment(
    serviceId,
    'unknown-service'
  )}-edi`
  const archiveBaseName = sanitizeArchiveSegment(
    req.body?.archiveName,
    defaultArchiveBaseName
  )

  const zipBuffer = buildFakeZipArchive(zipFileNames)

  res.setHeader('Content-Type', 'application/zip')
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${archiveBaseName}.zip"`
  )
  res.setHeader('Content-Length', zipBuffer.length)
  res.end(zipBuffer)
})

app.get('/claims/:id', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const claim = resolveClaimDetailById(db, req.params.id)

  if (claim) {
    return res.json(claim)
  }

  // Not found in any source
  return res.status(404).json({
    status: 404,
    message: `Claim with ID ${req.params.id} not found`
  })
})

app.get('/claims/logs/:id', async (req, res) => {
  await waitABit()
  const id = req.params.id // ignored
  const db = loadDatabase(req)
  res.json(db.claimLogs)
})

app.post('/claims/filter-options', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const { field, search, limit = 50, organizationIds } = req.body

  // Validate field
  const validFields = ['patientName', 'payer', 'claimStatus', 'patientId', 'id', 'encounterId', 'denialCodes']
  if (!validFields.includes(field)) {
    return res.status(400).json({
      error: `Invalid field. Must be one of: ${validFields.join(', ')}`
    })
  }

  const claims = buildNormalizedClaims(db)

  // Extract unique values for the requested field using the same nested structure as the schema
  let fieldValues = []
  switch (field) {
    case 'patientName':
      fieldValues = [...new Set(
        claims.map(c => `${c.patient?.firstname ?? ''} ${c.patient?.lastname ?? ''}`.trim()).filter(Boolean)
      )]
      break
    case 'payer':
      fieldValues = [...new Set(claims.map(c => c.payer?.name).filter(Boolean))]
      break
    case 'claimStatus':
      fieldValues = [...new Set(claims.map(c => c.status).filter(Boolean))]
      break
    case 'patientId':
      fieldValues = [...new Set(claims.map(c => c.patient?.id).filter(Boolean))]
      break
    case 'id':
      fieldValues = [...new Set(claims.map(c => c.id).filter(Boolean))]
      break
    case 'encounterId':
      fieldValues = [...new Set(claims.map(c => c.encounter?.id).filter(Boolean))]
      break
    case 'denialCodes': {
      const allDenialCodes = claims
        .filter(c => c.denialCodes && Array.isArray(c.denialCodes))
        .flatMap(c => c.denialCodes)
      fieldValues = [...new Set(allDenialCodes)]
      break
    }
  }

  // Filter by search term if provided
  if (search && search.trim()) {
    const searchLower = search.toLowerCase().trim()
    fieldValues = fieldValues.filter(value =>
      value && value.toLowerCase().includes(searchLower)
    )
  }

  // Sort the values alphabetically
  fieldValues.sort((a, b) => String(a).localeCompare(String(b)))

  // Apply limit
  fieldValues = fieldValues.slice(0, limit)

  res.json({
    field,
    options: fieldValues
  })
})

app.get('/onboarding/onboarding-steps', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  // Ensure we have the correct data structure
  if (!db.onboardingSteps) {
    console.warn('No onboardingSteps found in database, returning default structure')
    const defaultSteps = {
      completed: false,
      steps: [
        { step: "magiclink", completed: false },
        { step: "security_settings", completed: false },
        { step: "create_organization", completed: false }
      ]
    }
    res.json(defaultSteps)
    return
  }

  res.json(db.onboardingSteps)
})

app.put('/onboarding/onboarding-steps', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const steps = req.body
  db.onboardingSteps = steps
  saveDatabase(req, db)
  res.json({ success: true, message: 'Onboarding steps updated successfully' })
})

// Onboarding magic link endpoints
app.post('/onboarding/magic-link/revoke', async (req, res) => {
  await waitABit()
  const requestBody = req.body

  // Validate required fields
  if (!requestBody || !requestBody.email) {
    return res.status(400).json({
      success: false,
      message: 'Email address is required'
    })
  }

  const { email } = requestBody

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid email format'
    })
  }

  // Check for test failure scenarios
  if (email.includes('test.fail.session-not-found')) {
    return res.status(404).json({
      success: false,
      message: 'No active onboarding session found for user'
    })
  }

  if (email.includes('test.fail.unauthorized')) {
    return res.status(401).json({
      success: false,
      message: 'User not authenticated or not authorized to revoke this session'
    })
  }

  if (email.includes('test.fail.server-error')) {
    return res.status(500).json({
      success: false,
      message: 'Internal server error while revoking session'
    })
  }

  // Simulate successful revocation for most cases
  const successRate = 0.95 // 95% success rate
  const isSuccess = Math.random() < successRate

  if (isSuccess) {
    console.log(`Magic link session revoked for: ${email}`)
    res.json({
      success: true,
      message: 'Onboarding session revoked successfully'
    })
  } else {
    // Random failure scenarios
    const failures = [
      {
        status: 404,
        response: {
          success: false,
          message: 'No active onboarding session found for user'
        }
      },
      {
        status: 500,
        response: {
          success: false,
          message: 'Failed to destroy session due to server error'
        }
      }
    ]

    const failure = failures[Math.floor(Math.random() * failures.length)]
    res.status(failure.status).json(failure.response)
  }
})

// Product Setup endpoints
app.post('/product-setup/config/apply', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const config = req.body

  // Initialize productSetup if it doesn't exist
  if (!db.productSetup) {
    db.productSetup = {
      status: {
        "elastic_connected": false,
        "on_prem": true,
        "has_config": false,
        "hosts": [],
        "bootstrap_status": "not_started",
        "bootstrap_error": null,
        "egress_ip": null
      }
    }
  }

  // Apply the configuration to the status object (which is what the status endpoint reads)
  // The request structure is ProductSetupGatewayRequest with config.host (singular)
  // Set the bootstrap_status to in_progress initially to simulate the "busy bootstrapping" state
  db.productSetup.status.bootstrap_status = "in_progress"
  db.productSetup.status.bootstrap_error = null
  db.productSetup.status.elastic_connected = false
  db.productSetup.status.has_config = false
  db.productSetup.status.on_prem = true
  db.productSetup.status.hosts = []


  // Also save the config data for the /product-setup/config GET endpoint
  // Convert from ProductSetupGatewayRequest to ProductSetupConfigResponse format
  if (!db.productSetup.config) {
    db.productSetup.config = {
      "source": "user-applied",
      "secret_version": "1.0.0",
      "admin_email": "admin@example.com",
      "config": {
        "hosts": [],
        "basic_user": "",
        "ca_certs": "",
        "verify_certs": true,
        "request_timeout": 30
      }
    }
  }
  if(!db.productSetup.config.config) {
    db.productSetup.config.config = {
      "hosts": [],
      "basic_user": "admin@ailevate.com",
      "ca_certs": "",
      "verify_certs": true,
      "request_timeout": 30
    }
  }
  db.productSetup.config.config.hosts = []
  db.productSetup.config.config.basic_user = ""
  db.productSetup.config.config.ca_certs = ""



  console.log('Product setup applied - entering busy bootstrapping state:', {
    on_prem: db.productSetup.status.on_prem,
    elastic_connected: db.productSetup.status.elastic_connected,
    has_config: db.productSetup.status.has_config,
    bootstrap_status: db.productSetup.status.bootstrap_status,
    bootstrap_error: db.productSetup.status.bootstrap_error,
    egress_ip: db.productSetup.status.egress_ip,
    hosts: db.productSetup.status.hosts
  })

  // Simulate the bootstrap process taking 15 seconds (reduced from 30 for faster testing)
  setTimeout(() => {
    const dbLater = loadDatabase(req)
      dbLater.productSetup.status.bootstrap_status = "complete"

      dbLater.productSetup.status.on_prem = true
      dbLater.productSetup.status.elastic_connected = true
      dbLater.productSetup.status.hosts = config.host ? [config.host] : []
      dbLater.productSetup.status.has_config = true
      dbLater.productSetup.status.bootstrap_error = null
      dbLater.productSetup.status.egress_ip = "192.168.1.100" // Simulate egress IP
      // Update the config with the applied values
      dbLater.productSetup.config.config.hosts = [config.host || '']
      dbLater.productSetup.config.config.basic_user = config.username
      dbLater.productSetup.config.config.ca_certs = '/etc/ssl/certs/elasticsearch-ca.crt'

      // Populate organizations-ehr-vendors with at least one vendor after bootstrap is complete
      // This ensures the create organization step has vendors available for selection
      if (!dbLater['organizations-ehr-vendors'] || dbLater['organizations-ehr-vendors'].length === 0) {
        dbLater['organizations-ehr-vendors'] = [
          {
            "name": "NextGen",
            "id": "nextgen"
          },
          {
            "name": "athenahealth",
            "id": "athena"
          },
          {
            "name": "Paragon Denali",
            "id": "paragon"
          },
          {
            "name": "Epic",
            "id": "6VIaZKcBuv4YIQj-P4bh"
          },
          {
            "name": "Cerner",
            "id": "7WJbZLcBvw5ZJRk-Q5ci"
          }
        ]
        console.log('Populated organizations-ehr-vendors with default vendors after bootstrap completion')
      }

      saveDatabase(req, dbLater)
      console.log('Product setup bootstrap_status set to complete after delay - bootstrap finished:', {
        on_prem: dbLater.productSetup.status.on_prem,
        elastic_connected: dbLater.productSetup.status.elastic_connected,
        has_config: dbLater.productSetup.status.has_config,
        bootstrap_status: dbLater.productSetup.status.bootstrap_status,
        bootstrap_error: dbLater.productSetup.status.bootstrap_error,
        egress_ip: dbLater.productSetup.status.egress_ip,
        hosts: dbLater.productSetup.status.hosts,
        ehr_vendors_count: dbLater['organizations-ehr-vendors']?.length || 0
      })
  }, 6000)

  saveDatabase(req, db)

  res.json({
    "ok": true
  })
})

app.post('/product-setup/config/test', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const config = req.body

  // Simulate testing the configuration
  const testResults = {
    connection: Math.random() > 0.1 ? 'success' : 'failed', // 90% success rate
    authentication: Math.random() > 0.05 ? 'success' : 'failed', // 95% success rate
    permissions: Math.random() > 0.08 ? 'success' : 'failed' // 92% success rate
  }

  const allTestsPassed = Object.values(testResults).every(result => result === 'success')

  // Update database if productSetup exists
  if (db.productSetup) {
    db.productSetup.status.lastTest = new Date().toISOString()
    db.productSetup.status.testResults = testResults
    db.productSetup.status.connected = allTestsPassed
    saveDatabase(req, db)
  }

  res.json({
    "ok": allTestsPassed,
  })
})

app.get('/product-setup/ping', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  if (!db.productSetup) {
    res.json({
      timestamp: new Date().toISOString(),
      status: 'not_configured',
      responseTime: 0
    })
    return
  }

  // Simulate ping response
  const responseTime = Math.floor(Math.random() * 200) + 20 // 20-220ms
  const status = Math.random() > 0.05 ? 'healthy' : 'unhealthy' // 95% healthy

  const pingData = {
    timestamp: new Date().toISOString(),
    status,
    responseTime
  }

  // Update ping data in database
  db.productSetup.ping = pingData
  saveDatabase(req, db)

  res.json(pingData)
})

app.get('/product-setup/config', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  if (!db.productSetup?.config) {
    // Default config response for scenarios without specific config data
    res.json({
      "source": "default",
      "secret_version": "1.0.0",
      "admin_email": "admin@example.com",
      "config": {
        "hosts": ["http://localhost:9200"],
        "basic_user": "elastic",
        "ca_certs": "/path/to/ca.crt",
        "verify_certs": true,
        "request_timeout": 30
      }
    })
    return
  }

  console.log('Product setup config:', db.productSetup.config)
  res.json(db.productSetup.config)
})

app.get('/product-setup/status', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  if (!db.productSetup?.status) {
    res.json({
        "elastic_connected": true,
        "on_prem": false,
        "has_config": false,
        "hosts": [],
        "bootstrap_status": "complete",
        "bootstrap_error": null,
        "egress_ip": null
      })
    return
  }

  console.log('Product setup status:', db.productSetup.status)
  res.json(db.productSetup.status)
})

/**
 * Generate consistent initial email digest schedulers
 * Returns the same set of schedulers every time for testing
 * @private
 * @returns {Array} Array of email digest scheduler objects
 */
function getInitialEmailDigestSchedulers() {
  return [
    {
      id: '8dc42aa4-5608-4066-bf79-1de2892eab1c',
      description: 'Daily Digest',
      email_title: 'Daily Digest - {{date}}',
      recipients: ['user1@example.com', 'user2@example.com'],
      start_on: '2026-01-26T08:00:00.000Z',
      timezone: 'UTC',
      frequency: 'daily',
      status: 'active',
      crontab: '0 8 * * *',
      recipients_count: 2
    },
    {
      id: '01e3068b-1b35-4a03-ab78-1bdb22fb5849',
      description: 'Weekly Summary Report',
      email_title: 'Weekly Summary Report - {{date}}',
      recipients: ['user1@example.com', 'user2@example.com', 'user3@example.com'],
      start_on: '2026-01-20T08:00:00.000Z',
      timezone: 'UTC',
      frequency: 'weekly',
      status: 'inactive',
      crontab: '0 8 * * 1',
      recipients_count: 3
    },
    {
      id: '535ef970-403a-4d35-9095-f72026301574',
      description: 'Monthly Performance Report',
      email_title: 'Monthly Performance Report - {{date}}',
      recipients: ['user1@example.com', 'user2@example.com'],
      start_on: '2026-01-01T08:00:00.000Z',
      timezone: 'UTC',
      frequency: 'monthly',
      status: 'active',
      crontab: '0 8 1 * *',
      recipients_count: 2
    }
  ]
}

function normalizeEmailDigestScheduler(scheduler) {
  if (!scheduler || typeof scheduler !== 'object') {
    return { scheduler, changed: false }
  }

  const recipients = Array.isArray(scheduler.recipients) ? scheduler.recipients : []
  const description = scheduler.description ?? scheduler.title ?? 'Untitled Digest'
  const emailTitle =
    scheduler.email_title ??
    scheduler.email_subject ??
    `${description} - {{date}}`
  const timezone = scheduler.timezone ?? 'UTC'
  const recipientsCount = scheduler.recipients_count ?? recipients.length

  const changed =
    scheduler.description !== description ||
    scheduler.email_title !== emailTitle ||
    scheduler.timezone !== timezone ||
    scheduler.recipients_count !== recipientsCount ||
    !Array.isArray(scheduler.recipients)

  return {
    scheduler: changed
      ? {
          ...scheduler,
          recipients,
          description,
          email_title: emailTitle,
          timezone,
          recipients_count: recipientsCount
        }
      : scheduler,
    changed
  }
}

function normalizeEmailDigestSchedulers(schedulers = []) {
  let changed = false
  const normalized = schedulers.map(scheduler => {
    const result = normalizeEmailDigestScheduler(scheduler)
    if (result.changed) {
      changed = true
    }
    return result.scheduler
  })

  return { schedulers: normalized, changed }
}

function normalizeEmailDigestReport(report, schedulerById = new Map()) {
  if (!report || typeof report !== 'object') {
    return { report, changed: false }
  }

  const scheduler = schedulerById.get(report.scheduler_id)
  const description =
    report.description ??
    report.title ??
    scheduler?.description ??
    scheduler?.title ??
    'Generated Report'
  const emailTitle =
    report.email_title ??
    report.email_subject ??
    scheduler?.email_title ??
    scheduler?.email_subject ??
    `${description} - {{date}}`
  const frequency = report.frequency ?? scheduler?.frequency ?? 'daily'
  const recipientsSentTo = Array.isArray(report.recipients_sent_to)
    ? report.recipients_sent_to
    : []
  const reportResults =
    report.report_results ??
    (report.email_sent_at
      ? {
          report_id: report.id,
          status: recipientsSentTo.length > 0 ? 'success' : 'failure',
          date_sent: report.email_sent_at,
          successful_email: recipientsSentTo,
          failed_email: []
        }
      : undefined)

  const changed =
    report.description !== description ||
    report.email_title !== emailTitle ||
    report.frequency !== frequency ||
    !Array.isArray(report.recipients_sent_to) ||
    (report.report_results == null && reportResults != null)

  return {
    report: changed
      ? {
          ...report,
          description,
          email_title: emailTitle,
          frequency,
          recipients_sent_to: recipientsSentTo,
          ...(reportResults ? { report_results: reportResults } : {})
        }
      : report,
    changed
  }
}

function normalizeEmailDigestReports(reports = [], schedulerById = new Map()) {
  let changed = false
  const normalized = reports.map(report => {
    const result = normalizeEmailDigestReport(report, schedulerById)
    if (result.changed) {
      changed = true
    }
    return result.report
  })

  return { reports: normalized, changed }
}

// Email Digest Schedulers - GET /email-digest/schedulers
app.get('/email-digest/schedulers', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  // Initialize email_digest_schedulers array if it doesn't exist (in memory only)
  if (!Array.isArray(db.email_digest_schedulers)) {
    db.email_digest_schedulers = getInitialEmailDigestSchedulers()
  }

  const normalizedSchedulersResult = normalizeEmailDigestSchedulers(
    db.email_digest_schedulers
  )
  if (normalizedSchedulersResult.changed) {
    db.email_digest_schedulers = normalizedSchedulersResult.schedulers
    saveDatabase(req, db)
  }

  const schedulers = normalizedSchedulersResult.schedulers

  // Return paginated response
  res.json({
    data: schedulers,
    metadata: {
      pagination: {
        type: 'offset',
        page: 1,
        size: schedulers.length,
        total: schedulers.length,
        totalPages: 1,
        hasMore: false
      },
      sort: [],
      filter: [],
      filterOr: []
    }
  })
})

// Get single email digest scheduler - GET /email-digest/schedulers/:schedulerId
app.get('/email-digest/schedulers/:schedulerId', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const { schedulerId } = req.params

  // Initialize if needed (in memory only)
  if (!Array.isArray(db.email_digest_schedulers)) {
    db.email_digest_schedulers = getInitialEmailDigestSchedulers()
  }

  const normalizedSchedulersResult = normalizeEmailDigestSchedulers(
    db.email_digest_schedulers
  )
  if (normalizedSchedulersResult.changed) {
    db.email_digest_schedulers = normalizedSchedulersResult.schedulers
    saveDatabase(req, db)
  }

  const scheduler = normalizedSchedulersResult.schedulers.find(
    s => s.id === schedulerId
  )

  if (!scheduler) {
    res.status(404).json({ error: 'Scheduler not found' })
    return
  }

  res.json(scheduler)
})

// Create email digest scheduler - POST /email-digest/schedulers
app.post('/email-digest/schedulers', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  // Initialize if needed
  if (!Array.isArray(db.email_digest_schedulers)) {
    db.email_digest_schedulers = getInitialEmailDigestSchedulers()
  }

  // Create new scheduler with generated ID
  const schedulerToCreate = {
    id: generateGuid(),
    ...req.body
  }
  const normalizedSchedulerResult = normalizeEmailDigestScheduler(
    schedulerToCreate
  )
  const newScheduler = normalizedSchedulerResult.scheduler

  db.email_digest_schedulers.push(newScheduler)
  saveDatabase(req, db)

  res.status(201).json(newScheduler)
})

// Update email digest scheduler - PUT /email-digest/schedulers/:schedulerId
app.put('/email-digest/schedulers/:schedulerId', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const { schedulerId } = req.params

  // Initialize if needed
  if (!Array.isArray(db.email_digest_schedulers)) {
    db.email_digest_schedulers = getInitialEmailDigestSchedulers()
  }

  const normalizedSchedulersResult = normalizeEmailDigestSchedulers(
    db.email_digest_schedulers
  )
  const schedulers = normalizedSchedulersResult.schedulers

  const index = schedulers.findIndex(s => s.id === schedulerId)

  if (index === -1) {
    res.status(404).json({ error: 'Scheduler not found' })
    return
  }

  // Update scheduler, preserving ID
  const schedulerToUpdate = {
    ...schedulers[index],
    ...req.body,
    id: schedulerId // Ensure ID doesn't change
  }
  const normalizedSchedulerResult = normalizeEmailDigestScheduler(
    schedulerToUpdate
  )
  schedulers[index] = normalizedSchedulerResult.scheduler

  db.email_digest_schedulers = schedulers

  saveDatabase(req, db)
  res.json(schedulers[index])
})

// Delete email digest scheduler - DELETE /email-digest/schedulers/:schedulerId
app.delete('/email-digest/schedulers/:schedulerId', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const { schedulerId } = req.params

  // Initialize if needed
  if (!Array.isArray(db.email_digest_schedulers)) {
    db.email_digest_schedulers = getInitialEmailDigestSchedulers()
  }

  const index = db.email_digest_schedulers.findIndex(s => s.id === schedulerId)

  if (index === -1) {
    res.status(404).json({ error: 'Scheduler not found' })
    return
  }

  db.email_digest_schedulers.splice(index, 1)
  saveDatabase(req, db)

  res.json({ success: true, message: 'Scheduler deleted successfully' })
})

// Create preview report - POST /email-digest/email-reports/preview
// Generates a temporary preview report without saving the scheduler or sending emails.
// Returns the reportId and accessToken of an existing report so the preview URL works end-to-end.
app.post('/email-digest/email-reports/preview', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  if (!Array.isArray(db.email_digest_reports)) {
    db.email_digest_reports = getInitialEmailDigestReports(
      Array.isArray(db.email_digest_schedulers)
        ? db.email_digest_schedulers
        : getInitialEmailDigestSchedulers()
    )
  }

  // Reuse an existing report so the resulting URL actually works in fake mode
  const existingReport = db.email_digest_reports[0]
  const reportId = existingReport?.id ?? generateGuid()
  const accessToken = existingReport?.access_token ?? 'a'.repeat(48)

  res.status(201).json({ reportId, accessToken })
})

// Email Digest Reports - GET /email-digest/reports
function getInitialEmailDigestReports(schedulers = getInitialEmailDigestSchedulers()) {
  const dailySchedulerId = '8dc42aa4-5608-4066-bf79-1de2892eab1c'
  const weeklySchedulerId = '01e3068b-1b35-4a03-ab78-1bdb22fb5849'
  const monthlySchedulerId = '535ef970-403a-4d35-9095-f72026301574'

  const schedulerById = new Map(
    schedulers.map(scheduler => [scheduler.id, scheduler])
  )

  const now = new Date('2026-03-16T09:00:00.000Z')

  function makeReport(schedulerId, daysAgo, success) {
    const scheduler = schedulerById.get(schedulerId)
    const recipients = Array.isArray(scheduler?.recipients)
      ? scheduler.recipients
      : ['user1@example.com', 'user2@example.com']
    const reportId = generateGuid()

    const sentAt = new Date(now)
    sentAt.setDate(sentAt.getDate() - daysAgo)
    const generatedAt = new Date(sentAt)
    generatedAt.setMinutes(generatedAt.getMinutes() - 5)
    const deleteDate = new Date(sentAt)
    deleteDate.setDate(deleteDate.getDate() + 30)

    return {
      id: reportId,
      scheduler_id: schedulerId,
      description:
        scheduler?.description ?? scheduler?.title ?? 'Generated Report',
      email_title:
        scheduler?.email_title ??
        scheduler?.email_subject ??
        'Generated Report - {{date}}',
      frequency: scheduler?.frequency ?? 'daily',
      image_path: `report-images/${generateGuid()}.png`,
      delete_date: deleteDate.toISOString(),
      access_token: 'a'.repeat(48),
      generated_at: generatedAt.toISOString(),
      image_size: 204800,
      image_width: 1280,
      image_height: 2200,
      recipients_sent_to: success ? recipients : [],
      email_sent_at: sentAt.toISOString(),
      report_results: {
        report_id: reportId,
        status: success ? 'success' : 'failure',
        date_sent: sentAt.toISOString(),
        successful_email: success ? recipients : [],
        failed_email: success ? [] : recipients
      }
    }
  }

  return [
    makeReport(dailySchedulerId, 0, true),
    makeReport(dailySchedulerId, 1, true),
    makeReport(dailySchedulerId, 2, true),
    makeReport(dailySchedulerId, 3, false),
    makeReport(dailySchedulerId, 4, true),
    makeReport(dailySchedulerId, 5, true),
    makeReport(weeklySchedulerId, 7, true),
    makeReport(weeklySchedulerId, 14, true),
    makeReport(weeklySchedulerId, 21, false),
    makeReport(monthlySchedulerId, 30, true)
  ]
}

function normalizeToHexToken(value) {
  const normalized = value.replace(/[^0-9a-f]/gi, '').toLowerCase()
  if (normalized.length >= 48) {
    return normalized.slice(0, 48)
  }
  return (normalized + 'a'.repeat(48)).slice(0, 48)
}

function normalizeSeededRecipientList(value) {
  if (!Array.isArray(value)) {
    return []
  }

  return Array.from(
    new Set(
      value
        .filter(entry => typeof entry === 'string')
        .map(entry => entry.trim())
        .filter(Boolean)
    )
  )
}

function getSeededRecipientOverride(schedulerSeed, index) {
  if (!Array.isArray(schedulerSeed?.recipientOverrides)) {
    return null
  }

  return (
    schedulerSeed.recipientOverrides.find(override => {
      const overrideIndex = Number.parseInt(override?.index, 10)
      return Number.isFinite(overrideIndex) && overrideIndex === index
    }) ?? null
  )
}

function resolveSeededReportRecipients(schedulerSeed, scheduler, index) {
  const schedulerRecipients = normalizeSeededRecipientList(scheduler?.recipients)
  const configuredRecipients = normalizeSeededRecipientList(
    schedulerSeed?.recipients
  )
  const defaultRecipients =
    configuredRecipients.length > 0
      ? configuredRecipients
      : schedulerRecipients.length > 0
        ? schedulerRecipients
        : ['user1@example.com']

  const override = getSeededRecipientOverride(schedulerSeed, index)
  const recipientsSentTo = override
    ? normalizeSeededRecipientList(override.recipients)
    : defaultRecipients

  const expectedRecipientsFromOverride = normalizeSeededRecipientList(
    override?.expectedRecipients
  )

  const intendedRecipients =
    expectedRecipientsFromOverride.length > 0
      ? expectedRecipientsFromOverride
      : recipientsSentTo.every(recipient => defaultRecipients.includes(recipient)) &&
          recipientsSentTo.length < defaultRecipients.length
        ? defaultRecipients
        : recipientsSentTo

  const successfulRecipients = normalizeSeededRecipientList(
    override?.successfulRecipients
  )
  const failedRecipients = normalizeSeededRecipientList(override?.failedRecipients)

  const resolvedSuccessfulRecipients =
    successfulRecipients.length > 0 || override?.successfulRecipients
      ? successfulRecipients
      : recipientsSentTo
  const resolvedFailedRecipients =
    failedRecipients.length > 0 || override?.failedRecipients
      ? failedRecipients
      : intendedRecipients.filter(
          recipient => !resolvedSuccessfulRecipients.includes(recipient)
        )

  const status =
    override?.status ??
    (resolvedSuccessfulRecipients.length === 0 && resolvedFailedRecipients.length > 0
      ? 'failure'
      : resolvedSuccessfulRecipients.length > 0 &&
          resolvedFailedRecipients.length > 0
        ? 'partial_success'
        : 'success')

  return {
    recipientsSentTo,
    successfulRecipients: resolvedSuccessfulRecipients,
    failedRecipients: resolvedFailedRecipients,
    status
  }
}

function buildSeededEmailDigestReports(seedConfig = {}, schedulers = []) {
  const schedulerById = new Map(schedulers.map(scheduler => [scheduler.id, scheduler]))
  const schedulerSeeds = Array.isArray(seedConfig.schedulerSeeds)
    ? seedConfig.schedulerSeeds
    : []

  if (schedulerSeeds.length === 0) {
    return []
  }

  const baseNow = new Date(seedConfig.baseNowIso ?? '2026-03-27T07:30:10.587Z')
  const reports = []

  for (const schedulerSeed of schedulerSeeds) {
    const schedulerId = schedulerSeed.schedulerId
    if (!schedulerId) {
      continue
    }

    const scheduler = schedulerById.get(schedulerId)
    const count = parsePositiveInt(schedulerSeed.count, 120)
    const validStartIndexRaw = Number.parseInt(schedulerSeed.validStartIndex, 10)
    const validStartIndex =
      Number.isFinite(validStartIndexRaw) && validStartIndexRaw >= 0
        ? validStartIndexRaw
        : null
    const validRanges = Array.isArray(schedulerSeed.validRanges)
      ? schedulerSeed.validRanges
          .map(range => {
            const startRaw = Number.parseInt(range?.start, 10)
            const countRaw = Number.parseInt(range?.count, 10)

            if (
              !Number.isFinite(startRaw) ||
              startRaw < 0 ||
              !Number.isFinite(countRaw) ||
              countRaw <= 0
            ) {
              return null
            }

            return {
              start: startRaw,
              end: startRaw + countRaw
            }
          })
          .filter(Boolean)
      : []
    const validCount = parsePositiveInt(
      schedulerSeed.validCount,
      parsePositiveInt(schedulerSeed.validCountOnFirstPage, 16)
    )
    const validCountOnFirstPage = parsePositiveInt(
      schedulerSeed.validCountOnFirstPage,
      16
    )
    const cadenceMinutes = parsePositiveInt(schedulerSeed.cadenceMinutes, 60 * 6)

    for (let index = 0; index < count; index++) {
      const {
        recipientsSentTo,
        successfulRecipients,
        failedRecipients,
        status
      } = resolveSeededReportRecipients(schedulerSeed, scheduler, index)
      const sentAt = new Date(baseNow)
      sentAt.setMinutes(sentAt.getMinutes() - index * cadenceMinutes)
      const generatedAt = new Date(sentAt)
      generatedAt.setMinutes(generatedAt.getMinutes() - 10)
      const deleteDate = new Date(sentAt)
      deleteDate.setDate(deleteDate.getDate() + 30)

      const isSchemaValid =
        validRanges.length > 0
          ? validRanges.some(range => index >= range.start && index < range.end)
          : validStartIndex !== null
            ? index >= validStartIndex && index < validStartIndex + validCount
            : index < validCountOnFirstPage
      const reportId = `${schedulerId}-seed-${String(index + 1).padStart(4, '0')}`
      const baseReport = {
        id: reportId,
        scheduler_id: schedulerId,
        description:
          schedulerSeed.description ??
          schedulerSeed.title ??
          scheduler?.description ??
          scheduler?.title ??
          'Staging generated report seed',
        email_title:
          schedulerSeed.email_title ??
          schedulerSeed.emailTitle ??
          scheduler?.email_title ??
          scheduler?.email_subject ??
          'Revenue Digest',
        frequency: schedulerSeed.frequency ?? scheduler?.frequency ?? 'daily',
        image_path: `report-images/${reportId}.png`,
        delete_date: deleteDate.toISOString(),
        access_token: normalizeToHexToken(
          `${schedulerId.replace(/-/g, '')}${index.toString(16)}`
        ),
        generated_at: generatedAt.toISOString(),
        image_size: 229500 + index,
        image_width: 672,
        image_height: 2501,
        recipients_sent_to: recipientsSentTo,
        organization_ids: ['QggyKJ0Bt43Pmil2Q5PO'],
        organization_names: ['haystack regression with single org'],
        report_date_params: {
          report_start_date: generatedAt.toISOString(),
          report_end_date: sentAt.toISOString(),
          comparison_start_date: new Date(
            generatedAt.getTime() - 24 * 60 * 60 * 1000
          ).toISOString(),
          comparison_end_date: new Date(
            sentAt.getTime() - 24 * 60 * 60 * 1000
          ).toISOString()
        },
        email_sent_at: sentAt.toISOString(),
        report_results: {
          report_id: reportId,
          status,
          date_sent: sentAt.toISOString(),
          successful_email: successfulRecipients,
          failed_email: failedRecipients
        },
        __schemaValid: isSchemaValid
      }

      if (!isSchemaValid) {
        // Keep a deterministic marker for sparse-page compaction logic in tests.
        delete baseReport.image_path
      }

      reports.push(baseReport)
    }

  }

  return reports
}

function isSchemaValidEmailDigestReport(report) {
  return report.__schemaValid !== false
}

function sanitizeEmailDigestReport(report) {
  const sanitized = { ...report }
  delete sanitized.__schemaValid
  return sanitized
}

app.get('/email-digest/reports', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  if (!Array.isArray(db.email_digest_schedulers)) {
    db.email_digest_schedulers = getInitialEmailDigestSchedulers()
  }

  const normalizedSchedulersResult = normalizeEmailDigestSchedulers(
    db.email_digest_schedulers
  )
  if (normalizedSchedulersResult.changed) {
    db.email_digest_schedulers = normalizedSchedulersResult.schedulers
    saveDatabase(req, db)
  }

  if (!Array.isArray(db.email_digest_reports)) {
    const seededReports = buildSeededEmailDigestReports(
      db.email_digest_reports_seed,
      normalizedSchedulersResult.schedulers
    )

    db.email_digest_reports =
      seededReports.length > 0
        ? seededReports
        : getInitialEmailDigestReports(normalizedSchedulersResult.schedulers)

    saveDatabase(req, db)
  }

  const schedulerIdFilterFromLegacy = req.query['filter[scheduler_id][0]']

  const hasSchedulerListParamFilter = Object.keys(req.query)
    .filter(key => /^filter\[\d+\]$/.test(key))
    .some(key => {
      const value = req.query[key]
      return typeof value === 'string' && value.startsWith('scheduler_id:eq:')
    })

  // Keep backward compatibility for legacy query shape by injecting an equivalent ListParams filter.
  const effectiveQuery = { ...req.query }
  if (schedulerIdFilterFromLegacy && !hasSchedulerListParamFilter) {
    let nextFilterIndex = 0
    while (effectiveQuery[`filter[${nextFilterIndex}]`]) {
      nextFilterIndex++
    }
    effectiveQuery[`filter[${nextFilterIndex}]`] =
      `scheduler_id:eq:${schedulerIdFilterFromLegacy}`
  }

  const schedulerById = new Map(
    normalizedSchedulersResult.schedulers.map(scheduler => [scheduler.id, scheduler])
  )

  const normalizedReportsResult = normalizeEmailDigestReports(
    db.email_digest_reports,
    schedulerById
  )
  if (normalizedReportsResult.changed) {
    db.email_digest_reports = normalizedReportsResult.reports
    saveDatabase(req, db)
  }

  let reports = normalizedReportsResult.reports
  reports = applyFiltersAndSorting(reports, effectiveQuery)

  const distinctFields = parseDistinctFields(effectiveQuery)

  if (distinctFields.length > 0) {
    const distinctData = buildDistinctDataRows(reports, distinctFields)
    const page = parsePositiveInt(req.query.page, 1)
    const pageSize = parsePositiveInt(req.query.size ?? req.query.pageSize, 100)
    const start = (page - 1) * pageSize
    const paginatedDistinctData = distinctData.slice(start, start + pageSize)
    const totalPages = Math.max(1, Math.ceil(distinctData.length / pageSize))

    return res.json({
      data: [],
      distinctData: paginatedDistinctData,
      metadata: {
        pagination: {
          type: 'offset',
          page,
          size: paginatedDistinctData.length,
          total: distinctData.length,
          totalPages,
          hasMore: page < totalPages
        },
        sort: distinctFields.map(field => [field, 'asc']),
        filter: [],
        filterOr: []
      }
    })
  }

  const page = parsePositiveInt(req.query.page, 1)
  const pageSize = parsePositiveInt(req.query.size ?? req.query.pageSize, 20)
  const start = (page - 1) * pageSize
  const paginatedReports = reports.slice(start, start + pageSize)
  const validReports = paginatedReports
    .filter(isSchemaValidEmailDigestReport)
    .map(sanitizeEmailDigestReport)
  const filteredOut = paginatedReports.length - validReports.length
  const totalPages = Math.max(1, Math.ceil(reports.length / pageSize))

  const pagination = {
    type: 'offset',
    page,
    size: validReports.length,
    total: reports.length,
    totalPages,
    hasMore: page < totalPages
  }

  if (filteredOut > 0) {
    pagination.filtering = {
      totalItemsOnPage: paginatedReports.length,
      validItems: validReports.length,
      filteredOut
    }
  }

  res.json({
    data: validReports,
    metadata: {
      pagination,
      sort: [],
      filter: [],
      filterOr: []
    }
  })
})

// Fake PDF export - POST /export/pdf
// Mimics the real PDF generator service: accepts { url, ...params }, returns a PDF blob.
app.post('/export/pdf', async (req, res) => {
  await waitABit()
  const { url } = req.body ?? {}

  // Derive a human-readable title from the URL for the rendered page text
  let title = 'Exported Report'
  if (typeof url === 'string') {
    if (url.includes('email-digest-report')) {
      title = 'Email Digest Report'
    } else if (url.includes('dashboard')) {
      title = 'Dashboard Export'
    }
  }

  const pdfBuffer = buildFakePdf(title)
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Length', pdfBuffer.length)
  res.end(pdfBuffer)
})

// Email Digest Public Report - Validate token
// GET /email-digest/email-reports/:reportId/validate?access_token=...
// Used by the report route's beforeLoad to gate access. In fake mode accept any 48-char token.
app.get('/email-digest/email-reports/:reportId/validate', async (req, res) => {
  const { access_token: accessToken } = req.query
  if (!accessToken || accessToken.length !== 48) {
    return res.status(401).json({ message: 'Invalid access token' })
  }
  return res.status(200).json({ valid: true })
})

// Email Digest Public Report - Full details
// GET /email-digest/email-reports/:reportId/details?access_token=...
// Used by loadReportDetails to populate the interactive report page.
app.get('/email-digest/email-reports/:reportId/details', async (req, res) => {
  await waitABit()
  const { reportId } = req.params
  const { access_token: accessToken } = req.query

  if (!accessToken || accessToken.length !== 48) {
    return res.status(401).json({ message: 'Invalid access token' })
  }

  const db = loadDatabase(req)
  if (!Array.isArray(db.email_digest_reports)) {
    db.email_digest_reports = getInitialEmailDigestReports(
      Array.isArray(db.email_digest_schedulers)
        ? db.email_digest_schedulers
        : getInitialEmailDigestSchedulers()
    )
  }

  const normalizedSchedulersResult = normalizeEmailDigestSchedulers(
    Array.isArray(db.email_digest_schedulers)
      ? db.email_digest_schedulers
      : getInitialEmailDigestSchedulers()
  )
  if (normalizedSchedulersResult.changed) {
    db.email_digest_schedulers = normalizedSchedulersResult.schedulers
    saveDatabase(req, db)
  }

  const schedulerById = new Map(
    normalizedSchedulersResult.schedulers.map(scheduler => [scheduler.id, scheduler])
  )
  const normalizedReportsResult = normalizeEmailDigestReports(
    db.email_digest_reports,
    schedulerById
  )
  if (normalizedReportsResult.changed) {
    db.email_digest_reports = normalizedReportsResult.reports
    saveDatabase(req, db)
  }

  const found = normalizedReportsResult.reports.find(r => r.id === reportId)
  const now = new Date()
  const weekAgo = new Date(now)
  weekAgo.setDate(weekAgo.getDate() - 7)

  const fallbackScheduler = schedulerById.get('8dc42aa4-5608-4066-bf79-1de2892eab1c')

  const report = found ?? {
    id: reportId,
    scheduler_id: '8dc42aa4-5608-4066-bf79-1de2892eab1c',
    description: fallbackScheduler?.description ?? 'Daily Digest',
    email_title:
      fallbackScheduler?.email_title ?? 'Daily Digest - {{date}}',
    frequency: 'daily',
    image_path: `report-images/${reportId}.png`,
    delete_date: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    access_token: accessToken,
    generated_at: weekAgo.toISOString(),
    image_size: 204800,
    image_width: 1280,
    image_height: 2200,
    recipients_sent_to: ['user1@example.com'],
    email_sent_at: weekAgo.toISOString(),
    report_results: {
      report_id: reportId,
      status: 'success',
      date_sent: weekAgo.toISOString(),
      successful_email: ['user1@example.com'],
      failed_email: []
    }
  }

  const sanitizedReport = sanitizeEmailDigestReport(report)

  return res.json({
    ...sanitizedReport,
    report_date_params: {
      report_start_date: weekAgo.toISOString(),
      report_end_date: now.toISOString(),
      comparison_start_date: new Date(weekAgo.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      comparison_end_date: weekAgo.toISOString()
    }
  })
})

// Email Digest Public Report - Metadata + html_content
// GET /email-digest/email-reports/:reportId?access_token=...
app.get('/email-digest/email-reports/:reportId', async (req, res) => {
  await waitABit()
  const { reportId } = req.params
  const { access_token: accessToken } = req.query

  if (!accessToken || accessToken.length !== 48) {
    return res.status(401).json({ message: 'Invalid access token' })
  }

  const db = loadDatabase(req)
  if (!Array.isArray(db.email_digest_reports)) {
    db.email_digest_reports = getInitialEmailDigestReports(
      Array.isArray(db.email_digest_schedulers)
        ? db.email_digest_schedulers
        : getInitialEmailDigestSchedulers()
    )
  }

  const normalizedSchedulersResult = normalizeEmailDigestSchedulers(
    Array.isArray(db.email_digest_schedulers)
      ? db.email_digest_schedulers
      : getInitialEmailDigestSchedulers()
  )
  const schedulerById = new Map(
    normalizedSchedulersResult.schedulers.map(scheduler => [scheduler.id, scheduler])
  )
  const normalizedReportsResult = normalizeEmailDigestReports(
    db.email_digest_reports,
    schedulerById
  )
  const found = normalizedReportsResult.reports.find(r => r.id === reportId)
  const now = new Date()

  return res.json({
    id: reportId,
    description: found?.description ?? 'Daily Digest',
    generated_at: found?.generated_at ?? now.toISOString(),
    html_content: ''
  })
})

function applyStartupScenarioOverride() {
  const startupScenario = scenarioArg || process.env.SCENARIO || null

  if (!startupScenario) {
    return
  }

  console.log(`Applying startup scenario override: ${startupScenario}`)
  const copied = copyScenarioToDatabase(startupScenario)

  if (!copied) {
    console.warn(
      `Failed to apply startup scenario override '${startupScenario}', continuing with current db.json`
    )
  }
}

applyStartupScenarioOverride()

app.listen(port, () => {
  console.log(`!!fake/api.mjs server listening at http://localhost:${port}`)
})
