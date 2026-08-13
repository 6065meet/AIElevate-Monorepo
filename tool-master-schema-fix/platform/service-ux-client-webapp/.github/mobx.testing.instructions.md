---
applyTo: "**/*Store.test.ts"
---
# MobX Store Testing Guidelines

## Core Principles

### **Fresh Store Instances (CRITICAL)**
- **ALWAYS** use `testContext.createStores()` within each test
- **NEVER** reuse store instances across tests
- Prevents state leakage between tests

### **Standard Test Structure**
```typescript
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/test/createTestContext'

describe('MyStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll() // REQUIRED - clean state
  })

  it('should test behavior', () => {
    // 1. Set up mocks (if needed)
    const environment = testContext.createEnvironment()
    const spy = environment.spies.service.spyFor('method')
    spy.mockImplementation(() => 'mocked result')

    // 2. Create fresh stores
    const { targetStore, rootStore } = testContext.createStores()

    // 3. Test and verify
    targetStore.performAction()
    expect(targetStore.result).toBe('expected')
  })
})
```

## Testing Patterns

### **localStorage Testing**
```typescript
// Testing state persistence
it('should save state to localStorage', () => {
  const { rootStore, claimFlowStore } = testContext.createStores()

  claimFlowStore.updateSortModel('field', 'desc')

  const setItemSpy = rootStore.environment.spies.localStorage.spyFor('setItem')
  expect(setItemSpy).toHaveBeenCalledWith('key', expect.any(String))

  // Verify actual data
  const [, jsonString] = setItemSpy.mock.calls[0]
  const savedState = JSON.parse(jsonString as string)
  expect(savedState).toEqual({ expected: 'structure' })
})

// Testing state loading
it('should load persisted state', () => {
  const mockState = { field: 'value' }

  // Mock BEFORE creating stores
  const environment = testContext.createEnvironment()
  const getItemSpy = environment.spies.localStorage.spyFor('getItem')
  getItemSpy.mockImplementation(() => JSON.stringify(mockState))

  const { myStore } = testContext.createStores()
  expect(myStore.field).toBe('value')
})

// Testing non-persistent operations
it('should NOT save to localStorage for transient state', () => {
  const { rootStore, store } = testContext.createStores()

  store.updateCurrentPage(5) // Non-persistent action

  const setItemSpy = rootStore.environment.spies.localStorage.spyFor('setItem')
  expect(setItemSpy).not.toHaveBeenCalled()
})
```

### **API Service Testing**
```typescript
it('should handle API calls', async () => {
  const environment = testContext.createEnvironment()

  // Mock API BEFORE creating stores
  const apiSpy = environment.spies.restService.spyFor('getData')
  apiSpy.mockResolvedValue({ users: [{ id: 1, name: 'John' }] })

  const { userStore } = testContext.createStores()
  await userStore.loadUsers()

  expect(apiSpy).toHaveBeenCalledWith('/api/users', expect.any(Object))
  expect(userStore.users[0].name).toBe('John')
})

it('should handle API errors', async () => {
  const environment = testContext.createEnvironment()
  const apiSpy = environment.spies.restService.spyFor('getData')
  apiSpy.mockRejectedValue(new Error('Network error'))

  const { userStore } = testContext.createStores()
  await expect(userStore.loadUsers()).resolves.not.toThrow()
  expect(userStore.hasError).toBe(true)
})
```

## React Query Testing

### **Standard Setup**
```typescript
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'

describe('useMyMutation', () => {
  const testContext = createTestContext()
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()
    environment = testContext.createEnvironment()

    // Common fetch client mocks for ALL tests
    environment.spies.fetchClientMock.onGet('/api/organizations').reply(200, [])
    environment.spies.fetchClientMock.onGet('/api/user/profile').reply(200, { id: 1, name: 'Test User' })
    environment.spies.fetchClientMock.onAny().reply(404, { error: 'Not mocked' })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('should handle successful mutation', async () => {
    // Test-specific mock
    const apiSpy = environment.spies.restService.spyFor('postData')
    apiSpy.mockResolvedValue({ success: true })

    const { result } = renderHook(() => useMyMutation(), { wrapper })

    const mutationResult = await result.current.mutateAsync(mockRequest)
    expect(apiSpy).toHaveBeenCalledWith(mockRequest)
    expect(mutationResult).toEqual({ success: true })
  })
})
```

### **Key Rules**
- **Environment in beforeEach**: Create once for all tests
- **Common mocks in beforeEach**: Set up fetch client mocks for endpoints used by store initialization
- **Test-specific mocks in tests**: Individual service mocks per test
- **Use TestWrapper**: Import `wrapper` from `@/src/test/TestWrapper` - provides store context automatically

### **Common Fetch Client Mocks**
```typescript
// Standard mocks for store initialization
environment.spies.fetchClientMock.onGet('/api/organizations').reply(200, [])
environment.spies.fetchClientMock.onGet('/api/user/profile').reply(200, { id: 1, name: 'Test User' })
environment.spies.fetchClientMock.onGet('/api/settings').reply(200, {})
environment.spies.fetchClientMock.onAny().reply(404, { error: 'Not mocked' })
```

## Critical Rules

### **Store Instance Rules**
- **Fresh instances per test**: Use `testContext.createStores()` in each test
- **No shared state**: Tests must be completely independent

### **Mocking Rules**
- **Mock before store creation**: Set up service mocks before calling `testContext.createStores()`
- **Use environment.spies pattern**: Access spies through `environment.spies.serviceName.spyFor('method')`

### **Verification Rules**
- **Test actual data**: Parse JSON strings from localStorage calls to verify saved data
- **Test negative cases**: Verify when services should NOT be called
- **Test error scenarios**: Mock failures and verify graceful handling

## Common Anti-Patterns

❌ **Creating stores once for all tests**
```typescript
describe('MyStore', () => {
  const { myStore } = testContext.createStores() // WRONG - shared instance
  it('test 1', () => { /* state leaked */ })
})
```

❌ **Mocking after store creation**
```typescript
const { myStore } = testContext.createStores()
const spy = environment.spies.localStorage.spyFor('getItem')
spy.mockImplementation(() => 'data') // WRONG - too late
```

❌ **Not testing actual data**
```typescript
expect(setItemSpy).toHaveBeenCalled() // WRONG - only tests that method was called

// CORRECT - test actual data
const [key, jsonString] = setItemSpy.mock.calls[0]
const data = JSON.parse(jsonString)
expect(data).toEqual({ expected: 'structure' })
```

✅ **Correct pattern**
```typescript
describe('MyStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('should test behavior', () => {
    // Mock first
    const environment = testContext.createEnvironment()
    const spy = environment.spies.service.spyFor('method')
    spy.mockImplementation(() => 'result')

    // Then create stores
    const { myStore } = testContext.createStores()

    // Test and verify
    myStore.performAction()
    expect(myStore.result).toBe('expected')
  })
})
```
