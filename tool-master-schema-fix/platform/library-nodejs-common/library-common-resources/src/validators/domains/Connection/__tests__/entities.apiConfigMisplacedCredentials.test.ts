import { describe, expect, it } from 'vitest'
import {
  ConnectionConfigSchema,
  ConnectionConfigUpdateSchema,
  ConnectionResponseSchema
} from '../entities'

const API_CONFIG_BASE = {
  type: 'api' as const,
  url: 'https://api.platform.athenahealth.com/v1/195900'
}

const OAUTH2_AUTH = {
  type: 'oauth2_client_credentials' as const,
  token_url: 'https://api.platform.athenahealth.com/oauth2/v1/token',
  client_id: 'client-id-abc123',
  client_secret: 'secret-value'
}

// `auth` defaults to `{ type: 'none' }`, so credentials sent one level too high used to be
// stripped and the payload accepted as an unauthenticated connection - the caller believed it
// sent credentials and got a connection that had none.
describe('api config — credentials placed outside config.auth', () => {
  it('rejects a create config carrying oauth2 credentials at the config level', () => {
    const result = ConnectionConfigSchema.safeParse({
      ...API_CONFIG_BASE,
      client_id: OAUTH2_AUTH.client_id,
      client_secret: OAUTH2_AUTH.client_secret,
      token_url: OAUTH2_AUTH.token_url
    })

    expect(result.success).toBe(false)
    const issues = JSON.stringify(result.error?.issues)
    expect(issues).toContain('client_id')
    expect(issues).toContain('client_secret')
  })

  it('rejects an update config carrying credentials at the config level', () => {
    const result = ConnectionConfigUpdateSchema.safeParse({
      ...API_CONFIG_BASE,
      client_id: OAUTH2_AUTH.client_id
    })

    expect(result.success).toBe(false)
  })

  it('rejects a bearer token placed at the config level', () => {
    const result = ConnectionConfigSchema.safeParse({
      ...API_CONFIG_BASE,
      token: 'bearer-token-value'
    })

    expect(result.success).toBe(false)
  })

  it('accepts a well-formed api config with credentials under auth', () => {
    const result = ConnectionConfigSchema.safeParse({
      ...API_CONFIG_BASE,
      headers: { Accept: 'application/json' },
      auth: OAUTH2_AUTH,
      test: { path: 'ping' }
    })

    expect(result.success).toBe(true)
    if (result.success && result.data.type === 'api') {
      expect(result.data.auth).toMatchObject({
        type: 'oauth2_client_credentials',
        client_id: 'client-id-abc123'
      })
    }
  })

  it('accepts an api config that omits auth entirely, defaulting to none', () => {
    const result = ConnectionConfigSchema.safeParse(API_CONFIG_BASE)

    expect(result.success).toBe(true)
    if (result.success && result.data.type === 'api') {
      expect(result.data.auth).toEqual({ type: 'none' })
    }
  })

  // Requests are strict; stored connections read back from the connection manager may carry
  // fields this schema does not model, so responses must stay permissive.
  it('still tolerates unmodelled fields on a stored connection response', () => {
    const result = ConnectionResponseSchema.safeParse({
      id: 'conn_123',
      name: 'Athena API Connection',
      type: 'api',
      frequency: 'hourly',
      config: {
        ...API_CONFIG_BASE,
        auth: { type: 'none' },
        some_future_field: 'from-the-connection-manager'
      }
    })

    expect(result.success).toBe(true)
  })
})
