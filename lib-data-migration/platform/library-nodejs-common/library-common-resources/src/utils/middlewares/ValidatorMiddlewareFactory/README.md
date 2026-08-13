# ValidatorMiddlewareFactory

## Overview

The `ValidatorMiddlewareFactory` is a comprehensive TypeScript middleware factory for Express.js that transforms your route handlers with automatic validation, type safety, and extensive tooling through the `ValidatedHandlerContext`. It provides a rich set of developer tools that eliminate boilerplate and ensure robust API development.

## Core Architecture

The middleware factory provides a powerful `ValidatedHandlerContext` that serves as your complete toolkit for building validated Express routes. This context contains:

- **Validated Request Data** - Fully typed and validated request components
- **Response Helpers** - Type-safe response utilities with automatic validation
- **Error Response Helpers** - Pre-built HTTP error responses with consistent formatting
- **Control Flow Tools** - Middleware chaining and error handling utilities
- **User Context** - Extracted user information from request headers

## Quick Setup

```typescript
import { ValidatorMiddlewareFactory } from './ValidatorMiddlewareFactory'
import { z } from 'zod'

// Setup
```typescript
import { ValidatorMiddlewareFactory } from './ValidatorMiddlewareFactory'
import { z } from 'zod'

const factory = new ValidatorMiddlewareFactory({
  context: {
    logger: console,
    openAPIRegistry: new OpenAPIRegistry(), // optional
    isProduction: false
  }
})

