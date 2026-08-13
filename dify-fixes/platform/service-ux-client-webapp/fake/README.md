# Test Scenarios System

This directory contains test scenarios for the fake API server, allowing you to easily test different data states and user flows.

## 🔄 How Scenarios Work (Updated Behavior)

**Important**: The scenario system now works differently for improved testing:

- When you switch to a scenario (either as default or temporarily), the scenario data is **copied** to `db.json`
- All API operations always read/write from `db.json` 
- This means your changes are **always saved** and **persistent**
- Scenario files in the `scenarios/` folder remain unchanged as templates
- Each scenario switch replaces the current `db.json` content

**Benefits**:
- ✅ Easy testing with stable, predictable data
- ✅ Changes are always saved between server restarts  
- ✅ No more confusion about when data persists
- ✅ Scenario files remain clean templates

## 🎛️ Dashboard

The fake API server now includes a comprehensive dashboard at **http://localhost:3030** that shows:

- Current scenario configuration and status
- All available scenarios with descriptions
- Quick test links and actions
- Live configuration management
- Full documentation

Simply start the server and visit the root URL:

```bash
node fake/api.mjs
# Then open http://localhost:3030

# Or use the npm script
npm run fake:dashboard
```

## Available Scenarios

### 1. `empty-database`
- **Use Case**: Testing first-time setup flows, onboarding
- **Description**: New installation with no organizations, minimal data
- **Data**: 
  - No organizations
  - Empty claims list
  - Basic login methods only
  - Single admin user

### 2. `single-organization` 
- **Use Case**: Testing basic CRUD operations, simple workflows
- **Description**: Basic setup with one organization for testing core functionality
- **Data**:
  - 1 organization
  - 1 sample claim
  - 1 EHR vendor
  - Test user with admin rights

### 3. `full-production`
- **Use Case**: Testing with realistic data volumes, integration testing
- **Description**: Full dataset similar to production (uses original db.json)
- **Data**: Complete production-like dataset from db.json

### 4. `performance-testing`
- **Use Case**: Load testing, performance optimization
- **Description**: Large automatically generated dataset
- **Data**:
  - 100 organizations (configurable)
  - 5000+ claims (50 per org, configurable)
  - Multiple EHR vendors

## Setting Default Scenarios

You don't have to specify the scenario in every request! There are several ways to set a default scenario:

### Method 1: Configuration File (Recommended)
Edit `fake/config.json`:
```json
{
  "defaultScenario": "empty-database"
}
```

Or use the CLI tool:
```bash
# Set default scenario (copies data to db.json and sets as default)
node fake/scenarios-cli.mjs set empty-database

# Switch to scenario temporarily (copies data to db.json without changing default)
node fake/scenarios-cli.mjs switch single-organization

# List scenarios and see current default
node fake/scenarios-cli.mjs list

# Reset default setting (leaves current db.json as-is)  
node fake/scenarios-cli.mjs reset
```

### Method 2: Environment Variable
```bash
# Set for current session
export SCENARIO=empty-database
node fake/api.mjs

# Or set inline
SCENARIO=empty-database node fake/api.mjs
```

### Method 3: Command Line Argument
```bash
node fake/api.mjs --scenario=empty-database
```

### Method 4: Runtime API Call
```bash
# Set default via API (persists to config.json)
curl -X POST "http://localhost:3030/scenarios/default/empty-database"

# Reset default via API
curl -X DELETE "http://localhost:3030/scenarios/default"
```

### Priority Order
When multiple defaults are set, they are resolved in this order:
1. **Query parameter**: `?scenario=...` (always wins)
2. **HTTP header**: `X-Scenario: ...`
3. **Command line**: `--scenario=...`
4. **Environment variable**: `SCENARIO=...`
5. **Config file**: `config.json`
6. **Scenarios index**: `default` field in `index.json`
7. **Fallback**: Original `db.json`

### NPM Scripts
Convenient scripts are available in `package.json`:

```bash
# Start with empty database scenario
npm run fake:empty

# Start with single organization scenario  
npm run fake:single

# Start with performance testing scenario
npm run fake:perf

# Start with default from config
npm run fake
```

### Method 1: Query Parameter
Add `?scenario=<scenario-id>` to any API request:

```bash
# Test with empty database
curl "http://localhost:3030/organizations?scenario=empty-database"

# Test with single organization
curl "http://localhost:3030/organizations?scenario=single-organization"

# Performance testing
curl "http://localhost:3030/organizations?scenario=performance-testing"
```

### Method 2: HTTP Header
Send `X-Scenario: <scenario-id>` header:

```bash
curl -H "X-Scenario: empty-database" "http://localhost:3030/organizations"
```

### Method 3: Frontend/Browser
In your browser's developer console:

```javascript
// Set scenario for current session
sessionStorage.setItem('scenario', 'empty-database')

// Or add to any fetch request
fetch('/organizations?scenario=empty-database')
```

## Scenario Management API

### List Available Scenarios
```bash
GET /scenarios
```

Returns all available scenarios with metadata and current default information:
```json
{
  "scenarios": [...],
  "default": "full-production",
  "currentDefault": "single-organization",
  "configuredDefault": "single-organization"
}
```

### Get Specific Scenario Data
```bash
GET /scenarios/{scenarioId}
```

Returns the complete data for a specific scenario.

