import { describe, expect, it } from 'vitest'
import { Schemas } from '../schemas'

describe('Generated Schemas', () => {
  it('should validate a valid payload', () => {
    const org = {
      id: 'org_123',
      name: 'Test Organization',
      description: 'A test organization',
      connection_id: 'conn_456',
      ehr_vendor_id: 'ehr_789',
      administrators: ['admin1', 'admin2'],
      updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      status: 'healthy',
      notes: true
    } satisfies Schemas.Organization

    const results = Schemas.validators.organization.safeParse(org)

    expect(results.success).toBe(true)
  })

  it('should invalidate an incorrect payload', () => {
    const org = {
      id: 'org_123',
      name: 'Test Organization',
      description: 'A test organization',
      connection_id: 'conn_456',
      ehr_vendor_id: 'ehr_789',
      administrators: ['admin1', 'admin2'],
      updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      status: 'healthy',
      notes: true
    } satisfies Schemas.Organization

    // @ts-expect-error Invalid type for testing purposes
    org.status = false

    const results = Schemas.validators.organization.safeParse(org)

    expect(results.success).toBe(false)
  })

  it('should accept additional properties by default even if additionalProperties is set to true in common JSON schemas', () => {
    const org = {
      id: 'org_123',
      name: 'Test Organization',
      description: 'A test organization',
      connection_id: 'conn_456',
      ehr_vendor_id: 'ehr_789',
      administrators: ['admin1', 'admin2'],
      updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      status: 'healthy',
      notes: true
    } satisfies Schemas.Organization

    // @ts-expect-error Invalid type for testing purposes
    org.updatedAt = new Date().toISOString()

    const results = Schemas.validators.organization.safeParse(org)

    expect(results.success).toBe(true)
    expect(results.data).not.toHaveProperty('updatedAt')
  })

  it('should accept additional properties if the property is an object without properties defined', () => {
    const payload = {
      inputs: {
        foo: 'bar'
      },
      outputs: {
        baz: 123
      }
    } satisfies Schemas.InputOutput

    const results = Schemas.validators.inputOutput.safeParse(payload)

    expect(results.success).toBe(true)
    expect(results.data).toHaveProperty('inputs.foo')
    expect(results.data).toHaveProperty('outputs.baz')
  })

  it('should accept API connection config without explicit auth', () => {
    const payload = {
      type: 'api',
      url: 'https://api.example.com'
    } satisfies Schemas.ApiConfig

    const results = Schemas.validators.apiConfig.safeParse(payload)

    expect(results.success).toBe(true)
  })

  it('should strip stale API config fields from generated schemas', () => {
    const payload = {
      type: 'api',
      url: 'https://api.example.com',
      auth: { type: 'none' },
      port: 443,
      verify_certs: true,
      request_timeout: 30
    }

    const results = Schemas.validators.apiConfig.safeParse(payload)

    expect(results.success).toBe(true)
    expect(results.data).not.toHaveProperty('port')
    expect(results.data).not.toHaveProperty('verify_certs')
    expect(results.data).not.toHaveProperty('request_timeout')
  })

  it('should accept SMB connection configs with legacy empty database field', () => {
    const payload = {
      name: 'File Share Connection',
      type: 'smb',
      frequency: 'daily',
      config: {
        type: 'smb',
        host: 'nextgenclaimpdf.file.core.windows.net',
        port: 445,
        user: 'nextgenclaimpdf',
        password: 'fake-base64-password-for-schema-test',
        share: 'nextgen-claims',
        database: ''
      }
    }

    const results = Schemas.validators.connection
      .omit({
        id: true,
        time: true,
        created_at: true
      })
      .safeParse(payload)

    expect(results.success).toBe(true)
    // The schema now explicitly models `database`, so the legacy field is
    // preserved on the parsed config instead of being silently stripped by
    // Zod's default key-stripping. Asserting the value makes this a real
    // regression guard: without the schema change the key is absent here.
    if (results.success) {
      expect((results.data.config as { database?: string }).database).toBe('')
    }
  })

  it('should accept SMB connection configs with a legacy null database field', () => {
    const payload = {
      name: 'File Share Connection',
      type: 'smb',
      frequency: 'daily',
      config: {
        type: 'smb',
        host: 'nextgenclaimpdf.file.core.windows.net',
        port: 445,
        user: 'nextgenclaimpdf',
        password: 'fake-base64-password-for-schema-test',
        share: 'nextgen-claims',
        database: null
      }
    }

    const results = Schemas.validators.connection
      .omit({
        id: true,
        time: true,
        created_at: true
      })
      .safeParse(payload)

    expect(results.success).toBe(true)
  })
})
