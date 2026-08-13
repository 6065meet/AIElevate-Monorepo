import { describe, expect, it } from 'vitest'
import { getAuthenticationLoginEndpoint } from '@/src/hooks/useAuth'
import { Endpoint } from '@/src/types/endpoints'

describe('getAuthenticationLoginEndpoint', () => {
  it('uses the SAML login endpoint for SAML', () => {
    expect(getAuthenticationLoginEndpoint('saml')).toBe(Endpoint.SAML_LOGIN_URL)
  })

  it('preserves the Microsoft login endpoint for Microsoft', () => {
    expect(getAuthenticationLoginEndpoint('microsoft')).toBe(
      Endpoint.MICROSOFT_LOGIN_URL
    )
  })

  it.each([
    'email',
    'google'
  ] as const)('rejects unsupported %s authentication routing', methodId => {
    expect(() => getAuthenticationLoginEndpoint(methodId)).toThrow(
      `Unsupported authentication login method: ${methodId}`
    )
  })
})
