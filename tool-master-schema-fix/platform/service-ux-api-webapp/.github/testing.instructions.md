---
applyTo: "**/*.test.ts"
---

# Testing Instructions and Patterns

This file documents the standardized testing patterns used throughout this codebase.
Follow these patterns when writing new tests or updating existing ones.

## Core Testing Pattern: Test Environment + Spy System

**MANDATORY PATTERN**: Use `createTestEnvironment()` for ALL testing. NO manual mocking or type bypassing allowed.

## The `spyFor` Pattern - MANDATORY for All Spy Creation

The `spyFor` method is the **ONLY** way to create spies for testing.

### ✅ CORRECT Usage Examples

```typescript
// Mock resolved promises
testEnvironment.spies.userService.spyFor('find').mockResolvedValue(mockUser)

// Mock rejected promises
testEnvironment.spies.dataService.spyFor('getDocument').mockRejectedValue(new Error('Not found'))

// Mock synchronous returns
testEnvironment.spies.accessControlService.spyFor('isEmailDomainAllowed').mockReturnValue(true)

// Verify method calls
expect(testEnvironment.spies.userService.spyFor('find')).toHaveBeenCalledWith('user@example.com')

// Verify method was NOT called
expect(testEnvironment.spies.userService.spyFor('create_update')).not.toHaveBeenCalled()
```

### ❌ FORBIDDEN - Direct Spy Access

```typescript
// ❌ FORBIDDEN - Don't access spies directly
testEnvironment.spies.userService.find.mockResolvedValue(data)
expect(testEnvironment.userService.find).toHaveBeenCalled()

// ✅ CORRECT - Always use spyFor
testEnvironment.spies.userService.spyFor('find').mockResolvedValue(data)
expect(testEnvironment.spies.userService.spyFor('find')).toHaveBeenCalled()
```

## Fixture Generation - MANDATORY for Test Data

### Always Use createFixture/createFixtures for Type-Safe Data

**MANDATORY PATTERN**: Use `createFixture` and `createFixtures` for ALL test data generation.

```typescript
import { createFixture, createFixtures } from '@/library-common-resources/testing/utils'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'

// Single object
const organization = createFixture(OrganizationDomain.validators.OrganizationSchema)

// Array of objects
const organizations = createFixtures(OrganizationDomain.validators.OrganizationSchema.array())

// Using in tests
testEnvironment.spies.organizationService
  .spyFor('getOrganization')
  .mockResolvedValue(organization)
```

### ✅ CORRECT Fixture Usage

```typescript
// Generate typed data automatically
const user = createFixture(UserDomain.validators.UserSchema)
const users = createFixtures(UserDomain.validators.UserSchema.array())

// Use satisfies for custom data when needed
const customData = {
  name: 'Custom Name',
  enabled: true
} satisfies UserDomain.UserCreateRequest

// Use the actual function signature types
const mockResponse = createFixture(OrganizationDomain.validators.OrganizationListSchema)
testEnvironment.spies.organizationService
  .spyFor('getOrganizationList')
  .mockResolvedValue(mockResponse)
```

### ❌ FORBIDDEN - Manual Object Creation and Type Bypassing

```typescript
// ❌ FORBIDDEN - Manual object creation
const mockUser = {
  id: 'user_123',
  name: 'Test User'
  // Missing required fields, wrong types, etc.
}

// ❌ FORBIDDEN - Type bypassing
const mockData = { partial: 'data' } as OrganizationDomain.Organization
const result = partialObject as CompleteType

// ❌ FORBIDDEN - Partial casting
const mock = { id: 'org_1' } as Partial<Organization> as Organization

// ✅ CORRECT - Use fixtures and satisfies
const user = createFixture(UserDomain.validators.UserSchema)
const customRequest = { name: 'Test' } satisfies UserDomain.UserCreateRequest
```

## Type Safety - Zero Tolerance for Type Bypassing

### MANDATORY Type Safety Rules

