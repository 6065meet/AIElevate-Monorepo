import z from 'zod'
import { Schemas } from '../../../schemas'

// Base schema omits 'time' - middleware doesn't need it, gateway handles it
export const ConnectionSchema = Schemas.validators.connection.omit({
  time: true
})

export const ConnectionFrequencySchema = z
  .string()
  .transform(val => val.toLowerCase().trim())
  .pipe(
    z.enum(Schemas.validators.connection.shape.frequency._def.innerType.options)
  )

export const ConnectionTypeSchema = z.enum([
  'sql',
  'smb',
  'api',
  'elasticsearch',
  'mongodb'
])

const JSONValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(JSONValueSchema),
    z.record(z.string(), JSONValueSchema)
  ])
)

// SQL Connection Config Schema
export const SQLConfigSchema = z.object({
  type: z.literal('sql'),
  host: z.string().min(1, 'Host is required'),
  port: z.number().min(1).max(65535, 'Port must be between 1 and 65535'),
  user: z.string().min(1, 'User is required'),
  password: z.string().min(1, 'Password is required'),
  database: z.string().min(1, 'Database is required')
})

// SMB Connection Config Schema
export const SMBConfigSchema = z.object({
  type: z.literal('smb'),
  host: z.string().min(1, 'Host is required'),
  port: z
    .number()
    .min(1)
    .max(65535, 'Port must be between 1 and 65535')
    .default(445),
  user: z.string().min(1, 'User is required'),
  password: z.string().min(1, 'Password is required'),
  share: z.string().min(1, 'Share is required'),
  database: z.string().optional() // Legacy compatibility field
})

const APIResponseAssertionSchema = z.object({
  path: z.string().min(1, 'Assertion path is required'),
  operator: z.enum(['exists', 'equals', 'not_empty']),
  value: JSONValueSchema.optional()
})

const APITestConfigSchema = z.object({
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).default('GET'),
  path: z.string().default(''),
  query: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional(),
  headers: z.record(z.string(), z.string()).optional(),
  body: JSONValueSchema.optional(),
  timeout_seconds: z.number().gt(0).default(10),
  expected_statuses: z
    .array(z.number().int().min(100).max(599))
    .min(1)
    .default([200, 201, 202, 204]),
  assertions: z.array(APIResponseAssertionSchema).optional()
})

// Auth members are named so the response union can reuse them while overriding
// only the oauth2 member (see APIAuthResponseSchema below).
const NoAuthSchema = z.object({
  type: z.literal('none')
})

const BearerAuthSchema = z.object({
  type: z.literal('bearer'),
  token: z.string().min(1, 'Bearer token is required')
})

const BasicAuthSchema = z.object({
  type: z.literal('basic'),
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required')
})

const ApiKeyAuthSchema = z.object({
  type: z.literal('api_key'),
  placement: z.enum(['header', 'query']),
  name: z.string().min(1, 'API key name is required'),
  key: z.string().min(1, 'API key value is required')
})

const OAuth2ClientCredentialsAuthSchema = z.object({
  type: z.literal('oauth2_client_credentials'),
  token_url: z.string().url('Token URL must be a valid URL'),
  client_id: z.string().min(1, 'Client ID is required'),
  client_secret: z.string().min(1, 'Client secret is required'),
  token_endpoint_auth_method: z
    .enum(['client_secret_basic', 'client_secret_post', 'none'])
    .default('client_secret_basic'),
  scopes: z.array(z.string()).optional(),
  audience: z.string().optional(),
  token_request_headers: z.record(z.string(), z.string()).optional(),
  token_request_fields: z.record(z.string(), z.string()).optional()
})

const APIAuthSchema = z.discriminatedUnion('type', [
  NoAuthSchema,
  BearerAuthSchema,
  BasicAuthSchema,
  ApiKeyAuthSchema,
  OAuth2ClientCredentialsAuthSchema
])

