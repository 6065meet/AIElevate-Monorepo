import { describe, expect, it } from 'vitest'
import {
  ConnectionConfigSchema,
  ConnectionConfigUpdateSchema
} from '../entities'

const OAUTH2_AUTH_WITHOUT_SECRET = {
  type: 'oauth2_client_credentials' as const,
  token_url: 'https://api.platform.athenahealth.com/oauth2/v1/token',
  client_id: 'client-id-abc123'
}

const API_CONFIG_BASE = {
  type: 'api' as const,
  url: 'https://api.platform.athenahealth.com/v1/195900'
}

describe('APIConfigUpdateSchema — client_secret optional on partial updates', () => {
  it('accepts oauth2 auth without client_secret (stored secret is preserved server-side)', () => {
    const result = ConnectionConfigUpdateSchema.safeParse({
      ...API_CONFIG_BASE,
      auth: OAUTH2_AUTH_WITHOUT_SECRET
    })
    expect(result.success).toBe(true)
    if (result.success && result.data.type === 'api') {
      expect(result.data.auth).toMatchObject({
        type: 'oauth2_client_credentials',
        client_id: 'client-id-abc123'
      })
      expect(result.data.auth).not.toHaveProperty('client_secret')
    }
  })

  it('accepts oauth2 auth with a client_secret', () => {
    const result = ConnectionConfigUpdateSchema.safeParse({
      ...API_CONFIG_BASE,
      auth: { ...OAUTH2_AUTH_WITHOUT_SECRET, client_secret: 'secret-value' }
    })
    expect(result.success).toBe(true)
  })

  it('rejects an empty-string client_secret', () => {
    const result = ConnectionConfigUpdateSchema.safeParse({
      ...API_CONFIG_BASE,
      auth: { ...OAUTH2_AUTH_WITHOUT_SECRET, client_secret: '' }
    })
    expect(result.success).toBe(false)
  })

  it('still requires client_id when oauth2 auth is sent', () => {
    const { client_id: _clientId, ...authWithoutClientId } =
      OAUTH2_AUTH_WITHOUT_SECRET
    const result = ConnectionConfigUpdateSchema.safeParse({
      ...API_CONFIG_BASE,
      auth: authWithoutClientId
    })
    expect(result.success).toBe(false)
  })

  it('the full (create) config schema still requires client_secret', () => {
    const result = ConnectionConfigSchema.safeParse({
      ...API_CONFIG_BASE,
      auth: OAUTH2_AUTH_WITHOUT_SECRET
    })
    expect(result.success).toBe(false)
  })
})