1. **NEVER use `as any` or `as Type`** - Zero tolerance
2. **ONLY use `satisfies`** for type checking
3. **Use `createFixture/createFixtures`** instead of manual object creation
4. **Use actual function signature types** from the code being tested

```typescript
// ✅ CORRECT - Use satisfies for type checking
const requestBody = {
  name: 'Organization Name',
  description: 'Description'
} satisfies OrganizationDomain.OrganizationCreateRequest

// ✅ CORRECT - Generate complete fixtures
const organization = createFixture(OrganizationDomain.validators.OrganizationSchema)

// ✅ CORRECT - Use return types from actual functions
type ServiceResponse = Awaited<ReturnType<typeof organizationService.getOrganization>>
const mockResponse = createFixture(/* appropriate schema */)
```

## Error Handling - Use Domain Exceptions

### MANDATORY Error Creation Pattern

**Always use domain exception classes** for creating errors in tests.

```typescript
import {
  ValidationError,
  NotFoundError,
  ForbiddenError,
  InternalServerError,
  NotImplementedError,
  ServiceUnavailableError
} from '@/library-common-resources/errors/exceptions'

// ✅ CORRECT - Use domain exception classes
const validationError = new ValidationError('Invalid step configuration')
const notFoundError = new NotFoundError('Session not found')
const forbiddenError = new ForbiddenError('Access denied')
const serverError = new InternalServerError('Email service unavailable')
const notImplementedError = new NotImplementedError('Feature not implemented')
const serviceError = new ServiceUnavailableError('Service down', { status: 'error' })
```

### Error Testing Patterns

```typescript
// Mock service rejection with domain exception
testEnvironment.spies.onboardingController
  .spyFor('saveOnboardingSteps')
  .mockRejectedValue(new ValidationError('Invalid step configuration'))

// Test error response status and message
expect(res.status).toBe(400)
expect(res.body.error).toContain('Invalid step configuration')
expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
```

### ❌ FORBIDDEN - Manual Error Objects

```typescript
// ❌ FORBIDDEN - Don't create error objects manually
const error = Object.assign(new Error('Invalid data'), { status: 400 })
const error = { message: 'Not found', status: 404 }

// ✅ CORRECT - Use domain exceptions
const error = new ValidationError('Invalid data')
const error = new NotFoundError('Resource not found')
```

## Routes Testing (Express Endpoints)

### Mandatory Pattern for Routes with Default Auth

**Routes are authenticated by default** when using `createTestApp()`. No need for custom auth middleware.

```typescript
import request from 'supertest'
import { createFixture } from '@/library-common-resources/testing/utils'
import { createTestApp } from '@/src/App/createTestApp'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('Route Group', () => {
  const testEnvironment = createTestEnvironment()

  // ✅ CORRECT - Default auth is applied automatically
  const buildApp = () => createTestApp(testEnvironment).expressApp

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
  })

  describe('HTTP_METHOD /route/path', () => {
    it('should handle success scenario', async () => {
      const mockResponse = createFixture(ResponseDomain.validators.ResponseSchema)

      testEnvironment.spies.serviceA
        .spyFor('methodName')
        .mockResolvedValue(mockResponse)

      // No custom auth middleware needed - routes are authenticated by default
      const app = buildApp()
      const response = await request(app)
        .get('/route/path')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')

      expect(response.status).toBe(200)
      expect(response.body).toEqual(mockResponse)
    })
  })
})
```

### Express App Creation Patterns

**Standard Pattern (Routes Authenticated by Default):**
```typescript
// ✅ CORRECT - Default pattern with automatic auth
const buildApp = () => createTestApp(testEnvironment).expressApp
```

**Custom Middleware Pattern (Only for Special Cases):**
```typescript
// Only use when you need to test specific auth scenarios or override defaults
const buildApp = () =>
  createTestApp(testEnvironment, {
    expressCreateOptions: {
      preMiddlewares: [
        (req, res, next) => {
          Object.assign(req, {
            isAuthenticated: () => false, // Test unauthenticated scenarios
            login: vi.fn((user, callback) => callback(new Error('Login failed')))
          })
          next()
        }
      ]
    }
  }).expressApp
```

