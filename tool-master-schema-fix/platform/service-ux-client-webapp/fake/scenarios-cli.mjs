#!/usr/bin/env node

/**
 * Simple CLI tool for managing fake API scenarios
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { dirname } from 'path'
import { loadScenario } from './scenarioResolver.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const CONFIG_PATH = path.join(__dirname, 'config.json')
const SCENARIOS_PATH = path.join(__dirname, 'scenarios', 'index.json')
const DB_PATH = path.join(__dirname, 'db.json')

function loadConfig() {
  if (fs.existsSync(CONFIG_PATH)) {
    return JSON.parse(fs.readFileSync(CONFIG_PATH))
  }
  return { defaultScenario: null }
}

function loadScenarios() {
  if (fs.existsSync(SCENARIOS_PATH)) {
    return JSON.parse(fs.readFileSync(SCENARIOS_PATH))
  }
  return { scenarios: [] }
}

function saveConfig(config) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2))
}

function copyScenarioToDatabase(scenarioId) {
  try {
    const scenarios = loadScenarios()
    const scenario = scenarios.scenarios.find(s => s.id === scenarioId)

    if (!scenario) {
      throw new Error(`Scenario '${scenarioId}' not found`)
    }

    const scenarioPath = path.join(__dirname, 'scenarios', scenario.file)

    if (!fs.existsSync(scenarioPath)) {
      throw new Error(`Scenario file '${scenario.file}' not found`)
    }

    // Resolve the scenario the same way the API server's /scenarios/switch does — following
    // _sourceScenario / _source / _generateLargeDataset — so a derived scenario lands in db.json
    // as fully-materialised data rather than a bare override fragment (which left the app broken).
    const scenarioData = loadScenario(scenarioId)

    // Write the resolved scenario data to db.json
    fs.writeFileSync(DB_PATH, JSON.stringify(scenarioData, null, 2))
    console.log(`✅ Copied scenario '${scenarioId}' data to db.json`)
    return true
  } catch (error) {
    console.error(`❌ Failed to copy scenario '${scenarioId}' to db.json:`, error.message)
    return false
  }
}

function showHelp() {
  console.log(`
Fake API Scenarios CLI

Usage:
  node scenarios-cli.mjs <command> [options]

Commands:
  list                    List all available scenarios
  current                 Show current default scenario
  set <scenario-id>       Set default scenario (copies data to db.json)
  switch <scenario-id>    Switch to scenario temporarily (copies data to db.json without changing default)
  reset                   Reset to no default (leaves current db.json as-is)
  create <new-name> [template-scenario]  Create new scenario from existing scenario or current db.json
  help                    Show this help

Examples:
  node scenarios-cli.mjs list
  node scenarios-cli.mjs set empty-database
  node scenarios-cli.mjs switch single-organization
  node scenarios-cli.mjs reset
  node scenarios-cli.mjs create "my-custom-scenario" empty-database
  node scenarios-cli.mjs create "my-scenario-from-current"
`)
}

function listScenarios() {
  const scenarios = loadScenarios()
  const config = loadConfig()
  
  console.log('\nAvailable Scenarios:')
  console.log('===================')
  
  scenarios.scenarios.forEach(scenario => {
    const isDefault = config.defaultScenario === scenario.id
    const marker = isDefault ? ' [DEFAULT]' : ''
    console.log(`${scenario.id}${marker}`)
    console.log(`  Name: ${scenario.name}`)
    console.log(`  Description: ${scenario.description}`)
    console.log(`  Use Case: ${scenario.useCase}`)
    console.log('')
  })
}

function showCurrent() {
  const config = loadConfig()
  
  console.log('\nCurrent Configuration:')
  console.log('=====================')
  console.log(`Default Scenario: ${config.defaultScenario || 'None (using original db.json)'}`)
  
  if (process.env.SCENARIO) {
    console.log(`Environment Override: ${process.env.SCENARIO}`)
  }
}

function setDefault(scenarioId) {
  const scenarios = loadScenarios()
  const scenario = scenarios.scenarios.find(s => s.id === scenarioId)
  
  if (!scenario) {
    console.error(`Error: Scenario '${scenarioId}' not found.`)
    console.log('\nAvailable scenarios:')
    scenarios.scenarios.forEach(s => console.log(`  - ${s.id}`))
    process.exit(1)
  }
  
  // First copy the scenario data to db.json
  const copySuccess = copyScenarioToDatabase(scenarioId)
  if (!copySuccess) {
    console.error(`Failed to copy scenario data. Aborting.`)
    process.exit(1)
  }

  // Then update the config
  const config = loadConfig()
  const previousDefault = config.defaultScenario
  config.defaultScenario = scenarioId
  
  saveConfig(config)
  
  console.log(`✅ Default scenario changed from '${previousDefault || 'none'}' to '${scenarioId}'`)
  console.log(`   ${scenario.name}: ${scenario.description}`)
}

function switchScenario(scenarioId) {
  const scenarios = loadScenarios()
  const scenario = scenarios.scenarios.find(s => s.id === scenarioId)
  
  if (!scenario) {
    console.error(`Error: Scenario '${scenarioId}' not found.`)
    console.log('\nAvailable scenarios:')
    scenarios.scenarios.forEach(s => console.log(`  - ${s.id}`))
    process.exit(1)
  }
  
  // Copy the scenario data to db.json
  const copySuccess = copyScenarioToDatabase(scenarioId)
  if (!copySuccess) {
    console.error(`Failed to switch to scenario. Aborting.`)
    process.exit(1)
  }

  const config = loadConfig()
  
  console.log(`✅ Switched to scenario '${scenarioId}' (data copied to db.json)`)
  console.log(`   ${scenario.name}: ${scenario.description}`)
  console.log(`   Default scenario setting remains: ${config.defaultScenario || 'none'}`)
}

function resetDefault() {
  const config = loadConfig()
  const previousDefault = config.defaultScenario
  config.defaultScenario = null
  
  saveConfig(config)
  
  console.log(`✅ Default scenario reset from '${previousDefault || 'none'}' (db.json remains as-is)`)
  console.log(`   Note: The current db.json file will continue to be used for all operations`)
}

function createScenario(scenarioName, templateScenario = null) {
  try {
    // Generate scenario ID from name (lowercase, replace spaces with hyphens)
    const scenarioId = scenarioName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    
    if (!scenarioId) {
      throw new Error('Invalid scenario name: must contain at least one alphanumeric character')
    }
    
    // Check if scenario ID already exists
    const scenarios = loadScenarios()
    const existingScenario = scenarios.scenarios.find(s => s.id === scenarioId)
    if (existingScenario) {
      throw new Error(`Scenario with ID '${scenarioId}' already exists`)
    }
    
    let sourceData
    let sourceName
    
    if (templateScenario) {
      // Use existing scenario as template
      const templateScenarioObj = scenarios.scenarios.find(s => s.id === templateScenario)
      if (!templateScenarioObj) {
        throw new Error(`Template scenario '${templateScenario}' not found`)
      }
      
      const templatePath = path.join(__dirname, 'scenarios', templateScenarioObj.file)
      if (!fs.existsSync(templatePath)) {
        throw new Error(`Template scenario file '${templateScenarioObj.file}' not found`)
      }
      
      sourceData = JSON.parse(fs.readFileSync(templatePath))
      sourceName = `template scenario '${templateScenario}'`
    } else {
      // Use current db.json as template
      if (!fs.existsSync(DB_PATH)) {
        throw new Error('db.json not found. Please switch to a scenario first or specify a template scenario.')
      }
      
      sourceData = JSON.parse(fs.readFileSync(DB_PATH))
      sourceName = 'current db.json'
    }
    
    // Update the scenario metadata
    sourceData.name = scenarioName
    sourceData.description = `Custom scenario created from ${sourceName}`
    
    // Create new scenario file
    const scenarioFileName = `${scenarioId}.json`
    const scenarioFilePath = path.join(__dirname, 'scenarios', scenarioFileName)
    fs.writeFileSync(scenarioFilePath, JSON.stringify(sourceData, null, 2))
    
    // Add to scenarios index
    const newScenarioEntry = {
      id: scenarioId,
      file: scenarioFileName,
      name: scenarioName,
      description: `Custom scenario created from ${sourceName}`,
      useCase: 'Custom testing scenario'
    }
    
    scenarios.scenarios.push(newScenarioEntry)
    fs.writeFileSync(SCENARIOS_PATH, JSON.stringify(scenarios, null, 2))
    
    console.log(`✅ Created new scenario '${scenarioId}'`)
    console.log(`   Name: ${scenarioName}`)
    console.log(`   File: ${scenarioFileName}`)
    console.log(`   Source: ${sourceName}`)
    console.log(`   Description: ${newScenarioEntry.description}`)
    
    // Ask if they want to switch to the new scenario
    console.log(`\nTo use this scenario, run:`)
    console.log(`  node scenarios-cli.mjs switch ${scenarioId}`)
    console.log(`Or set it as default:`)
    console.log(`  node scenarios-cli.mjs set ${scenarioId}`)
    
  } catch (error) {
    console.error(`❌ Failed to create scenario '${scenarioName}':`, error.message)
    process.exit(1)
  }
}

// Main CLI logic
const command = process.argv[2]
const arg = process.argv[3]
const arg2 = process.argv[4]

switch (command) {
  case 'list':
    listScenarios()
    break
  case 'current':
    showCurrent()
    break
  case 'set':
    if (!arg) {
      console.error('Error: Please specify a scenario ID')
      console.log('Usage: node scenarios-cli.mjs set <scenario-id>')
      process.exit(1)
    }
    setDefault(arg)
    break
  case 'switch':
    if (!arg) {
      console.error('Error: Please specify a scenario ID')
      console.log('Usage: node scenarios-cli.mjs switch <scenario-id>')
      process.exit(1)
    }
    switchScenario(arg)
    break
  case 'reset':
    resetDefault()
    break
  case 'create':
    if (!arg) {
      console.error('Error: Please specify a scenario name')
      console.log('Usage: node scenarios-cli.mjs create <scenario-name> [template-scenario]')
      console.log('Examples:')
      console.log('  node scenarios-cli.mjs create "My Custom Scenario" empty-database')
      console.log('  node scenarios-cli.mjs create "My Scenario From Current"')
      process.exit(1)
    }
    createScenario(arg, arg2)
    break
  case 'help':
  case '--help':
  case '-h':
    showHelp()
    break
  default:
    console.error(`Error: Unknown command '${command}'`)
    showHelp()
    process.exit(1)
}