// Update variant: client_secret is optional so an edit can change client_id or
// token_url without re-supplying the secret — the middleware merges the stored
// secret back in before forwarding to the backend (same contract as the
// optional password on SQLConfigUpdateSchema / SMBConfigUpdateSchema).
const OAuth2ClientCredentialsAuthUpdateSchema =
  OAuth2ClientCredentialsAuthSchema.extend({
    client_secret: z.string().min(1, 'Client secret is required').optional()
  })

const APIAuthUpdateSchema = z.discriminatedUnion('type', [
  NoAuthSchema,
  BearerAuthSchema,
  BasicAuthSchema,
  ApiKeyAuthSchema,
  OAuth2ClientCredentialsAuthUpdateSchema
])

export const APIConfigSchema = z.object({
  type: z.literal('api'),
  url: z.string().url('URL must be a valid URL'),
  headers: z.record(z.string(), z.string()).optional(),
  auth: APIAuthSchema.default({ type: 'none' }),
  test: APITestConfigSchema.optional()
})

// Request-side api config. `auth` defaults to `{ type: 'none' }`, so a payload that puts
// credentials directly on the config (`config.client_id`, `config.client_secret`, ...) instead
// of under `config.auth` would otherwise have them silently stripped and be accepted as an
// unauthenticated connection — the caller believes it sent credentials and gets a connection
// that has none. Rejecting unknown keys makes that mistake fail loudly at the edge.
// Requests only: stored connections read back from the connection manager may carry fields
// this schema does not model, so APIResponseConfigSchema stays permissive.
const APIConfigRequestSchema = APIConfigSchema.strict()

export const ElasticsearchConfigSchema = z.object({
  type: z.literal('elasticsearch'),
  hosts: z.array(z.string()).optional(),
  cloud_id: z.string().optional(),
  user: z.string().optional(),
  password: z.string().optional(),
  api_key: z.string().optional(),
  api_key_pair: z
    .object({
      id: z.string().optional(),
      api_key: z.string().min(1, 'API key is required')
    })
    .optional(),
  verify_certs: z.boolean().optional(),
  ca_certs: z.string().optional(),
  request_timeout: z.number().int().positive().optional(),
  default_index: z.string().optional()
})

export const MongoDBConfigSchema = z.object({
  type: z.literal('mongodb'),
  uri: z.string().optional(),
  hosts: z.array(z.string()).optional(),
  user: z.string().optional(),
  password: z.string().optional(),
  database: z.string().optional(),
  replica_set: z.string().optional(),
  tls: z.boolean().optional(),
  auth_source: z.string().optional(),
  read_preference: z
    .enum([
      'primary',
      'primaryPreferred',
      'secondary',
      'secondaryPreferred',
      'nearest'
    ])
    .optional(),
  directConnection: z.boolean().optional()
})

// Discriminated union - TypeScript will narrow type based on 'type' field
export const ConnectionConfigSchema = z.discriminatedUnion('type', [
  SQLConfigSchema,
  SMBConfigSchema,
  APIConfigRequestSchema,
  ElasticsearchConfigSchema,
  MongoDBConfigSchema
])

// Update-specific config schemas (password is optional for updates)
export const SQLConfigUpdateSchema = z.object({
  type: z.literal('sql'),
  host: z.string().min(1, 'Host is required'),
  port: z.number().min(1).max(65535, 'Port must be between 1 and 65535'),
  user: z.string().min(1, 'User is required'),
  password: z.string().min(1, 'Password is required').optional(),
  database: z.string().min(1, 'Database is required')
})

export const SMBConfigUpdateSchema = z.object({
  type: z.literal('smb'),
  host: z.string().min(1, 'Host is required'),
  port: z
    .number()
    .min(1)
    .max(65535, 'Port must be between 1 and 65535')
    .default(445),
  user: z.string().min(1, 'User is required'),
  password: z.string().min(1, 'Password is required').optional(),
  share: z.string().min(1, 'Share is required'),
  database: z.string().optional() // Legacy compatibility field
})