### Service Mock Patterns for Routes

**Success Response with Fixtures:**
```typescript
const successResponse = createFixture(MagicLinkDomain.validators.MagicLinkResponseSchema)
testEnvironment.spies.magicLinkService
  .spyFor('sendMagicLink')
  .mockResolvedValue(successResponse)
```

**Error Response with Domain Exceptions:**
```typescript
// Use domain exceptions for error scenarios
testEnvironment.spies.magicLinkService
  .spyFor('sendMagicLink')
  .mockRejectedValue(new ValidationError('Invalid email format'))

testEnvironment.spies.organizationService
  .spyFor('getOrganization')
  .mockRejectedValue(new NotFoundError('Organization not found'))

testEnvironment.spies.authService
  .spyFor('authenticate')
  .mockRejectedValue(new ForbiddenError('Access denied'))
```

**Success Response with satisfies:**
```typescript
const errorResponse = {
  success: false,
  message: 'Forbidden domain'
} satisfies MagicLinkDomain.MagicLinkResponse

testEnvironment.spies.magicLinkService
  .spyFor('sendMagicLink')
  .mockResolvedValue(errorResponse)
```

## Controllers/Services/Managers Testing

### Standard Pattern for Non-Route Components

```typescript
import { createFixture, createFixtures } from '@/library-common-resources/testing/utils'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('ServiceName', () => {
  const testEnvironment = createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  it('should perform operation', async () => {
    // Generate fixtures for dependencies
    const mockData = createFixture(DataDomain.validators.DataSchema)

    // Mock dependencies
    testEnvironment.spies.dependencyService
      .spyFor('methodName')
      .mockResolvedValue(mockData)

    // Execute
    const result = await testEnvironment.serviceUnderTest.methodName()

    // Assert with generated expected result
    const expectedResult = createFixture(ResultDomain.validators.ResultSchema)
    expect(result).toEqual(expectedResult)
    expect(testEnvironment.spies.dependencyService.spyFor('methodName'))
      .toHaveBeenCalledWith(expectedArgs)
  })
})
```

### Controller Unit Tests - REQUIRED Pattern

Use the controller instance provided by the test environment.

```typescript
describe('SomeController', () => {
  const testEnvironment = createTestEnvironment()
  const controller = testEnvironment.someController

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })
})
```

✅ Allowed:
- `const controller = testEnvironment.<controllerName>`
- `testEnvironment.spies.<dependency>.spyFor('method')`
- `testEnvironment.spies.<controllerName>.spyFor('method')` when intentionally stubbing controller internals

❌ Forbidden:
- `new <X>Controller(testEnvironment)` in tests
- `vi.spyOn(controller, 'method')` on environment-provided controllers

When stubbing controller methods, prefer one-shot stubs to avoid leakage:

```typescript
testEnvironment.spies.organizationsController
  .spyFor('getAllOrganizations')
  .mockResolvedValueOnce(mockOrgs)
```

### Mock Lifecycle Rules

Default test reset pattern:

```typescript
beforeEach(() => {
  testEnvironment.mockClear()
  vi.clearAllMocks()
})
```

- Prefer `clear` over `reset`.
- Do **not** use `vi.resetAllMocks()` unless explicitly required for a specific test behavior.
  `resetAllMocks` can remove required mock implementations and break route/controller initialization.

### Type Assertions in Tests

Type assertions are restricted, not universally banned.

✅ Allowed (narrow, safe assertion for mocked functions):

```typescript
import type { MockedFunction } from 'vitest'

const validateFoo = someModule.validateFoo as MockedFunction<
  typeof someModule.validateFoo
>
```

❌ Forbidden:
- `as any`
- Double-casts to bypass type safety (e.g. `as Partial<T> as T`)
- Broad assertions that hide schema/type mismatches

Prefer `satisfies` and fixtures whenever possible.

### `vi.mock` Scope Rules

`vi.mock` is allowed **only** for module-level helpers that are not environment-managed dependencies (e.g. route helper validation functions).

