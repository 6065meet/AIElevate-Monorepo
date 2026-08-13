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
  .catch('daily')

export const ConnectionTypeSchema = z.enum(['sql', 'smb'])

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

// Discriminated union - TypeScript will narrow type based on 'type' field
export const ConnectionConfigSchema = z.discriminatedUnion('type', [
  SQLConfigSchema,
  SMBConfigSchema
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

export const ConnectionConfigUpdateSchema = z.discriminatedUnion('type', [
  SQLConfigUpdateSchema,
  SMBConfigUpdateSchema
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

const ConnectionResponseConfigSchema = z.discriminatedUnion('type', [
  SQLResponseConfigSchema,
  SMBResponseConfigSchema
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