export const APIConfigUpdateSchema = APIConfigRequestSchema.extend({
  auth: APIAuthUpdateSchema.optional(),
  test: APITestConfigSchema.optional()
})

export const ElasticsearchConfigUpdateSchema = ElasticsearchConfigSchema

export const MongoDBConfigUpdateSchema = MongoDBConfigSchema

export const ConnectionConfigUpdateSchema = z.discriminatedUnion('type', [
  SQLConfigUpdateSchema,
  SMBConfigUpdateSchema,
  APIConfigUpdateSchema,
  ElasticsearchConfigUpdateSchema,
  MongoDBConfigUpdateSchema
])

// Base connection data schema (without refinements, used for extending)
export const BaseConnectionDataSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Name is required'),
  type: ConnectionTypeSchema,
  frequency: ConnectionFrequencySchema,
  config: ConnectionConfigSchema
})

// Connection data schema with type validation
export const ConnectionDataSchema = BaseConnectionDataSchema.refine(
  data => data.type === data.config.type,
  {
    message: 'Connection type must match config type',
    path: ['type']
  }
)

// Base connection update data schema (password optional)
const BaseConnectionUpdateDataSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Name is required'),
  type: ConnectionTypeSchema,
  frequency: ConnectionFrequencySchema,
  config: ConnectionConfigUpdateSchema
})

// Connection update data schema with type validation
export const ConnectionUpdateDataSchema = BaseConnectionUpdateDataSchema.refine(
  data => data.type === data.config.type,
  {
    message: 'Connection type must match config type',
    path: ['type']
  }
)

// Response config schemas (omit password, preserve discriminated union)
const SQLResponseConfigSchema = z.object({
  type: z.literal('sql'),
  host: z.string(),
  port: z.number(),
  user: z.string(),
  database: z.string()
})

const SMBResponseConfigSchema = z.object({
  type: z.literal('smb'),
  host: z.string(),
  port: z.number(),
  user: z.string(),
  share: z.string(),
  database: z.string().optional() // Legacy compatibility field
})

// Response payloads from connection-manager may include null for fields that are
// optional on requests, so the response union is slightly wider than the input one.
// The nested test-config fields need the same widening: the connection-manager
// (Pydantic) serializes its unset optional fields as explicit null, not undefined,
// so query/headers/assertions arrive as null once a stored connection is read back.
const APITestResponseConfigSchema = APITestConfigSchema.extend({
  query: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .nullish(),
  headers: z.record(z.string(), z.string()).nullish(),
  assertions: z.array(APIResponseAssertionSchema).nullish()
})

// The oauth2 auth member has the same null-widening need: its optional fields
// (scopes/audience/token_request_headers/token_request_fields) come back as null.
// Other auth members have no nullable optional fields, so they are reused as-is.
const OAuth2ClientCredentialsAuthResponseSchema =
  OAuth2ClientCredentialsAuthSchema.extend({
    scopes: z.array(z.string()).nullish(),
    audience: z.string().nullish(),
    token_request_headers: z.record(z.string(), z.string()).nullish(),
    token_request_fields: z.record(z.string(), z.string()).nullish()
  })

const APIAuthResponseSchema = z.discriminatedUnion('type', [
  NoAuthSchema,
  BearerAuthSchema,
  BasicAuthSchema,
  ApiKeyAuthSchema,
  OAuth2ClientCredentialsAuthResponseSchema
])

const APIResponseConfigSchema = APIConfigSchema.extend({
  headers: z.record(z.string(), z.string()).nullish(),
  auth: APIAuthResponseSchema.default({ type: 'none' }),
  test: APITestResponseConfigSchema.nullish()
})

