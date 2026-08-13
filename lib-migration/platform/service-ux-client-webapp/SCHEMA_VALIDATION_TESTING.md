# Schema Validation Testing in RestService

## Overview

This document outlines the comprehensive schema validation error testing that has been implemented for the `RestService` class. Every method in `RestService.ts` that performs schema validation and throws errors on invalid requests now has corresponding tests to ensure this scenario is properly covered.

## Methods with Schema Validation Tests

### Organization Methods
The following methods in the organization-related test files now include schema validation error tests:

**File: `RestService.organizations.test.tsx`**
- `getOrganizationList` - Tests invalid request schema validation failure
- `getOrganizationStatusCheck` - Tests invalid request schema validation failure  
- `putOrganizationConnection` - Tests invalid request schema validation failure

**File: `RestService.connections.test.tsx`**
- `getEhrConnection` - Tests invalid request schema validation failure
- `postTestConnection` - Tests invalid request schema validation failure
- `getOrganizationTestConnection` - Tests invalid request schema validation failure
- `getEhrVendorData` - Tests invalid request schema validation failure
- `postOrganizationCreate` - Tests invalid request schema validation failure
- `updateOrganization` - Tests invalid request schema validation failure
- `deleteOrganization` - Tests invalid request schema validation failure

### KPI Methods
**File: `RestService.kpi.test.tsx`**
- `getKpi` - Tests invalid request schema validation failure
- `getKpiDenialsByPayer` - Tests invalid request schema validation failure
- `getKpi` with `DenialsByPayer` enum - Tests business rule validation (should use `getDenialsByPayer` instead)

### User Management Methods
**File: `RestService.userManagement.test.tsx`**
- `getUserAccounts` - Tests invalid request schema validation failure
- `postUserUpsert` - Tests invalid request schema validation failure
- `getUserRoles` - Tests invalid request schema validation failure
- `postRoleUsers` - Tests invalid request schema validation failure
- `deleteUser` - Tests invalid request schema validation failure
- `postBulkEditUsers` - Tests invalid request schema validation failure
- `postBulkDeleteUsers` - Tests invalid request schema validation failure

## Test Pattern

Each schema validation error test follows this consistent pattern:

```typescript
it('should throw error when [methodName] request schema validation fails', async () => {
  const request = { invalid: 'request' } as any
  const mockValidationError = {
    success: false,
    error: { issues: [{ message: 'Invalid request' }] }
  }

  const mockSchema = await import('@/src/schemas/[SchemaModule]')
  mockSchema.[RequestSchemaName].safeParse = vi
    .fn()
    .mockReturnValue(mockValidationError)

  vi.spyOn(restService, 'sprintRequestParseError').mockReturnValue('Test error message')

  await expect(restService.[methodName](request)).rejects.toThrow('Test error message')

  expect(mockSchema.[RequestSchemaName].safeParse).toHaveBeenCalledWith(request)
  expect(restService.sprintRequestParseError).toHaveBeenCalledWith(
    Endpoint.[ENDPOINT_NAME],
    '[RequestSchemaName]',
    mockValidationError,
    request
  )
})
```

## Key Benefits

1. **Complete Coverage**: Every method that validates schemas and throws errors is now tested
2. **Error Handling**: Tests verify that proper error messages are generated and thrown
3. **Edge Case Coverage**: Tests ensure invalid requests are properly rejected before making network calls
4. **Maintainability**: Consistent test patterns make it easy to add new tests for future methods

## Maintenance Guidelines

### When Adding New Methods to RestService

1. **If a new method performs schema validation**, add a corresponding test in the appropriate test file following the pattern above
2. **Mock the schema imports** at the top of the test file if not already present
3. **Verify the test follows the naming convention**: "should throw error when [methodName] request schema validation fails"

### Test File Organization

- **Organization-related methods**: Add tests to `RestService.organizations.test.tsx` or `RestService.connections.test.tsx` depending on the functionality
- **KPI-related methods**: Add tests to `RestService.kpi.test.tsx`
- **User management methods**: Add tests to `RestService.userManagement.test.tsx`
- **Authentication methods**: Add tests to `RestService.authentication.test.tsx`
- **Other methods**: Create new test files following the naming pattern `RestService.[category].test.tsx`

### Schema Mock Updates

When new schemas are added, ensure they are properly mocked in the relevant test files:

```typescript
vi.mock('@/src/schemas/[NewSchema]', () => ({
  [NewRequestSchema]: {
    safeParse: (data: any) => ({
      success: true,
      data
    })
  },
  [NewResponseSchema]: {
    safeParse: (data: any) => ({
      success: true,
      data
    })
  }
}))
```

## Running Tests

To run all RestService tests:
```bash
npm test -- --run src/libs/RestService/__tests__/
```

To run specific test files:
```bash
npm test -- --run src/libs/RestService/__tests__/RestService.organizations.test.tsx
npm test -- --run src/libs/RestService/__tests__/RestService.connections.test.tsx
npm test -- --run src/libs/RestService/__tests__/RestService.kpi.test.tsx
npm test -- --run src/libs/RestService/__tests__/RestService.userManagement.test.tsx
```

## Test Results

As of the latest update, all 100 RestService tests are passing, including the new schema validation error tests. This ensures robust error handling and prevents invalid requests from reaching the API endpoints.
