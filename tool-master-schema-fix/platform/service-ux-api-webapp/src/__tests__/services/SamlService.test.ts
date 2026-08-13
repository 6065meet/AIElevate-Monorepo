import { inflateRawSync } from 'node:zlib'
import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { Schemas } from '@/library-common-resources/schemas'
import { createFixture } from '@/library-common-resources/testing/utils'
import { TestUtils } from '@/src/lib/tests/TestUtils'
import { SamlRequestCache } from '@/src/services/SamlService'
import {
  type SamlIdentityProvider,
  SamlIdentityProviderSchema
} from '@/src/types/saml'

describe('SamlService', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const samlService = testEnvironment.samlService
  const idp = {
    ...createFixture(SamlIdentityProviderSchema),
    entity_id: 'https://sts.windows.net/tenant-id/',
    sso_url: 'https://login.microsoftonline.com/tenant-id/saml2',
    slo_url: 'https://login.microsoftonline.com/tenant-id/saml2',
    certificate: 'MIIB'
  } satisfies SamlIdentityProvider
  const authConfig = {
    ...createFixture(Schemas.validators.authenticationConfiguration),
    sp_entity_id: 'danny-local-testing',
    sign_outgoing_requests: false
  }

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    testEnvironment.spies.dataService
      .spyFor('getDocument')
      .mockResolvedValue(authConfig)
    testEnvironment.spies.dataService
      .spyFor('getKeyValue')
      .mockRejectedValue(new NotFoundError('SAML signing key not configured'))
  })

  it('builds an Entra AuthnRequest with the configured SP values', async () => {
    const redirectUrl = await samlService.buildLoginRedirectUrl(
      idp,
      'saml-test:transaction-id',
      '/saml/test/acs'
    )
    const parsedRedirect = new URL(redirectUrl)
    const encodedRequest = parsedRedirect.searchParams.get('SAMLRequest')

    expect(parsedRedirect.origin).toBe('https://login.microsoftonline.com')
    expect(parsedRedirect.searchParams.get('RelayState')).toBe(
      'saml-test:transaction-id'
    )
    expect(encodedRequest).not.toBeNull()

    const authnRequest = inflateRawSync(
      Buffer.from(encodedRequest ?? '', 'base64')
    ).toString()

    expect(authnRequest).toMatch(
      /<saml:Issuer[^>]*>danny-local-testing<\/saml:Issuer>/
    )
    expect(authnRequest).toContain(
      'AssertionConsumerServiceURL="http://localhost:3000/saml/test/acs"'
    )
  })

  it('rejects a malformed assertion through Node-SAML validation', async () => {
    await expect(
      samlService.validateAssertion(idp, 'INVALID_RESPONSE', '/saml/test/acs')
    ).rejects.toThrow()

    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'SAML assertion validation failed' })
    )
  })

  it('generates SP metadata with the configured entity and endpoints', async () => {
    const metadata = await samlService.generateSpMetadata()

    expect(metadata).toContain('entityID="danny-local-testing"')
    expect(metadata).toContain('Location="http://localhost:3000/saml/acs"')
    expect(metadata).not.toContain('/saml/slo')
    expect(metadata).toContain('WantAssertionsSigned="true"')
  })

  it('shares AuthnRequest IDs through the session-backed cache entries', async () => {
    const sessionEntries: Record<string, { value: string; createdAt: number }> =
      {}
    const issuingCache = new SamlRequestCache(sessionEntries)
    const consumingCache = new SamlRequestCache(sessionEntries)

    await issuingCache.saveAsync('request-id', 'request-value')

    await expect(consumingCache.getAsync('request-id')).resolves.toBe(
      'request-value'
    )
    await expect(consumingCache.removeAsync('request-id')).resolves.toBe(
      'request-id'
    )
    await expect(issuingCache.getAsync('request-id')).resolves.toBeNull()
  })
})