const withValidators = factory.create()
```

## ValidatedHandlerContext Tooling Guide

### 1. Validated Request Data

Access fully typed and validated request components:

```typescript
const userRoute = withValidators({
  method: 'put',
  path: '/users/:id',
  headers: {
    schema: z.object({
      authorization: z.string(),
      'content-type': z.literal('application/json')
    }),
    description: 'Required headers'
  },
  query: {
    schema: z.object({
      include: z.array(z.enum(['profile', 'settings'])).optional(),
      expand: z.boolean().optional()
    }),
    description: 'Query options'
  },
  params: {
    schema: z.object({
      id: z.string().uuid()
    }),
    description: 'User ID'
  },
  body: {
    schema: z.object({
      name: z.string().min(1),
      email: z.email(),
      age: z.number().min(18)
    }),
    description: 'User update data'
  },
  response: {
    schema: z.object({
      user: z.object({
        id: z.string(),
        name: z.string(),
        email: z.string()
      })
    }),
    description: 'Updated user'
  },
  loggerMessages: {
    onSuccess: 'User updated successfully',
    onError: 'User update failed'
  }
})(({ headers, query, params, body, req, next }) => {
  // All data is fully typed and validated
  const token = headers.authorization        // string
  const contentType = headers['content-type'] // 'application/json'
  const includes = query.include             // ('profile' | 'settings')[] | undefined
  const expand = query.expand                // boolean | undefined
  const userId = params.id                   // string (UUID validated)
  const userData = body                      // { name: string, email: string, age: number }

  // Access original Express request and next function
  const originalReq = req    // Express Request object
  const nextFn = next        // Express NextFunction

  // Your business logic here...
})
```

### 2. Response Helpers

#### Type-Safe Response with Validation

```typescript
const getUsers = withValidators({
  method: 'get',
  path: '/users',
  response: {
    schema: z.object({
      users: z.array(z.object({
        id: z.string(),
        name: z.string(),
        email: z.string()
      })),
      total: z.number(),
      page: z.number()
    }),
    description: 'User list response'
  },
  loggerMessages: {
    onSuccess: 'Users retrieved',
    onError: 'Failed to retrieve users'
  }
})(async ({ send }) => {
  const users = await getUserList()

  // Automatically validates response against schema
  return send({
    users,
    total: users.length,
    page: 1
  }) // TypeScript ensures correct typing
})
```

#### Status-Only and Redirect Responses

```typescript
const deleteUser = withValidators({
  method: 'delete',
  path: '/users/:id',
  params: { schema: z.object({ id: z.string().uuid() }) },
  response: { schema: z.object({}) }, // Empty response
  loggerMessages: {
    onSuccess: 'User deleted',
    onError: 'User deletion failed'
  }
})(async ({ params, sendStatus, redirect }) => {
  await deleteUser(params.id)

  // Send status-only response
  return sendStatus(204) // No Content

  // Or redirect (alternative flow)
  // return redirect('/users')
})
```

### 3. Error Response Helpers

Pre-built error responses with consistent formatting and proper HTTP status codes:

```typescript
const secureUserRoute = withValidators({
  method: 'get',
  path: '/users/:id/sensitive-data',
  params: { schema: z.object({ id: z.string().uuid() }) },
  response: {
    schema: z.object({
      sensitiveData: z.string()
    })
  },
  loggerMessages: {
    onSuccess: 'Sensitive data retrieved',
    onError: 'Sensitive data access failed'
  }
})(async ({
  params,
  send,
  sendValidationError,      // 400 Bad Request
  sendForbiddenError,       // 403 Forbidden
  sendNotFoundError,        // 404 Not Found
  sendInternalServerError,  // 500 Internal Server Error
  sendNotImplementedError,  // 501 Not Implemented
  sendServiceNotAvailableError // 503 Service Unavailable
}) => {
  // Validation checks
  if (!isValidUserId(params.id)) {
    return sendValidationError({ error: 'Invalid user ID format' })
  }

  // Authorization checks
  if (!userHasAccess(params.id)) {
    return sendForbiddenError({ error: 'Access denied to sensitive data' })
  }

  // Resource existence checks
  const user = await findUser(params.id)
  if (!user) {
    return sendNotFoundError({ error: 'User not found' })
  }

  // Feature availability checks
  if (!isFeatureEnabled('sensitive-data')) {
    return sendNotImplementedError({ error: 'Sensitive data feature not available' })
  }

  // Service availability checks
  if (!isSensitiveDataServiceUp()) {
    return sendServiceNotAvailableError({ error: 'Sensitive data service temporarily unavailable' })
  }

  try {
    const sensitiveData = await getSensitiveData(params.id)
    return send({ sensitiveData })
  } catch (error) {
    return sendInternalServerError({ error: 'Failed to retrieve sensitive data' })
  }
})
```

### 4. Advanced Control Flow Tools

#### Middleware Chaining

```typescript
const protectedRoute = withValidators({
  method: 'post',
  path: '/protected-resource',
  body: { schema: z.object({ data: z.string() }) },
  response: { schema: z.object({ success: z.boolean() }) },
  loggerMessages: {
    onSuccess: 'Protected operation completed',
    onError: 'Protected operation failed'
  }
})(async ({ body, send, callHandler, sendForbiddenError }) => {
  // Call additional Express middleware
  callHandler((req, res, next) => {
    if (!req.headers.authorization) {
      return res.status(401).json({ error: 'Unauthorized' })
    }
    // Add user to request
    req.user = getUserFromToken(req.headers.authorization)
    next()
  })

  // Your protected logic here
  if (!req.user.hasPermission('write')) {
    return sendForbiddenError({ error: 'Insufficient permissions' })
  }

  await performProtectedOperation(body.data)
  return send({ success: true })
})
```

#### Custom Error Handling

```typescript
const complexRoute = withValidators({
  method: 'post',
  path: '/complex-operation',
  body: { schema: z.object({ operation: z.string() }) },
  response: { schema: z.object({ result: z.string() }) },
  loggerMessages: {
    onSuccess: 'Complex operation completed',
    onError: 'Complex operation failed'
  }
})(async ({ body, send, onError, redirect, sendValidationError }) => {
  // Register custom error handler
  onError((error) => {
    if (error instanceof CustomAuthError) {
      // Custom redirect for auth errors
      return redirect('/login?reason=expired')
    }

    if (error instanceof CustomValidationError) {
      // Custom validation error response
      return sendValidationError({
        error: `Custom validation failed: ${error.message}`
      })
    }

    // Let other errors fall through to default handling
  })

  // Your complex logic that might throw custom errors
  const result = await performComplexOperation(body.operation)
  return send({ result })
})
```

### 5. User Context Integration

Access extracted user information from request headers:

```typescript
const userAwareRoute = withValidators({
  method: 'get',
  path: '/user-specific-data',
  response: {
    schema: z.object({
      data: z.string(),
      requestInfo: z.object({
        requestId: z.string().optional(),
        userId: z.string().optional()
      })
    })
  },
  loggerMessages: {
    onSuccess: 'User-specific data retrieved',
    onError: 'Failed to retrieve user-specific data'
  }
})(async ({ send, userContext }) => {
  // Access user context extracted from headers
  const { requestId, userId } = userContext

  // Use context for personalized responses
  const data = userId
    ? await getPersonalizedData(userId)
    : await getGenericData()

  return send({
    data,
    requestInfo: {
      requestId,
      userId
    }
  })
})
```

## Request Object Validation

Validate the entire request object when it has been modified by preceding middleware:

```typescript
// Authentication middleware that adds user to request
const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization
  if (token) {
    req.user = decodeToken(token)
  }
  next()
}