### Switch to Scenario Temporarily
```bash
POST /scenarios/switch/{scenarioId}
```

Copies scenario data to db.json without changing the default scenario setting.

### Set Default Scenario
```bash
POST /scenarios/default/{scenarioId}
```

Copies scenario data to db.json and sets as the default scenario (saves to config.json).

### Reset Default Scenario  
```bash
DELETE /scenarios/default
```

Resets the default scenario setting (leaves current db.json unchanged).

## How to Use Scenarios

## Creating New Scenarios

1. Create a new JSON file in `scenarios/` directory
2. Follow the structure of existing scenarios
3. Add entry to `scenarios/index.json`
4. Restart the fake API server

### Scenario File Structure

```json
{
  "name": "Your Scenario Name",
  "description": "Description of what this scenario tests",
  "loginMethods": { ... },
  "profile": { ... },
  "claims": [ ... ],
  "organizations": { ... },
  "organizations-ehr-vendors": [ ... ],
  "organizations-status-check": { ... }
}
```

### Special Scenario Features

#### Large Dataset Generation
Add these properties to auto-generate large datasets:

```json
{
  "_generateLargeDataset": true,
  "_organizationCount": 100,
  "_claimsPerOrg": 50
}
```

#### Reference Original Database
To use the original db.json data:

```json
{
  "_source": "db.json"
}
```

## Examples

### Testing Empty State Flow
```bash
# Start with empty database
curl "http://localhost:3030/organizations?scenario=empty-database"
# Should return empty organizations array

# Test status check
curl "http://localhost:3030/organizations/status-check?scenario=empty-database"  
# Should return totalOrganizations: 0
```

### Testing Performance
```bash
# Load performance scenario
curl "http://localhost:3030/organizations?scenario=performance-testing"
# Returns 100 organizations

curl "http://localhost:3030/claims?scenario=performance-testing"
# Returns 5000+ claims
```

### Testing in Frontend Code
```javascript
// Test component with different scenarios
const testScenarios = ['empty-database', 'single-organization', 'full-production']

testScenarios.forEach(scenario => {
  test(`Organizations component with ${scenario}`, async () => {
    const response = await fetch(`/organizations?scenario=${scenario}`)
    const data = await response.json()
    // Your assertions here
  })
})

// Test KPI endpoints with scenarios
test('KPI total revenue with empty database', async () => {
  const response = await fetch('/kpi/total_revenue?scenario=empty-database', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dateRange: { start: '2025-01-01', end: '2025-08-26' } })
  })
  const data = await response.json()
  expect(data.currentValue).toBeNull()
  expect(data.message).toContain('No revenue data available')
})
```

## Scenario-Aware Endpoints

The following endpoints now respect scenario data:

### Data Endpoints
- **`GET /organizations`** - Returns organizations from current scenario
- **`GET /organizations/status-check`** - Returns status based on scenario org count
- **`GET /organizations/ehr-vendors`** - Returns scenario-specific EHR vendors
- **`GET /users/profile`** - Returns scenario-specific user profile
- **`GET /login_methods`** - Returns scenario-specific login methods
- **`POST /claims`** - Returns scenario-specific claims data

### KPI Endpoints (NEW!)
- **`POST /kpi/welcome`** - Returns scenario-aware welcome messages
- **`POST /kpi/total_revenue`** - Returns scenario-based revenue data
- **`POST /kpi/potential_revenue`** - Returns scenario-based potential revenue
- **`POST /kpi/denied_claims`** - Returns scenario-based denied claims count
- **`POST /kpi/claim_value`** - Returns scenario-based claim values
- **`POST /kpi/revenue_recollection_rate`** - Returns scenario-based rates
- **`POST /kpi/accounts_receivable`** - Returns scenario-based AR data
- **`POST /kpi/write_off_ratio`** - Returns scenario-based write-off ratios

### Scenario-Specific KPI Behavior

#### Empty Database Scenario
```bash
# Returns null values with helpful messages
curl -X POST "/kpi/total_revenue?scenario=empty-database" \
  -d '{"dateRange":{"start":"2025-01-01","end":"2025-08-26"}}'
# Response: {"currentValue": null, "message": "No revenue data available - add organizations first"}
```

#### Single Organization Scenario  
```bash
# Returns realistic single-org values
curl -X POST "/kpi/total_revenue?scenario=single-organization" \
  -d '{"dateRange":{"start":"2025-01-01","end":"2025-08-26"}}'
# Response: {"currentValue": {"unit": "currency", "value": 800}}
```

#### Performance Testing Scenario
```bash
# Returns large-scale values
curl -X POST "/kpi/total_revenue?scenario=performance-testing" \
  -d '{"dateRange":{"start":"2025-01-01","end":"2025-08-26"}}'
# Response: {"currentValue": {"unit": "currency", "value": 15000000}}
```

## Notes

- **NEW BEHAVIOR**: Scenarios are copied to `db.json` when switched, not loaded dynamically
- All API operations read/write from `db.json` for consistent, persistent data
- Scenario files in `scenarios/` folder remain unchanged as templates
- Changes are always saved and persist between server restarts
- If scenario is not found, system falls back to current `db.json` content
- The fake API server must be restarted after adding new scenarios to index.json
- Performance scenarios generate data dynamically when copied to `db.json`
