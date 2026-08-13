import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import { dirname } from 'path'
import fs from 'fs'
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// END FAKE DATA

// START FAKE REST SERVICE

//SOME CONFIGURATION
const port = 3030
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

/**
 * Loads scenarios index
 * @private
 */
function loadScenariosIndex() {
  const scenariosIndexPath = path.join(__dirname, SCENARIOS_PATH, 'index.json')
  if (fs.existsSync(scenariosIndexPath)) {
    return JSON.parse(fs.readFileSync(scenariosIndexPath))
  }
  return { scenarios: [], default: null }
}

/**
 * Loads a specific scenario by ID
 * @private
 * @param {string} scenarioId - The scenario ID to load
 */
function loadScenario(scenarioId) {
  const scenariosIndex = loadScenariosIndex()
  const scenario = scenariosIndex.scenarios.find(s => s.id === scenarioId)

  if (!scenario) {
    console.warn(`Scenario '${scenarioId}' not found, falling back to default database`)
    return loadFakeDB()
  }

  const scenarioPath = path.join(__dirname, SCENARIOS_PATH, scenario.file)

  if (!fs.existsSync(scenarioPath)) {
    console.warn(`Scenario file '${scenario.file}' not found, falling back to default database`)
    return loadFakeDB()
  }

  const scenarioData = JSON.parse(fs.readFileSync(scenarioPath))

  // If scenario references the original db.json, load that instead
  if (scenarioData._source === 'db.json') {
    console.log(`Scenario '${scenarioId}' references original db.json, loading that`)
    return loadFakeDB()
  }

  // If scenario needs large dataset generation
  if (scenarioData._generateLargeDataset) {
    return generateLargeDataset(scenarioData)
  }

  return scenarioData
}

/**
 * Generates large dataset for performance testing
 * @private
 * @param {Object} baseData - Base scenario data
 */
function generateLargeDataset(baseData) {
  const orgCount = baseData._organizationCount || 100
  const claimsPerOrg = baseData._claimsPerOrg || 50

  // Generate organizations
  const organizations = []
  for (let i = 1; i <= orgCount; i++) {
    const sqlConnId = `perf-sql-conn-${i.toString().padStart(3, '0')}`
    const smbConnId = `perf-smb-conn-${i.toString().padStart(3, '0')}`
    organizations.push({
      id: `perf-org-${i.toString().padStart(3, '0')}`,
      name: `Performance Test Hospital ${i}`,
      description: `Generated organization ${i} for performance testing`,
      ehr_vendor_id: 'nextgen',
      connection_id: sqlConnId,
      connection_ids: [sqlConnId, smbConnId],
      connections: [
        {
          id: sqlConnId,
          name: 'Next Gen Connection',
          type: 'sql',
          frequency: 'daily',
          config: { type: 'sql', host: `db.perf-${i}.example.com`, port: 1433, user: 'dbuser', database: 'ehr_database' }
        },
        {
          id: smbConnId,
          name: 'File Share Connection',
          type: 'smb',
          frequency: 'daily',
          config: { type: 'smb', host: `files.perf-${i}.example.com`, port: 445, user: 'smbuser', share: 'ehr_share' }
        }
      ],
      administrators: ['admin1@test.com'],
      notes: true,
      status: 'Healthy',
      last_processed_at: null,
      frequency: 'daily',
      time: 'Unknown',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })
  }

  // Generate claims
  const claims = []
  for (let orgIdx = 0; orgIdx < orgCount; orgIdx++) {
    for (let claimIdx = 1; claimIdx <= claimsPerOrg; claimIdx++) {
      const claimId = `PERF-${(orgIdx + 1).toString().padStart(3, '0')}-${claimIdx.toString().padStart(3, '0')}`
      claims.push({
        claimId,
        encounter: { id: `ENC-${claimId}` },
        payer: { name: `Test Insurance ${(claimIdx % 5) + 1}` },
        patientName: `Test Patient ${claimId}`,
        patientId: `patient-${claimId.toLowerCase()}`,
        allowedAmount: Math.floor(Math.random() * 5000),
        billedAmount: Math.floor(Math.random() * 8000),
        paidAmount: Math.floor(Math.random() * 4000),
        deniedAmount: Math.floor(Math.random() * 1000),
        potentialAmount: Math.floor(Math.random() * 2000),
        claimStatus: ['not_started', 'complete', 'in_progress', 'unsolvable'][Math.floor(Math.random() * 4)],
        lastUpdated: new Date(2025, 7, Math.floor(Math.random() * 26) + 1).toISOString()
      })
    }
  }

  return {
    ...baseData,
    organizations: { docs: organizations },
    organizations_all: organizations,
    claims
  }
}

