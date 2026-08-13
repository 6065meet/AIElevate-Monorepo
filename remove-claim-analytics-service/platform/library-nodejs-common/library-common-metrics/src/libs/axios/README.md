# HTTP Clients

This directory contains enhanced HTTP client implementations with built-in validation and metrics collection.

## Axios with Validation

The `axios.ts` module provides an enhanced Axios client that automatically validates request and response data using Zod schemas, with optional Prometheus metrics collection.

### Quick Start

```ts
import { createAxiosWithValidation } from './axios'
import { Counter } from 'prom-client'
import { z } from 'zod'
import axios from 'axios'

// Create validation-enabled axios instance
const axiosWithValidation = createAxiosWithValidation(axios)

// Optional: Add metrics counters for validation errors
axiosWithValidation.reqErrorCounter = requestErrorCounter
axiosWithValidation.resErrorCounter = responseErrorCounter
```

## API Reference

### `createAxiosWithValidation(axios: AxiosStatic): AxiosStaticValidator`

Creates an enhanced Axios instance with validation capabilities.

**Parameters:**
- `axios` - Standard Axios instance to enhance

**Returns:**
- `AxiosStaticValidator` - Enhanced instance with validation methods

### Validation Methods

The enhanced instance provides two types of validation methods:

#### Safe Parsing Methods
These methods validate data but **don't throw** on validation errors. Instead, they increment error metrics if counters are configured.

- `getAndSafeParse(responseSchema, url, config?)`
- `postAndSafeParse(requestSchema, responseSchema, url, data?, config?)`
- `putAndSafeParse(requestSchema, responseSchema, url, data?, config?)`
- `deleteAndSafeParse(responseSchema, url, config?)`
- `patchAndSafeParse(requestSchema, responseSchema, url, data?, config?)`

#### Strict Parsing Methods
These methods validate data and **throw ZodError** on validation failures.

- `getAndParse(responseSchema, url, config)`
- `postAndParse(requestSchema, responseSchema, url, data?, config?)`
- `putAndParse(requestSchema, responseSchema, url, data?, config?)`
- `deleteAndParse(responseSchema, url, config?)`
- `patchAndParse(requestSchema, responseSchema, url, data?, config?)`

### Error Counters

Optional Prometheus Counter instances for tracking validation errors:

```ts
axiosWithValidation.reqErrorCounter = requestCounter   // Request validation errors
axiosWithValidation.resErrorCounter = responseCounter  // Response validation errors
```

When validation fails, counters are incremented with labels:
- `schema` - Name of the Zod schema
- `field` - Path to the invalid field (e.g., 'user.email')
- `error_code` - Zod error code (e.g., 'invalid_type')

## Examples

### Basic Usage

```ts
import { createAxiosWithValidation } from './axios'
import { z } from 'zod'
import axios from 'axios'

const client = createAxiosWithValidation(axios)

const UserSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string().email()
})

// Safe parsing - doesn't throw on validation errors
const response = await client.getAndSafeParse(
  UserSchema,
  '/api/users/123'
)

// Strict parsing - throws ZodError on validation errors
try {
  const response = await client.getAndParse(
    UserSchema,
    '/api/users/123',
    { headers: { 'Authorization': 'Bearer token' } }
  )
  console.log('User:', response.data)
} catch (error) {
  if (error instanceof z.ZodError) {
    console.error('Validation failed:', error.issues)
  }
}
```

### With Metrics Collection

```ts
import { createAxiosWithValidation } from './axios'
import { Counter } from 'prom-client'
import axios from 'axios'

const client = createAxiosWithValidation(axios.create({
  baseURL: 'https://api.example.com'
}))

// Setup error metrics
client.reqErrorCounter = new Counter({
  name: 'http_request_validation_errors_total',
  help: 'Total number of HTTP request validation errors',
  labelNames: ['schema', 'field', 'error_code']
})

client.resErrorCounter = new Counter({
  name: 'http_response_validation_errors_total',
  help: 'Total number of HTTP response validation errors', 
  labelNames: ['schema', 'field', 'error_code']
})

// Now validation errors are automatically tracked
const response = await client.postAndSafeParse(
  CreateUserSchema,
  UserSchema,
  '/users',
  userData
)
```

### Complete Service Class

