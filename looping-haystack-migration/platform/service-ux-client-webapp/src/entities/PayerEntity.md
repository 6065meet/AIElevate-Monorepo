# PayerEntity Implementation Summary

## Overview
Created a new `PayerEntity` class that wraps `ContractDomain.Payer` data and adds a `parentPayer` computed property to identify the parent healthcare provider organization.

## Files Created/Modified

### 1. Created: `src/enums/ParentPayer.ts`
- **Purpose**: Enum for identifying parent healthcare providers
- **Values**: 
  - `AETNA`
  - `UNITED_HEALTHCARE`
  - `CIGNA`
  - `BLUE_CROSS_BLUE_SHIELD`
  - `HUMANA`
  - `ANTHEM`
  - `MEDICARE`
  - `MEDICAID`
  - `KAISER`
  - `TRICARE`
  - `UNKNOWN`

### 2. Created: `src/entities/PayerEntity.ts`
- **Purpose**: Entity class that wraps ContractDomain.Payer with additional functionality
- **Properties**:
  - `id`: string - Payer ID
  - `name`: string - Payer name
  - `parentPayer`: ParentPayer (computed) - Identifies parent healthcare provider
  - `raw`: ContractDomain.Payer - Access to raw payer data

- **Computed Property Logic**:
  - `parentPayer` performs case-insensitive string matching on the payer name
  - Checks for keywords like "aetna", "united healthcare", "cigna", "blue cross", etc.
  - Returns `ParentPayer.UNKNOWN` if no match is found
  - Order matters: More specific checks (e.g., "Anthem") come before broader checks (e.g., "Blue Cross Blue Shield")

- **Static Methods**:
  - `getDistinctParentPayers(payers)`: Returns sorted array of unique parent payers
  - `groupByParentPayer(payers)`: Returns Map grouped by parent payer

### 3. Modified: `src/stores/ContractPayersStore.ts`
- **Changes**:
  - `payers` getter now returns `PayerEntity[]` instead of `ContractDomain.Payer[]`
  - Maps raw payer data to PayerEntity instances: `data.map(payer => new PayerEntity(payer))`
  - Added new computed property: `distinctParentPayers` that returns a list of unique parent payers

### 4. Created: `src/entities/__tests__/PayerEntity.test.ts`
- **Purpose**: Comprehensive test suite for PayerEntity
- **Coverage**:
  - Parent payer identification for all major healthcare providers
  - Case-insensitive matching
  - Abbreviation support (UHC, BCBS)
  - Static helper methods
  - Edge cases (unknown payers)
- **Results**: All 19 tests passing ✓

## Usage Examples

### Basic Usage
```typescript
import { PayerEntity } from '@/src/entities/PayerEntity'

const payer = new PayerEntity({ id: '123', name: 'Aetna Better Health' })
console.log(payer.id) // '123'
console.log(payer.name) // 'Aetna Better Health'
console.log(payer.parentPayer) // ParentPayer.AETNA
```

### In Components (ContractPayersStore)
```typescript
import { useStores } from '@/src/hooks/useStores'

const { contractPayersStore } = useStores()

// Get all payers as PayerEntity instances
const payers = contractPayersStore.payers

// Get distinct parent payers
const parentPayers = contractPayersStore.distinctParentPayers

// Use in rendering
payers.map(payer => (
  <div key={payer.id}>
    {payer.name} ({payer.parentPayer})
  </div>
))
```

### Grouping Payers
```typescript
import { PayerEntity } from '@/src/entities/PayerEntity'

const payers = contractPayersStore.payers
const grouped = PayerEntity.groupByParentPayer(payers)

// grouped is a Map<ParentPayer, PayerEntity[]>
const aetnaPayers = grouped.get(ParentPayer.AETNA) || []
```

## Backward Compatibility

The PayerEntity maintains backward compatibility with existing code:
- Properties `id` and `name` are exposed as getters, matching the original interface
- Components like `ContractDetailsStep.tsx` work without modification
- Raw payer data accessible via `payer.raw` if needed

## Parent Payer Matching Logic

The `parentPayer` computed property uses case-insensitive string matching:

1. **Anthem** - Checked first (before BCBS) to handle "Anthem Blue Cross Blue Shield"
2. **Aetna** - Matches "aetna"
3. **United Healthcare** - Matches "united" + "health/healthcare" OR "uhc"
4. **Cigna** - Matches "cigna"
5. **Blue Cross Blue Shield** - Matches "blue" + "cross"/"shield" OR "bcbs"
6. **Humana** - Matches "humana"
7. **Medicare** - Matches "medicare"
8. **Medicaid** - Matches "medicaid"
9. **Kaiser** - Matches "kaiser"
10. **Tricare** - Matches "tricare"
11. **Unknown** - Default fallback

## Testing

Run tests with:
```bash
npx vitest run src/entities/__tests__/PayerEntity.test.ts
```

All 19 tests pass successfully, covering:
- All parent payer identifications
- Case-insensitive matching
- Abbreviation support
- Static helper methods
- Edge cases

## Benefits

1. **Type Safety**: Wraps raw payer data in a typed entity
2. **Extensibility**: Easy to add more computed properties or methods
3. **Grouping**: Built-in methods for grouping and filtering by parent payer
4. **Maintainability**: Centralized logic for payer classification
5. **Testability**: Comprehensive test coverage ensures reliability
6. **Backward Compatible**: Existing code continues to work without changes