❌ Forbidden with `vi.mock`:
- Mocking controllers/services/managers that are already provided through `createTestEnvironment()` and `spyFor`

✅ Preferred for environment-managed dependencies:
- `testEnvironment.spies.<serviceOrController>.spyFor('method')`

### Optional CI Guardrails

Recommended grep checks for test files:

```bash
rg -n --glob 'src/**/__tests__/**/*.test.ts' --glob '!**/*.skip.test.ts' 'new [A-Za-z0-9_]+Controller\(testEnvironment\)'
rg -n --glob 'src/**/__tests__/**/*.test.ts' --glob '!**/*.skip.test.ts' 'jest\.spyOn\(controller'
rg -n --glob 'src/**/__tests__/**/*.test.ts' 'it\.only|describe\.only|test\.only'
```

Fail CI when these return matches, unless there is an explicitly documented exception.

## HTTP Client Pattern: FetchClient

**Success Response:**
```typescript
const mockData = createFixture(ApiDomain.validators.ApiResponseSchema)
testEnvironment.spies.fetchClient
  .spyFor('get')
  .mockResolvedValue({
    data: mockData,
    status: 200,
    statusText: 'OK',
    headers: {},
    config: {}
  })
```

**Error Response:**
```typescript
testEnvironment.spies.fetchClient
  .spyFor('get')
  .mockRejectedValue(new Error('Request failed with status code 500'))
```

## Forbidden Patterns - Zero Tolerance

❌ **NEVER USE**: Any form of manual mocking
```typescript
import type { Mocked } from 'vitest'

vi.mock('../../services/AnyService')
const mockService = AnyService as Mocked<typeof AnyService>
vi.spyOn(service, 'method')
```

Note: `vi.mock(...)` for module-level helper functions is allowed when those helpers are not provided by `createTestEnvironment()`.

❌ **NEVER USE**: Type bypassing
```typescript
(service as any).handlers
testEnvironment.kpiService['privateProperty']
const result = partialData as CompleteType
const mock = {} as SomeInterface
```

❌ **NEVER USE**: Manual object creation instead of fixtures
```typescript
const mockUser = { id: '123', name: 'Test' } // Use createFixture instead
const mockArray = [{ id: '1' }, { id: '2' }] // Use createFixtures instead
```

❌ **NEVER USE**: Manual error objects
```typescript
const error = Object.assign(new Error('Message'), { status: 400 }) // Use ValidationError instead
const error = { message: 'Error', status: 500 } // Use InternalServerError instead
```

❌ **NEVER IMPORT**: Services directly for testing
```typescript
import { KpiService } from '../../services/KpiService'
const service = new KpiService(container)
```

## Enforcement Rules

1. **Routes**: MUST use `createTestApp()` + `supertest`
2. **Default Auth**: Routes are authenticated by default, no custom middleware needed
3. **Services**: MUST use `createTestEnvironment()` directly
4. **Controllers in unit tests**: MUST use `testEnvironment.<controllerName>` (no manual `new <X>Controller(testEnvironment)`)
4. **ALL spies**: MUST use `spyFor` pattern
5. **ALL test data**: MUST use `createFixture/createFixtures`
6. **ALL errors**: MUST use domain exception classes
7. **Type safety**: Prefer `satisfies`; `as any` and unsafe double-casts are forbidden
8. **NO manual mocks**: Zero tolerance for mocking environment-managed dependencies via `vi.mock()`
9. **NO type bypassing**: Zero tolerance for type assertions
10. **Use actual types**: From function signatures being tested
11. **Controller self-stubs**: Use `spyFor(...).mockResolvedValueOnce(...)` / `mockRejectedValueOnce(...)`
12. **No focused commits**: no `it.only`, `describe.only`, or `test.only`

Remember: If you need test data, use `createFixture()`. If you need errors, use domain exceptions like `new ValidationError()`. If you need to type-check, use `satisfies`. If you need to mock, use `testEnvironment.spies.serviceName.spyFor('methodName')`. Routes are authenticated by default with `createTestApp()`. No exceptions!