const authenticatedRoute = withValidators({
  method: 'get',
  path: '/profile',
  request: {
    schema: z.object({
      user: z.object({
        id: z.string(),
        role: z.enum(['admin', 'user']),
        permissions: z.array(z.string())
      })
    }),
    description: 'Authenticated request with user data'
  },
  response: {
    schema: z.object({
      profile: z.object({
        id: z.string(),
        name: z.string(),
        role: z.string()
      })
    }),
    description: 'User profile'
  },
  loggerMessages: {
    onSuccess: 'Profile retrieved',
    onError: 'Profile retrieval failed'
  }
})(async ({ req, send, sendForbiddenError }) => {
  // req.user is now fully typed and validated!
  const user = req.user // { id: string, role: 'admin' | 'user', permissions: string[] }

  if (!user.permissions.includes('read-profile')) {
    return sendForbiddenError({ error: 'Cannot read profile' })
  }

  const profile = await getProfile(user.id)
  return send({ profile })
})

// Use with Express
app.get('/profile', authMiddleware, authenticatedRoute)
```

## Parsing Strategies

### Strict Parsing (Default)

All data must pass validation exactly:

```typescript
const strictRoute = withValidators({
  method: 'post',
  path: '/strict-data',
  body: {
    schema: z.object({
      items: z.array(z.object({
        id: z.string().uuid(),
        name: z.string().min(1)
      }))
    }),
    parsingStrategy: 'strict' // Default - all items must be valid
  },
  response: { schema: z.object({ processed: z.number() }) },
  loggerMessages: {
    onSuccess: 'Strict data processed',
    onError: 'Strict data processing failed'
  }
})(async ({ body, send }) => {
  // If any item is invalid, the entire request is rejected
  const processedCount = await processItems(body.items)
  return send({ processed: processedCount })
})
```

### Filter Parsing

For arrays, filter out invalid items instead of failing:

```typescript
const lenientRoute = withValidators({
  method: 'post',
  path: '/lenient-data',
  body: {
    schema: z.object({
      items: z.array(z.object({
        id: z.string().uuid(),
        name: z.string().min(1)
      }))
    }),
    parsingStrategy: 'filter' // Keep only valid items
  },
  response: {
    schema: z.object({
      processed: z.number(),
      filtered: z.number()
    })
  },
  loggerMessages: {
    onSuccess: 'Lenient data processed',
    onError: 'Lenient data processing failed'
  }
})(async ({ body, send }) => {
  // Invalid items are automatically filtered out
  // Only valid items remain in body.items
  const processedCount = await processItems(body.items)
  const originalCount = req.body.items.length // Access original if needed

  return send({
    processed: processedCount,
    filtered: originalCount - body.items.length
  })
})
```

## Error Response Format

All error helpers return consistent response formats:

```typescript
// 400 Bad Request
{
  "type": "ValidationError",
  "error": "Request body validation failed",
  "meta": {
    "zodErrors": "..." // Detailed validation errors
  }
}

