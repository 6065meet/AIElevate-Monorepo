/**
 * Scenario resolution shared by the fake API server (`api.mjs`) and the scenarios CLI
 * (`scenarios-cli.mjs`).
 *
 * A scenario file on disk is not necessarily the data that should land in `db.json`: it may be a
 * thin override on top of another scenario (`_sourceScenario`), an override on top of the
 * original `db.json` (`_source: 'db.json'`), or a generator template (`_generateLargeDataset`).
 * Both the server's `/scenarios/switch` endpoint and the CLI's `switch`/`set` commands write to
 * the same `db.json`, so they must resolve these markers identically — the CLI used to copy the
 * file verbatim, which left derived scenarios (e.g. every `_sourceScenario` scenario) with the
 * override fragment only and no base data, producing a broken app. Keep this the single source
 * of truth for that resolution.
 */

import fs from 'fs'
import path from 'path'
import { dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

const FAKE_DB_PATH = 'db.json'
const SCENARIOS_PATH = 'scenarios'

export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Loads scenarios index
 * @private
 */
export function loadScenariosIndex() {
  const scenariosIndexPath = path.join(__dirname, SCENARIOS_PATH, 'index.json')
  if (fs.existsSync(scenariosIndexPath)) {
    return JSON.parse(fs.readFileSync(scenariosIndexPath))
  }
  return { scenarios: [], default: null }
}

/**
 * Loads the fake database (the original, unswitched `db.json`).
 * @private
 */
export function loadFakeDB() {
  const fakeDBPath = path.join(__dirname, FAKE_DB_PATH)
  const fakeDB = JSON.parse(fs.readFileSync(fakeDBPath))
  return fakeDB
}

/**
 * Deep-merges `overrideValue` onto `baseValue`. Arrays and primitives replace wholesale; plain
 * objects merge key by key. Used to layer a scenario's override fragment onto its base.
 * @private
 */
export function mergeScenarioOverrides(baseValue, overrideValue) {
  if (overrideValue === undefined) {
    return baseValue
  }

  if (Array.isArray(overrideValue)) {
    return JSON.parse(JSON.stringify(overrideValue))
  }

  if (!isPlainObject(overrideValue)) {
    return overrideValue
  }

  const baseObject = isPlainObject(baseValue) ? baseValue : {}
  const merged = { ...baseObject }

  for (const [key, value] of Object.entries(overrideValue)) {
    merged[key] = mergeScenarioOverrides(baseObject[key], value)
  }

  return merged
}

/**
 * Generates the large dataset for the performance-testing scenario template.
 * @private
 * @param {Object} baseData - Base scenario data carrying `_generateLargeDataset`
 */
export function generateLargeDataset(baseData) {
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
 * Resolves a scenario id to the fully-materialised data that belongs in `db.json`, following
 * `_sourceScenario` chains, `_source: 'db.json'` overrides, and `_generateLargeDataset`
 * templates. Falls back to the original `db.json` when the scenario or its file is missing.
 *
 * @param {string} scenarioId - The scenario ID to load
 */
export function loadScenario(scenarioId) {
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

  if (
    typeof scenarioData._sourceScenario === 'string' &&
    scenarioData._sourceScenario
  ) {
    const sourceScenarioId = scenarioData._sourceScenario

    if (sourceScenarioId === scenarioId) {
      console.warn(
        `Scenario '${scenarioId}' references itself via _sourceScenario, falling back to default database`
      )
      return loadFakeDB()
    }

    const { _sourceScenario, ...scenarioOverrides } = scenarioData
    const sourceScenarioData = loadScenario(sourceScenarioId)

    return mergeScenarioOverrides(sourceScenarioData, scenarioOverrides)
  }

  // If scenario references the original db.json, load that instead
  if (scenarioData._source === 'db.json') {
    console.log(
      `Scenario '${scenarioId}' references original db.json, loading that with scenario overrides`
    )
    const { _source, ...scenarioOverrides } = scenarioData
    return mergeScenarioOverrides(loadFakeDB(), scenarioOverrides)
  }

  // If scenario needs large dataset generation
  if (scenarioData._generateLargeDataset) {
    return generateLargeDataset(scenarioData)
  }

  return scenarioData
}