```ts
import { createAxiosWithValidation } from './axios'
import { Counter } from 'prom-client'
import axios from 'axios'
import { z } from 'zod'

const UserSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string().email(),
  createdAt: z.string().datetime()
})

const CreateUserSchema = UserSchema.omit({ id: true, createdAt: true })
const UpdateUserSchema = CreateUserSchema.partial()

class UserService {
  private client = createAxiosWithValidation(axios.create({
    baseURL: process.env.API_BASE_URL,
    timeout: 10000,
    headers: {
      'Content-Type': 'application/json'
    }
  }))

  constructor() {
    // Setup validation error metrics
    this.client.reqErrorCounter = new Counter({
      name: 'user_service_request_errors_total',
      help: 'User service request validation errors',
      labelNames: ['schema', 'field', 'error_code']
    })
    
    this.client.resErrorCounter = new Counter({
      name: 'user_service_response_errors_total',
      help: 'User service response validation errors',
      labelNames: ['schema', 'field', 'error_code']
    })
  }

  async getUser(id: number) {
    return this.client.getAndParse(
      UserSchema,
      `/users/${id}`,
      { headers: this.getAuthHeaders() }
    )
  }

  async createUser(userData: z.infer<typeof CreateUserSchema>) {
    return this.client.postAndParse(
      CreateUserSchema,  // validate request
      UserSchema,        // validate response
      '/users',
      userData
    )
  }

  async updateUser(id: number, updates: z.infer<typeof UpdateUserSchema>) {
    return this.client.putAndParse(
      UpdateUserSchema,  // partial updates allowed
      UserSchema,
      `/users/${id}`,
      updates
    )
  }

  async deleteUser(id: number) {
    return this.client.deleteAndParse(
      z.object({ success: z.boolean() }),
      `/users/${id}`
    )
  }

  // Safe methods for non-critical operations
  async getUsersSafely() {
    const response = await this.client.getAndSafeParse(
      z.array(UserSchema),
      '/users'
    )
    
    // Continue even if response validation fails
    return response
  }

  private getAuthHeaders() {
    return {
      'Authorization': `Bearer ${process.env.API_TOKEN}`
    }
  }
}

// Usage
const userService = new UserService()

try {
  const user = await userService.getUser(123)
  console.log('User loaded:', user.data.name)
  
  const newUser = await userService.createUser({
    name: 'John Doe',
    email: 'john@example.com'
  })
  console.log('User created:', newUser.data.id)
} catch (error) {
  if (error instanceof z.ZodError) {
    console.error('Validation error:', error.issues)
  } else {
    console.error('HTTP error:', error)
  }
}
```

### Error Handling Patterns

```ts
import { createAxiosWithValidation } from './axios'
import { AxiosError } from 'axios'
import { z } from 'zod'

const client = createAxiosWithValidation(axios)

async function handleApiCall() {
  try {
    const response = await client.getAndParse(
      UserSchema,
      '/api/users/123'
    )
    return { success: true, data: response.data }
  } catch (error) {
    if (error instanceof z.ZodError) {
      // Validation error - response didn't match schema
      console.error('Response validation failed:', error.issues)
      return { 
        success: false, 
        error: 'invalid_response',
        details: error.issues 
      }
    } else if (error instanceof AxiosError) {
      // HTTP error (4xx, 5xx, network issues)
      console.error('HTTP error:', error.response?.status, error.message)
      return { 
        success: false, 
        error: 'http_error',
        status: error.response?.status,
        message: error.message
      }
    } else {
      // Unexpected error
      console.error('Unexpected error:', error)
      return { 
        success: false, 
        error: 'unknown_error' 
      }
    }
  }
}
```

### Schema Composition

```ts
import { z } from 'zod'

// Base schemas
const BaseEntitySchema = z.object({
  id: z.number(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
})

const UserProfileSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  bio: z.string().optional(),
  avatar: z.string().url().optional()
})

// Composed schemas
const UserSchema = BaseEntitySchema.merge(UserProfileSchema)
const CreateUserSchema = UserProfileSchema
const UpdateUserSchema = UserProfileSchema.partial()

// API response schemas
const UserListResponse = z.object({
  users: z.array(UserSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number()
})

const ErrorResponse = z.object({
  error: z.string(),
  message: z.string(),
  details: z.array(z.string()).optional()
})

// Usage with different endpoints
async function getUsers(page = 1, limit = 10) {
  return client.getAndParse(
    UserListResponse,
    `/users?page=${page}&limit=${limit}`
  )
}

async function handleUserCreation(userData: z.infer<typeof CreateUserSchema>) {
  try {
    return await client.postAndParse(
      CreateUserSchema,
      UserSchema,
      '/users',
      userData
    )
  } catch (error) {
    if (error instanceof AxiosError && error.response?.status === 400) {
      // Try to parse error response
      const errorResult = ErrorResponse.safeParse(error.response.data)
      if (errorResult.success) {
        throw new Error(`API Error: ${errorResult.data.message}`)
      }
    }
    throw error
  }
}
```

## Testing

The axios validation client is thoroughly tested. See `axios.test.ts` for comprehensive test examples including:

- Mock setup and testing patterns
- Validation success/failure scenarios
- Error counter verification
- Schema composition testing
- Error handling patterns

Example test structure:

```ts
import { createAxiosWithValidation } from './axios'
import { Counter } from 'prom-client'
import { vi } from 'vitest'

const mockAxios = Object.assign(axios, {
  get: vi.fn(),
  post: vi.fn(),
  // ... other methods
}) satisfies AxiosStatic

const client = createAxiosWithValidation(mockAxios)

// Test validation success/failure
// Test error counter increments
// Test schema validation
```

## Best Practices

1. **Use strict parsing for critical operations** where invalid data should stop execution
2. **Use safe parsing for non-critical operations** where you want to continue despite validation errors
3. **Always configure error counters** for production monitoring
4. **Define schemas close to their usage** for better maintainability
5. **Use schema composition** to build complex validation rules from simpler ones
6. **Handle both validation and HTTP errors** appropriately in your error handling
7. **Test both success and failure scenarios** for your validation logic

## Performance Considerations

- Schema validation adds minimal overhead (~microseconds for typical objects)
- Consider caching compiled schemas for high-frequency operations
- Error counter increments are lightweight operations
- Failed validations don't prevent HTTP requests from completing (in safe mode)

## Dependencies

- `axios` - HTTP client library
- `zod` - Schema validation library  
- `prom-client` - Prometheus metrics (optional)