// 403 Forbidden
{
  "type": "Forbidden",
  "error": "Access denied"
}

// 404 Not Found
{
  "type": "NotFound",
  "error": "User not found"
}

// 500 Internal Server Error
{
  "type": "InternalServerError",
  "error": "Database connection failed",
  "meta": {
    "stack": "..." // In development only
  }
}

// 501 Not Implemented
{
  "type": "NotImplemented",
  "error": "Feature coming soon"
}

// 503 Service Unavailable
{
  "type": "ServiceUnavailable",
  "error": "Service temporarily unavailable"
}
```

## Best Practices

### 1. Leverage Type Inference

```typescript
// ✅ Good: Let TypeScript infer types from schemas
const userSchema = z.object({
  name: z.string(),
  email: z.email(),
  age: z.number().min(18)
})

const route = withValidators({
  body: { schema: userSchema },
  response: { schema: z.object({ id: z.string() }) }
})(({ body, send }) => {
  // body is automatically typed as { name: string, email: string, age: number }
  const user = createUser(body)
  send({ id: user.id })
})
```

### 2. Use Error Helpers Consistently

```typescript
// ✅ Good: Use specific error helpers for different scenarios
if (validationFails) {
  return sendValidationError({ error: 'Specific validation message' })
}

if (notAuthorized) {
  return sendForbiddenError({ error: 'Specific authorization message' })
}

if (resourceMissing) {
  return sendNotFoundError({ error: 'Specific resource message' })
}
```

### 3. Organize Schemas for Reuse

```typescript
// ✅ Good: Define reusable schemas
const UserIdSchema = z.object({ id: z.string().uuid() })
const CreateUserSchema = z.object({
  name: z.string().min(1),
  email: z.email()
})
const UserResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.date()
})

// Reuse across multiple routes
const createUser = withValidators({
  body: { schema: CreateUserSchema },
  response: { schema: UserResponseSchema }
})

const getUser = withValidators({
  params: { schema: UserIdSchema },
  response: { schema: UserResponseSchema }
})

const updateUser = withValidators({
  params: { schema: UserIdSchema },
  body: { schema: CreateUserSchema.partial() },
  response: { schema: UserResponseSchema }
})
```

## Configuration

### Factory Options

```typescript
const factory = new ValidatorMiddlewareFactory({
  context: {
    logger: logger,                    // Required: Your logger instance
    openAPIRegistry: registry,         // Optional: For auto documentation
    isProduction: process.env.NODE_ENV === 'production' // Optional: Controls error details
  },
  handlers: {                         // Optional: Custom validation hooks
    onValidateHeaders: [customHook],
    onValidateQuery: [customHook],
    onValidateParams: [customHook],
    onValidateBody: [customHook],
    onValidateResponse: [customHook]
  }
})
```

### Route Configuration

```typescript
const routeConfig = {
  method: 'post',                     // HTTP method
  path: '/api/users',                 // Route path
  summary: 'Create a new user',       // Optional: OpenAPI summary
  headers: { schema, description },   // Optional: Header validation
  query: { schema, description },     // Optional: Query validation
  params: { schema, description },    // Optional: Params validation
  body: { schema, description },      // Optional: Body validation
  request: { schema, description },   // Optional: Full request validation
  response: {                         // Required: Response validation
    schema: responseSchema,
    description: 'Success response',
    parsingStrategy: 'filter'         // Optional: 'strict' | 'filter'
  },
  loggerMessages: {                   // Required: Log messages
    onSuccess: 'User created',
    onError: 'User creation failed'
  }
}
```

---

**ValidatorMiddlewareFactory** provides a comprehensive toolkit through `ValidatedHandlerContext` that transforms Express.js development with type safety, automatic validation, and extensive developer tooling. Every tool in the context is designed to eliminate boilerplate while ensuring robust, well-documented APIs. 🚀