/**
 * Loads the fake database (original function, now used as fallback)
 * @private
 */
function loadFakeDB() {
  //gets the entire fake database from a json file with name stored in FAKE_DB_PATH
  //this is a synchronous operation, so it will block the event loop
  //we call this whenever a request is made to the server, so that we always have the latest data
  const fakeDBPath = path.join(__dirname, FAKE_DB_PATH)
  const fakeDB = JSON.parse(fs.readFileSync(fakeDBPath))
  return fakeDB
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
 * Parses filter parameters from query string
 * Expected format: filter[0]=field:operator:value1,value2
 * Supports ListParams schema operators: eq, neq, gt, gte, lt, lte, contains, includes, exists, notExists
 * Supports wildcard field: _any
 * Supports multi-field: field1,field2,field3:operator:value
 * 
 * @private
 * @param {Object} query - Express request query object
 * @returns {Array} Array of filter objects {fields, operator, values}
 */
function parseFilters(query) {
  const filters = []
  let index = 0
  
  while (query[`filter[${index}]`]) {
    const filterStr = query[`filter[${index}]`]
    const parts = filterStr.split(':')
    
    if (parts.length >= 2) {
      const fieldsPart = parts[0]
      const operator = parts[1]
      // Join remaining parts in case value contains colons
      const value = parts.slice(2).join(':')
      
      // Parse fields - can be comma-separated or wildcard (_any)
      const fields = fieldsPart === '_any' 
        ? ['_any']
        : fieldsPart.split(',').map(f => f.trim()).filter(f => f.length > 0)
      
      // For includes operator, split values by comma
      // Values are URL-encoded in the query string to preserve commas within values
      let values = []
      if (operator === 'includes' && value) {
        values = value.split(',').map(v => decodeURIComponent(v.trim())).filter(v => v.length > 0)
      } else if (value) {
        values = [value]
      }
      
      filters.push({ fields, operator, values })
    }
    
    index++
  }
  
  return filters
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
      const fieldValue = item[field]
      return applyFilterToField(fieldValue, { fields: [field], operator, values })
    })
  }
  
  // Single field filter
  const field = fields[0]
  const itemValue = item[field]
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
  
  const itemValueStr = String(itemValue).toLowerCase()
  
  switch (operator) {
    case 'eq': // equals (exact match)
      return values.some(v => itemValueStr === String(v).toLowerCase())
    
    case 'neq': // not equals
      return !values.some(v => itemValueStr === String(v).toLowerCase())
    
    case 'includes': // value is in the provided list (for multi-value filters)
      return values.some(v => itemValueStr === String(v).toLowerCase())
    
    case 'contains': // field value contains the search string
      return values.some(v => itemValueStr.includes(String(v).toLowerCase()))
    
    case 'gt': // Greater than (numeric)
      return Number(itemValue) > Number(values[0])
    
    case 'gte': // Greater than or equal (numeric)
      return Number(itemValue) >= Number(values[0])
    
    case 'lt': // Less than (numeric)
      return Number(itemValue) < Number(values[0])
    
    case 'lte': // Less than or equal (numeric)
      return Number(itemValue) <= Number(values[0])
    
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
function applyFiltersAndSorting(data, query) {
  let result = [...data]
  
  // Apply filters
  const filters = parseFilters(query)
  if (filters.length > 0) {
    result = result.filter(item => {
      // Item must match ALL filters (AND logic)
      return filters.every(filter => applyFilter(item, filter))
    })
  }
  
  // Apply sorting
  const sorts = parseSorts(query)
  if (sorts.length > 0) {
    result.sort((a, b) => {
      for (const sort of sorts) {
        const { field, direction } = sort
        const aValue = a[field]
        const bValue = b[field]
        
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

  function buildDistinctDataRows(data, distinctFields) {
    const distinctRowsByKey = new Map()

    for (const item of data) {
      const keyValues = distinctFields.map(field => item[field] ?? null)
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
          row[field] = value
        }
      })

      distinctRowsByKey.set(rowKey, row)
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
    const filteredData = applyFiltersAndSorting(data, query)
    const distinctFields = parseDistinctFields(query)
    const page = parsePositiveInt(query.page, 1)

    if (distinctFields.length > 0) {
      const distinctData = buildDistinctDataRows(filteredData, distinctFields)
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
          filter: [],
          filterOr: []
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
        filter: [],
        filterOr: []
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
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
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
  if (req) {
    const db = loadDatabase(req)
    if (db.organizations_all && Array.isArray(db.organizations_all) && db.organizations_all.length > 0) {
      organizationIds = db.organizations_all.map(org => org.id)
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
      organization_ids: contractOrgIds,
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
    "release-ux-ai-4019-ehr-connection": true,
    "release-ux-ai-4380-initial-user-onboarding-saas": true,
    "release-ux-ai-5377-claim-flow": true,
    "release-ux-ai-5457-claim-note": true,
    "release-ux-ai-570-login-documentation": true,
    "release-ux-ai-5953-ai-agent-logs": true,
    "release-ux-ai-8170-show-true-pay": true,
    "release-ux-ai-8960-bypass-onboarding": true,
    "release-ux-ai-9413-use-source-modified-date": true,
    "release-ux-ai-4020-show-daily-digest-reports": true,
    "release-ux-ai-11210-enable-clinical-notes": true,
    "release-ux-ai-8166-show-claimflowv-2": false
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
  const redirectUrl = `/login/return`
  console.log(`redirectUrl: ${redirectUrl}`)
  // use express to redirect to the redirectUrl
  //return an actual html page that redirects to the redirectUrl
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
app.get('/user_preferences', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  // Initialize user_preferences if it doesn't exist
  if (!db.user_preferences) {
    db.user_preferences = []
  }

  // Return all preferences as parsed objects
  const parsedPreferences = db.user_preferences.map(pref => {
    try {
      return {
        ...pref,
        value: typeof pref.value === 'string' ? JSON.parse(pref.value) : pref.value
      }
    } catch (error) {
      console.error(`Failed to parse preference ${pref.name}:`, error)
      return null
    }
  }).filter(Boolean)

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
    const parsedPreference = {
      ...preference,
      value: typeof preference.value === 'string' ? JSON.parse(preference.value) : preference.value
    }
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

  const preferenceObject = {
    _id: existingIndex >= 0 ? db.user_preferences[existingIndex]._id : generateGuid(),
    name: preferenceName,
    value: value, // Store as string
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
  res.json(db['organizations-status-check'])
})
app.get('/organizations/all', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const organizationsAll =
    db['organizations_all'] ?? db.organizations?.docs ?? []
  res.json(Array.isArray(organizationsAll) ? organizationsAll : [])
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

  // Simulate connection testing with various outcomes
  // Check for test scenarios in the config
  if (config.host && config.host.includes('test.fail')) {
    return res.json({
      success: false,
      message: 'Connection failed: Unable to connect to database server',
      error: 'CONNECTION_FAILED'
    })
  }

  if (config.host && config.host.includes('test.auth.fail')) {
    return res.json({
      success: false,
      message: 'Connection failed: Authentication error',
      error: 'UNAUTHORIZED'
    })
  }

  if (config.host && config.host.includes('test.timeout')) {
    return res.json({
      success: false,
      message: 'Connection failed: Connection timeout',
      error: 'TIMEOUT'
    })
  }

  // Default to success for most cases
  const successRate = 0.9 // 90% success rate
  const isSuccess = Math.random() < successRate

  if (isSuccess) {
    res.json({
      success: true,
      message: config.type === 'smb'
        ? `SMB file share '${config.share || config.host || 'share'}' is accessible`
        : `Connection to ${config.host || 'database server'} verified successfully`
    })
  } else {
    // Random failure scenarios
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
    res.json({
      success: false,
      ...failure
    })
  }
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
          org.connections[idx] = {
            ...org.connections[idx],
            ...updateData,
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
  if (config?.host?.includes('test.fail')) {
    return res.json({ success: false, message: 'Connection failed: Unable to connect to server', error: 'CONNECTION_FAILED' })
  }
  if (config?.host?.includes('test.auth.fail')) {
    return res.json({ success: false, message: 'Connection failed: Authentication error', error: 'UNAUTHORIZED' })
  }

  const isSmb = config?.type === 'smb'
  const isSuccess = Math.random() < 0.9

  if (isSuccess) {
    res.json({
      success: true,
      message: isSmb
        ? `SMB file share '${config?.share || config?.host || 'share'}' is accessible`
        : `Connection to ${config?.host || 'database server'} verified successfully`
    })
  } else {
    res.json({ success: false, message: 'Connection failed: Server temporarily unavailable', error: 'SERVER_UNAVAILABLE' })
  }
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

  // Default to success
  const successRate = 0.85 // 85% success rate for existing connections
  const isSuccess = Math.random() < successRate

  if (isSuccess) {
    res.json({
      success: true,
      message: `Connection ${connectionId} for organization ${organizationId} tested successfully`
    })
  } else {
    // Random failure for existing connections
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
    res.json({
      success: false,
      ...failure
    })
  }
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

  // Update the status check to reflect the new organization
  if (db['organizations-status-check']) {
    db['organizations-status-check'].totalOrganizations = db.organizations_all.length
  }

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

  if (sqlConnection?.config?.host?.includes('test.fail.connection')) {
    return res.status(400).json({ error: 'Connection test failed: Unable to connect to database' })
  }

  const organizationId = `org-${generateGuid()}`
  const sqlConnectionId = sqlConnection ? `conn-sql-${generateGuid()}` : null
  const smbConnectionId = smbConnection ? `conn-smb-${generateGuid()}` : null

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

  const connectionIds = responseConnections.map(c => c.id)
  const primaryFrequency = (sqlConnection || smbConnection)?.frequency || 'daily'

  const organizationSummary = {
    id: organizationId,
    name: organizationData.name,
    description: organizationData.description || '',
    ehr_vendor_id: organizationData.ehr_vendor_id,
    connection_id: sqlConnectionId, // legacy field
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
  if (db['organizations-status-check']) {
    db['organizations-status-check'].totalOrganizations = db.organizations_all.length
  }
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
  const codeTypes = ['CPT', 'HCPCS', 'ICD', 'DRG', 'MS-DRG', 'NDC', 'LOCAL']
  const planTypes = ['PPO', 'HMO', 'EPO', 'POS']
  const methodologies = ['case rate', 'fee schedule', 'percent of total billed charges', 'per diem', 'other']
  const settings = ['inpatient', 'outpatient', 'both']
  const algorithms = ['percentage of billed charges', 'fee schedule', 'per diem', 'case rate', 'capitation', 'bundled payment']
  const drugUnitsOfMeasurement = ['1', '5', '10', '100', '500', '1000']
  const drugTypesOfMeasurement = ['GR', 'ML', 'ME', 'UN', 'F2', 'GM', 'EA']
  const modifiersList = ['50,51', '59,76', 'RT,LT', '22,62', '78,79', '80,81', '50', '59']

  const charges = []

  // Determine which contracts to generate charges for
  const contracts = contractId
    ? [{ id: contractId }] // Single contract
    : Array.isArray(db.contracts)
      ? db.contracts // Use db.contracts directly if it's an array (supports empty scenarios)
      : (db.contracts?.docs || generateContracts(50, req)) // All contracts (legacy fallback)

  // Generate 100 charges for single contract, 10 per contract for all contracts
  const chargesPerContract = contractId ? 100 : 10

  for (const contract of contracts) {
    for (let i = 0; i < chargesPerContract; i++) {
      const isDrugRelated = i % 5 === 0
      const hasModifiers = i % 3 === 0
      const hasStandardChargePercentage = i % 4 === 0

      const charge = {
        id: `charge-${contract.id}-${i}`,
        contract_id: contract.id,
        description: `Medical service ${i + 1}`,
        code_type: codeTypes[Math.floor(Math.random() * codeTypes.length)],
        code: `${Math.floor(Math.random() * 90000) + 10000}`,
        setting: settings[Math.floor(Math.random() * settings.length)],
        payer_id: `payer-${Math.floor(Math.random() * 10) + 1}`,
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
  res.json({
    ...scenariosIndex,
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
      description: scenarioData.description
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

  const orgIndex = db.organizations_all.findIndex(org => org.id === organizationId)
  if (orgIndex === -1) {
    return res.status(404).json({ error: `Organization '${organizationId}' not found` })
  }

  const existingOrg = db.organizations_all[orgIndex]

  // If connections array is provided, merge each entry into the existing connection
  // by ID rather than replacing the whole array. This preserves fields the client
  // doesn't include in the update payload (last_processed_at, created_at, error, …).
  let updatedConnections = existingOrg.connections
  let updatedConnectionIds = existingOrg.connection_ids
  if (updateData.connections && Array.isArray(updateData.connections)) {
    const existingConns = existingOrg.connections || []
    // Merge updates into existing connections; preserve any connection not mentioned
    const mergedMap = new Map(existingConns.map(c => [c.id, c]))
    for (const update of updateData.connections) {
      if (update.id && mergedMap.has(update.id)) {
        mergedMap.set(update.id, { ...mergedMap.get(update.id), ...update, updated_at: new Date().toISOString() })
      } else if (update.id) {
        // New connection not previously in the list
        mergedMap.set(update.id, { ...update, updated_at: new Date().toISOString() })
      }
    }
    updatedConnections = [...mergedMap.values()]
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
  saveDatabase(req, db)

  res.json(updatedOrg)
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
  saveDatabase(req, db)

  res.json(updatedOrg)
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

app.get('/users/accounts', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)
  const accounts = db['accounts'] ?? {"accounts":[]}
  res.json(accounts)
})
app.delete('/users/:email', async (req, res) => {
  await waitABit()
const email = req.params.email
   const db = loadDatabase(req)
  //if email contains 'really.allow.delete' then actually delete the user
  if (email.includes('really.allow.delete')) {
    //delete the user with the given email
    db.accounts.accounts = db.accounts.accounts.filter(user => user.email !== email)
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

  return claims.map(claim => {
    const updatedClaim = { ...claim }

    updatedClaim.claimId = updatedClaim.claimId || updatedClaim.id || `CLM${String(Math.floor(Math.random() * 900000) + 100000)}`
    updatedClaim.id = updatedClaim.id || updatedClaim.claimId
    // _id mirrors the ES document id — required by ClaimSummarySchema
    updatedClaim._id = updatedClaim._id || updatedClaim.id

    // --- Legacy field normalization ---

    // claimStatus (flat) → status (canonical)
    if (!updatedClaim.status && updatedClaim.claimStatus) {
      updatedClaim.status = updatedClaim.claimStatus
    }

    // lastUpdated (flat) → source_modified_at (canonical)
    // Keep lastUpdated as-is so sort/display code that references it still works.
    if (!updatedClaim.source_modified_at && updatedClaim.lastUpdated) {
      updatedClaim.source_modified_at = updatedClaim.lastUpdated
    }

    // patientName + patientId (flat) → patient object (canonical)
    if (!updatedClaim.patient && (updatedClaim.patientName || updatedClaim.patientId)) {
      const fullName = updatedClaim.patientName || ''
      const spaceIdx = fullName.indexOf(' ')
      const firstname = spaceIdx === -1 ? fullName : fullName.slice(0, spaceIdx)
      const lastname = spaceIdx === -1 ? '' : fullName.slice(spaceIdx + 1)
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
    organizationIds = [] //ignored in our little fake api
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

  // Filter by organization IDs (for now, we'll simulate this by just checking if any org IDs are provided)
  // In a real implementation, claims would have organizationId fields to filter by

  // Apply claimFilters (TERMS and RANGE) sent by the frontend
  if (Array.isArray(claimFilters) && claimFilters.length > 0) {
    claims = claims.filter(claim => {
      return claimFilters.every(filter => {
        if (filter.type === 'TERMS') {
          if (!filter.values || filter.values.length === 0) return true
          const valuesToMatch = filter.values.map(v => v.toLowerCase())
          switch (filter.field) {
            case 'id':
              return valuesToMatch.includes((claim.id ?? '').toLowerCase())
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
      if (field === 'potentialAmount' || field === 'allowedAmount' || field === 'billedAmount' ||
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

app.get('/claims/:id', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  const transformClaimDetail = (claim) => {
    // Ensure claimId matches id (use existing id as claimId for consistency)
    claim.claimId = claim.claimId || claim.id
    claim.id = claim.id || claim.claimId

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

    return claim
  }

  // First, try to find the claim in the full normalized set (includes test claims) by id
  const allClaims = buildNormalizedClaims(db)
  const claim = allClaims.find(c => c.id === req.params.id)
  if (claim) {
    return res.json(transformClaimDetail({ ...claim }))
  }

  // Fallback: Check if the scenario has a static claim data object
  if (db.claim) {
    if (typeof db.claim === 'object') {
      const claim = transformClaimDetail({ ...db.claim })
      // Override id to match requested id
      claim.id = req.params.id
      claim.claimId = req.params.id
      return res.json(claim)
    }
    if (typeof db.claim === 'string' && db.claim.endsWith('.json')) {
      // load the referenced json file
      const claimFilePath = path.join(__dirname, `${db.claim}`)
      if (fs.existsSync(claimFilePath)) {
        const claimData = JSON.parse(fs.readFileSync(claimFilePath))
        const claim = transformClaimDetail({ ...claimData })
        // Override id to match requested id
        claim.id = req.params.id
        claim.claimId = req.params.id
        return res.json(claim)
      }
    }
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
            "id": "5UHzZJcBtv3XHPi-O3ag"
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
      title: 'Daily Digest',
      email_subject: 'Daily Digest - {{date}}',
      recipients: ['user1@example.com', 'user2@example.com'],
      start_on: '2026-01-26T08:00:00.000Z',
      frequency: 'daily',
      status: 'active',
      crontab: '0 8 * * *'
    },
    {
      id: '01e3068b-1b35-4a03-ab78-1bdb22fb5849',
      title: 'Weekly Summary Report',
      email_subject: 'Weekly Summary Report - {{date}}',
      recipients: ['user1@example.com', 'user2@example.com', 'user3@example.com'],
      start_on: '2026-01-20T08:00:00.000Z',
      frequency: 'weekly',
      status: 'inactive',
      crontab: '0 8 * * 1'
    },
    {
      id: '535ef970-403a-4d35-9095-f72026301574',
      title: 'Monthly Performance Report',
      email_subject: 'Monthly Performance Report - {{date}}',
      recipients: ['user1@example.com', 'user2@example.com'],
      start_on: '2026-01-01T08:00:00.000Z',
      frequency: 'monthly',
      status: 'active',
      crontab: '0 8 1 * *'
    }
  ]
}

// Email Digest Schedulers - GET /email-digest/schedulers
app.get('/email-digest/schedulers', async (req, res) => {
  await waitABit()
  const db = loadDatabase(req)

  // Initialize email_digest_schedulers array if it doesn't exist (in memory only)
  if (!Array.isArray(db.email_digest_schedulers)) {
    db.email_digest_schedulers = getInitialEmailDigestSchedulers()
  }

  // Return paginated response
  res.json({
    data: db.email_digest_schedulers,
    metadata: {
      pagination: {
        type: 'offset',
        page: 1,
        size: db.email_digest_schedulers.length,
        total: db.email_digest_schedulers.length,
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

  const scheduler = db.email_digest_schedulers.find(s => s.id === schedulerId)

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
  const newScheduler = {
    id: generateGuid(),
    ...req.body
  }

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

  const index = db.email_digest_schedulers.findIndex(s => s.id === schedulerId)

  if (index === -1) {
    res.status(404).json({ error: 'Scheduler not found' })
    return
  }

  // Update scheduler, preserving ID
  db.email_digest_schedulers[index] = {
    ...db.email_digest_schedulers[index],
    ...req.body,
    id: schedulerId // Ensure ID doesn't change
  }

  saveDatabase(req, db)
  res.json(db.email_digest_schedulers[index])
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

    const sentAt = new Date(now)
    sentAt.setDate(sentAt.getDate() - daysAgo)
    const generatedAt = new Date(sentAt)
    generatedAt.setMinutes(generatedAt.getMinutes() - 5)
    const deleteDate = new Date(sentAt)
    deleteDate.setDate(deleteDate.getDate() + 30)

    return {
      id: generateGuid(),
      scheduler_id: schedulerId,
      title: scheduler?.title ?? 'Generated Report',
      frequency: scheduler?.frequency ?? 'daily',
      image_path: `report-images/${generateGuid()}.png`,
      delete_date: deleteDate.toISOString(),
      access_token: 'a'.repeat(48),
      generated_at: generatedAt.toISOString(),
      image_size: 204800,
      image_width: 1280,
      image_height: 2200,
      recipients_sent_to: success ? ['user1@example.com', 'user2@example.com'] : [],
      email_sent_at: sentAt.toISOString()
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
        title:
          schedulerSeed.title ?? scheduler?.title ?? 'Staging generated report seed',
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
        recipients_sent_to: ['bhumika.solanki.ext@ailevate.com'],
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
          status: 'success',
          date_sent: sentAt.toISOString(),
          successful_email: ['bhumika.solanki.ext@ailevate.com'],
          failed_email: []
        },
        __schemaValid: isSchemaValid
      }

      if (!isSchemaValid) {
        // Deliberately remove a required field so these can represent filtered-out hits.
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

  if (!Array.isArray(db.email_digest_reports)) {
    const seededReports = buildSeededEmailDigestReports(
      db.email_digest_reports_seed,
      db.email_digest_schedulers
    )

    db.email_digest_reports =
      seededReports.length > 0
        ? seededReports
        : getInitialEmailDigestReports(db.email_digest_schedulers)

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
    db.email_digest_schedulers.map(scheduler => [scheduler.id, scheduler])
  )

  let reports = db.email_digest_reports.map(report => {
    const scheduler = schedulerById.get(report.scheduler_id)
    if (!scheduler) {
      return report
    }

    return {
      ...report,
      title: scheduler.title,
      frequency: scheduler.frequency
    }
  })
  reports = applyFiltersAndSorting(reports, effectiveQuery)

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

  const found = db.email_digest_reports.find(r => r.id === reportId)
  const now = new Date()
  const weekAgo = new Date(now)
  weekAgo.setDate(weekAgo.getDate() - 7)

  const report = found ?? {
    id: reportId,
    scheduler_id: '8dc42aa4-5608-4066-bf79-1de2892eab1c',
    title: 'Daily Digest',
    frequency: 'daily',
    image_path: `report-images/${reportId}.png`,
    delete_date: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    access_token: accessToken,
    generated_at: weekAgo.toISOString(),
    image_size: 204800,
    image_width: 1280,
    image_height: 2200,
    recipients_sent_to: ['user1@example.com'],
    email_sent_at: weekAgo.toISOString()
  }

  return res.json({
    ...report,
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

  const found = db.email_digest_reports.find(r => r.id === reportId)
  const now = new Date()

  return res.json({
    id: reportId,
    title: found?.title ?? 'Daily Digest',
    generated_at: found?.generated_at ?? now.toISOString(),
    html_content: ''
  })
})

app.listen(port, () => {
  console.log(`!!fake/api.mjs server listening at http://localhost:${port}`)
})