const ElasticsearchResponseConfigSchema = ElasticsearchConfigSchema.omit({
  password: true
}).extend({
  hosts: z.array(z.string()).nullish(),
  cloud_id: z.string().nullish(),
  user: z.string().nullish(),
  api_key: z.string().nullish(),
  api_key_pair: z
    .object({
      id: z.string().nullish(),
      api_key: z.string().min(1, 'API key is required')
    })
    .nullish(),
  verify_certs: z.boolean().nullish(),
  ca_certs: z.string().nullish(),
  request_timeout: z.number().int().positive().nullish(),
  default_index: z.string().nullish()
})

const MongoDBResponseConfigSchema = MongoDBConfigSchema.omit({
  password: true
}).extend({
  uri: z.string().nullish(),
  hosts: z.array(z.string()).nullish(),
  user: z.string().nullish(),
  database: z.string().nullish(),
  replica_set: z.string().nullish(),
  tls: z.boolean().nullish(),
  auth_source: z.string().nullish(),
  read_preference: z
    .enum([
      'primary',
      'primaryPreferred',
      'secondary',
      'secondaryPreferred',
      'nearest'
    ])
    .nullish(),
  directConnection: z.boolean().nullish()
})

const ConnectionResponseConfigSchema = z.discriminatedUnion('type', [
  SQLResponseConfigSchema,
  SMBResponseConfigSchema,
  APIResponseConfigSchema,
  ElasticsearchResponseConfigSchema,
  MongoDBResponseConfigSchema
])

// Response schemas (omit password) with automatic config normalization for legacy data
export const ConnectionResponseSchema = z.preprocess(
  data => {
    // Type guard: ensure data is an object with required properties
    if (
      typeof data !== 'object' ||
      data === null ||
      !('config' in data) ||
      !('type' in data) ||
      typeof data.config !== 'object' ||
      data.config === null
    ) {
      return data
    }

    const connectionType = data.type
    const config = data.config

    // If config already has type field matching connection type, return as-is
    if ('type' in config && config.type === connectionType) {
      return data
    }

    // Construct properly typed config based on connection type
    if (connectionType === 'sql') {
      // Type guard: ensure config has required SQL properties
      if (!('host' in config) || !('port' in config) || !('user' in config)) {
        return data
      }

      return {
        ...data,
        config: {
          type: 'sql' as const,
          host: config.host,
          port: config.port,
          user: config.user,
          database: ('database' in config && config.database) || ''
        }
      }
    }

    if (connectionType === 'smb') {
      // Type guard: ensure config has required SMB properties
      if (!('host' in config) || !('port' in config) || !('user' in config)) {
        return data
      }

      const smbConfig: {
        type: 'smb'
        host: unknown
        port: unknown
        user: unknown
        share: unknown
        database?: unknown
      } = {
        type: 'smb' as const,
        host: config.host,
        port: config.port,
        user: config.user,
        // Some legacy documents stored SMB share in database; preserve via fallback.
        share:
          ('share' in config && config.share) ||
          ('database' in config && config.database) ||
          ''
      }

      // SMB database is optional
      if ('database' in config && config.database) {
        smbConfig.database = config.database
      }

      return {
        ...data,
        config: smbConfig
      }
    }

    if (
      ['api', 'elasticsearch', 'mongodb'].includes(String(connectionType)) &&
      !('type' in config)
    ) {
      return {
        ...data,
        config: {
          ...config,
          type: connectionType
        }
      }
    }

    // If unknown connection type, return as-is
    return data
  },
  ConnectionSchema.extend({
    config: ConnectionResponseConfigSchema
  })
)

// Response schema based on base schema (before refinement) with response config
export const ConnectionDataResponseSchema = BaseConnectionDataSchema.extend({
  config: ConnectionResponseConfigSchema
}).refine(data => data.type === data.config.type, {
  message: 'Connection type must match config type',
  path: ['type']
})

// Parameter schemas
export const ConnectionParamsSchema = z.object({
  connectionId: z.string()
})

export const ConnectionOrgTestParamsSchema = z.object({
  orgId: z.string(),
  connectionId: z.string()
})
