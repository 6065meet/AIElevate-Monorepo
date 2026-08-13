import request from 'supertest'
import { ValidationError } from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { createTestApp } from '@/src/App/createTestApp'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import {
  type SamlIdentityProvider,
  SamlIdentityProviderSchema
} from '@/src/types/saml'

describe('SAML authentication routes', () => {
  const testEnvironment = createTestEnvironment()
  const loginEmail = 'saml.user@example.com'
  const requestId = 'saml-request-id'

  function createSamlResponse(issuer: string): string {
    const xml = `<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol"><saml:Assertion xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"><saml:Issuer>${issuer}</saml:Issuer></saml:Assertion></samlp:Response>`
    return Buffer.from(xml).toString('base64')
  }

  function buildApp() {
    return createTestApp(testEnvironment).expressApp
  }

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
    testEnvironment.spies.launchDarklyClient
      .spyFor('getFeatureFlagsCache')
      .mockReturnValue(true)
  })

  it('does not expose an unauthenticated SAML logout endpoint', async () => {
    const response = await request(buildApp()).post('/saml/slo')

    expect(response.status).toBe(404)
  })

  it('rejects prototype-polluting SAML test relay state', async () => {
    expect(Object.prototype).not.toHaveProperty('result')

    const response = await request(buildApp())
      .post('/saml/test/acs')
      .type('form')
      .send({
        SAMLResponse: 'invalid-response',
        RelayState: 'saml-test:__proto__'
      })

    expect(response.status).toBe(302)
    expect(response.headers.location).toContain('status=error')
    expect(Object.prototype).not.toHaveProperty('result')
    expect(
      testEnvironment.spies.samlService.spyFor('validateAssertion')
    ).not.toHaveBeenCalled()
  })

  it('tracks authentication type and last sign-in for an existing user', async () => {
    const idp = {
      ...createFixture(SamlIdentityProviderSchema),
      entity_id: 'https://idp.example.com/primary',
      enabled: true,
      role_overrides_enabled: true,
      profiles: [],
      default_role_id: 'role_viewer'
    } satisfies SamlIdentityProvider
    const otherIdp = {
      ...createFixture(SamlIdentityProviderSchema),
      entity_id: 'https://idp.example.com/secondary',
      enabled: true
    } satisfies SamlIdentityProvider
    const userFixture = createFixture(
      UserDomain.validators.UserGetResponseSchema
    )
    const existingUser = {
      ...userFixture,
      user: {
        ...userFixture.user,
        email: loginEmail,
        active: true,
        authTypes: ['MAGICLINK'],
        roles: ['role_viewer'],
        groups: []
      }
    } satisfies UserDomain.UserGetResponse
    const assertionUser = {
      nameId: loginEmail,
      email: loginEmail,
      attributes: {},
      groups: []
    } satisfies Awaited<
      ReturnType<typeof testEnvironment.samlService.validateAssertion>
    >

    testEnvironment.spies.samlConfigurationService
      .spyFor('listIdentityProviders')
      .mockResolvedValue([otherIdp, idp])
    testEnvironment.spies.samlService
      .spyFor('validateAssertion')
      .mockResolvedValue(assertionUser)
    testEnvironment.spies.userService
      .spyFor('find')
      .mockResolvedValue(existingUser)
    testEnvironment.spies.userService
      .spyFor('createOrUpdate')
      .mockResolvedValue(
        createFixture(
          CommonDomain.validators.ServiceAiDataCreateOrUpdateResponseSchema
        )
      )
    testEnvironment.spies.dataService
      .spyFor('createOrUpdateDocument')
      .mockResolvedValue(
        createFixture(
          CommonDomain.validators.ServiceAiDataCreateOrUpdateResponseSchema
        )
      )
    testEnvironment.spies.dataService
      .spyFor('createDocument')
      .mockResolvedValue(
        createFixture(CommonDomain.validators.EsCreateDocumentResponseSchema)
      )

    const response = await request(buildApp())
      .post('/saml/acs')
      .set('x-request-id', requestId)
      .type('form')
      .send({
        SAMLResponse: createSamlResponse(idp.entity_id),
        RelayState: 'https://malicious.example/redirect'
      })

    expect(response.status).toBe(302)
    expect(response.headers.location).toBe(
      testEnvironment.appConfig.clientWebappRedirectUrl
    )
    expect(
      testEnvironment.spies.userService.spyFor('createOrUpdate')
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        user: expect.objectContaining({
          email: loginEmail,
          authTypes: ['MAGICLINK', 'SAML']
        })
      })
    )
    expect(
      testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
    ).toHaveBeenCalledWith('users', loginEmail, {
      user: { lastSignIn: expect.any(String) }
    })
    expect(
      testEnvironment.spies.dataService.spyFor('createDocument')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('user_activity'),
      expect.objectContaining({
        event_type: 'user_login',
        user_id: loginEmail,
        request_id: requestId,
        auth_method: 'SAML'
      }),
      requestId,
      loginEmail
    )
    expect(
      testEnvironment.spies.samlService.spyFor('validateAssertion')
    ).toHaveBeenCalledTimes(1)
    expect(
      testEnvironment.spies.samlService.spyFor('validateAssertion')
    ).toHaveBeenCalledWith(
      idp,
      createSamlResponse(idp.entity_id),
      '/saml/acs',
      expect.anything()
    )
  })

  it('tracks authentication type and last sign-in for a newly created user', async () => {
    const idp = {
      ...createFixture(SamlIdentityProviderSchema),
      entity_id: 'https://idp.example.com/new-user',
      enabled: true,
      role_overrides_enabled: true,
      profiles: [],
      default_role_id: 'role_viewer'
    } satisfies SamlIdentityProvider
    const assertionUser = {
      nameId: loginEmail,
      email: loginEmail,
      attributes: {},
      groups: []
    } satisfies Awaited<
      ReturnType<typeof testEnvironment.samlService.validateAssertion>
    >

    testEnvironment.spies.samlConfigurationService
      .spyFor('listIdentityProviders')
      .mockResolvedValue([idp])
    testEnvironment.spies.samlService
      .spyFor('validateAssertion')
      .mockResolvedValue(assertionUser)
    testEnvironment.spies.userService.spyFor('find').mockResolvedValue(null)
    testEnvironment.spies.authHelperService
      .spyFor('isSignupAllowed')
      .mockResolvedValue(true)
    testEnvironment.spies.authHelperService
      .spyFor('isActivateNewAllowed')
      .mockResolvedValue(true)
    testEnvironment.spies.userService
      .spyFor('createOrUpdate')
      .mockResolvedValue(
        createFixture(
          CommonDomain.validators.ServiceAiDataCreateOrUpdateResponseSchema
        )
      )
    testEnvironment.spies.dataService
      .spyFor('createOrUpdateDocument')
      .mockResolvedValue(
        createFixture(
          CommonDomain.validators.ServiceAiDataCreateOrUpdateResponseSchema
        )
      )
    testEnvironment.spies.dataService
      .spyFor('createDocument')
      .mockResolvedValue(
        createFixture(CommonDomain.validators.EsCreateDocumentResponseSchema)
      )

    const response = await request(buildApp())
      .post('/saml/acs')
      .set('x-request-id', requestId)
      .type('form')
      .send({
        SAMLResponse: createSamlResponse(idp.entity_id),
        RelayState: '/config/saml?source=saml'
      })

    expect(response.status).toBe(302)
    expect(response.headers.location).toBe('/config/saml?source=saml')
    expect(
      testEnvironment.spies.userService.spyFor('createOrUpdate')
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        user: expect.objectContaining({
          email: loginEmail,
          authTypes: ['SAML']
        })
      })
    )
    expect(
      testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
    ).toHaveBeenCalledWith('users', loginEmail, {
      user: { lastSignIn: expect.any(String) }
    })
    expect(
      testEnvironment.spies.dataService.spyFor('createDocument')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('user_activity'),
      expect.objectContaining({
        event_type: 'user_login',
        user_id: loginEmail,
        request_id: requestId,
        auth_method: 'SAML'
      }),
      requestId,
      loginEmail
    )
  })

  it('rejects an assertion from an unknown issuer before validation', async () => {
    const idp = {
      ...createFixture(SamlIdentityProviderSchema),
      entity_id: 'https://idp.example.com/configured',
      enabled: true
    } satisfies SamlIdentityProvider

    testEnvironment.spies.samlConfigurationService
      .spyFor('listIdentityProviders')
      .mockResolvedValue([idp])

    const response = await request(buildApp())
      .post('/saml/acs')
      .type('form')
      .send({
        SAMLResponse: createSamlResponse('https://idp.example.com/unknown')
      })

    expect(response.status).toBe(302)
    expect(response.headers.location).toContain(
      encodeURIComponent(
        'SAML assertion issuer does not match an enabled identity provider.'
      )
    )
    expect(
      testEnvironment.spies.samlService.spyFor('validateAssertion')
    ).not.toHaveBeenCalled()
  })

  it('does not establish a session when assertion validation fails', async () => {
    const idp = {
      ...createFixture(SamlIdentityProviderSchema),
      entity_id: 'https://idp.example.com/invalid-signature',
      enabled: true
    } satisfies SamlIdentityProvider

    testEnvironment.spies.samlConfigurationService
      .spyFor('listIdentityProviders')
      .mockResolvedValue([idp])
    testEnvironment.spies.samlService
      .spyFor('validateAssertion')
      .mockRejectedValue(
        new ValidationError('SAML signature validation failed.')
      )

    const response = await request(buildApp())
      .post('/saml/acs')
      .type('form')
      .send({ SAMLResponse: createSamlResponse(idp.entity_id) })

    expect(response.status).toBe(302)
    expect(response.headers.location).toContain(
      encodeURIComponent('SAML signature validation failed.')
    )
    expect(
      testEnvironment.spies.userService.spyFor('find')
    ).not.toHaveBeenCalled()
    expect(
      testEnvironment.spies.userService.spyFor('createOrUpdate')
    ).not.toHaveBeenCalled()
  })

  it('rejects an inactive existing SAML user before creating a session', async () => {
    const idp = {
      ...createFixture(SamlIdentityProviderSchema),
      entity_id: 'https://idp.example.com/inactive-user',
      enabled: true,
      role_overrides_enabled: true,
      profiles: [],
      default_role_id: 'role_viewer'
    } satisfies SamlIdentityProvider
    const userFixture = createFixture(
      UserDomain.validators.UserGetResponseSchema
    )
    const existingUser = {
      ...userFixture,
      user: {
        ...userFixture.user,
        email: loginEmail,
        active: false,
        authTypes: ['SAML'],
        roles: ['role_viewer'],
        groups: []
      }
    } satisfies UserDomain.UserGetResponse
    const assertionUser = {
      nameId: loginEmail,
      email: loginEmail,
      attributes: {},
      groups: []
    } satisfies Awaited<
      ReturnType<typeof testEnvironment.samlService.validateAssertion>
    >

    testEnvironment.spies.samlConfigurationService
      .spyFor('listIdentityProviders')
      .mockResolvedValue([idp])
    testEnvironment.spies.samlService
      .spyFor('validateAssertion')
      .mockResolvedValue(assertionUser)
    testEnvironment.spies.userService
      .spyFor('find')
      .mockResolvedValue(existingUser)

    const response = await request(buildApp())
      .post('/saml/acs')
      .type('form')
      .send({ SAMLResponse: createSamlResponse(idp.entity_id) })

    expect(response.status).toBe(302)
    expect(response.headers.location).toContain(
      encodeURIComponent(
        'Account activation is currently disabled. Please contact your administrator.'
      )
    )
    expect(
      testEnvironment.spies.dataService.spyFor('createDocument')
    ).not.toHaveBeenCalled()
  })

  it('rejects an existing SAML user with the no-access role', async () => {
    const idp = {
      ...createFixture(SamlIdentityProviderSchema),
      entity_id: 'https://idp.example.com/no-access-user',
      enabled: true,
      role_overrides_enabled: true,
      profiles: [],
      default_role_id: 'role_viewer'
    } satisfies SamlIdentityProvider
    const userFixture = createFixture(
      UserDomain.validators.UserGetResponseSchema
    )
    const existingUser = {
      ...userFixture,
      user: {
        ...userFixture.user,
        email: loginEmail,
        active: true,
        authTypes: ['SAML'],
        roles: ['role_no_access'],
        groups: []
      }
    } satisfies UserDomain.UserGetResponse
    const assertionUser = {
      nameId: loginEmail,
      email: loginEmail,
      attributes: {},
      groups: []
    } satisfies Awaited<
      ReturnType<typeof testEnvironment.samlService.validateAssertion>
    >

    testEnvironment.spies.samlConfigurationService
      .spyFor('listIdentityProviders')
      .mockResolvedValue([idp])
    testEnvironment.spies.samlService
      .spyFor('validateAssertion')
      .mockResolvedValue(assertionUser)
    testEnvironment.spies.userService
      .spyFor('find')
      .mockResolvedValue(existingUser)

    const response = await request(buildApp())
      .post('/saml/acs')
      .type('form')
      .send({ SAMLResponse: createSamlResponse(idp.entity_id) })

    expect(response.status).toBe(302)
    expect(response.headers.location).toContain(
      encodeURIComponent('Access denied.')
    )
    expect(
      testEnvironment.spies.dataService.spyFor('createDocument')
    ).not.toHaveBeenCalled()
  })

  it('does not create a new SAML user with the no-access role', async () => {
    const idp = {
      ...createFixture(SamlIdentityProviderSchema),
      entity_id: 'https://idp.example.com/new-no-access-user',
      enabled: true,
      role_overrides_enabled: true,
      profiles: [],
      default_role_id: 'role_no_access'
    } satisfies SamlIdentityProvider
    const assertionUser = {
      nameId: loginEmail,
      email: loginEmail,
      attributes: {},
      groups: []
    } satisfies Awaited<
      ReturnType<typeof testEnvironment.samlService.validateAssertion>
    >

    testEnvironment.spies.samlConfigurationService
      .spyFor('listIdentityProviders')
      .mockResolvedValue([idp])
    testEnvironment.spies.samlService
      .spyFor('validateAssertion')
      .mockResolvedValue(assertionUser)
    testEnvironment.spies.userService.spyFor('find').mockResolvedValue(null)
    testEnvironment.spies.authHelperService
      .spyFor('isSignupAllowed')
      .mockResolvedValue(true)
    testEnvironment.spies.authHelperService
      .spyFor('isActivateNewAllowed')
      .mockResolvedValue(true)

    const response = await request(buildApp())
      .post('/saml/acs')
      .type('form')
      .send({ SAMLResponse: createSamlResponse(idp.entity_id) })

    expect(response.status).toBe(302)
    expect(response.headers.location).toContain(
      encodeURIComponent('Access denied.')
    )
    expect(
      testEnvironment.spies.userService.spyFor('createOrUpdate')
    ).not.toHaveBeenCalled()
  })

  it('creates an inactive SAML user without creating a session', async () => {
    const idp = {
      ...createFixture(SamlIdentityProviderSchema),
      entity_id: 'https://idp.example.com/new-inactive-user',
      enabled: true,
      role_overrides_enabled: true,
      profiles: [],
      default_role_id: 'role_viewer'
    } satisfies SamlIdentityProvider
    const assertionUser = {
      nameId: loginEmail,
      email: loginEmail,
      attributes: {},
      groups: []
    } satisfies Awaited<
      ReturnType<typeof testEnvironment.samlService.validateAssertion>
    >

    testEnvironment.spies.samlConfigurationService
      .spyFor('listIdentityProviders')
      .mockResolvedValue([idp])
    testEnvironment.spies.samlService
      .spyFor('validateAssertion')
      .mockResolvedValue(assertionUser)
    testEnvironment.spies.userService.spyFor('find').mockResolvedValue(null)
    testEnvironment.spies.authHelperService
      .spyFor('isSignupAllowed')
      .mockResolvedValue(true)
    testEnvironment.spies.authHelperService
      .spyFor('isActivateNewAllowed')
      .mockResolvedValue(false)
    testEnvironment.spies.userService
      .spyFor('createOrUpdate')
      .mockResolvedValue(
        createFixture(
          CommonDomain.validators.ServiceAiDataCreateOrUpdateResponseSchema
        )
      )

    const response = await request(buildApp())
      .post('/saml/acs')
      .type('form')
      .send({ SAMLResponse: createSamlResponse(idp.entity_id) })

    expect(response.status).toBe(302)
    expect(response.headers.location).toContain(
      encodeURIComponent(
        'Account activation is currently disabled. Please contact your administrator.'
      )
    )
    expect(
      testEnvironment.spies.userService.spyFor('createOrUpdate')
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        user: expect.objectContaining({ active: false })
      })
    )
    expect(
      testEnvironment.spies.dataService.spyFor('createDocument')
    ).not.toHaveBeenCalled()
  })
})
