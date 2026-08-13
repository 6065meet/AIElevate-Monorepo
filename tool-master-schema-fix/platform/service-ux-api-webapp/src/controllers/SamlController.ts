import { randomUUID } from 'node:crypto'
import type { Request, Response } from 'express'
import {
  getExceptionMessage,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { updateLastLogin } from '@/src/lib/routes-helper-functions'
import { SamlRequestCache } from '@/src/services/SamlService'
import {
  type SamlIdentityProvider,
  type SamlTestConfig,
  SamlTestIdSchema,
  type SamlTestStartResponse,
  type SamlTestStatusResponse
} from '@/src/types/saml'

const SAML_TEST_RELAY_STATE_PREFIX = 'saml-test:'
const SAML_TEST_TTL_MILLISECONDS = 10 * 60 * 1000
const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'prototype', 'constructor'])
const DEFAULT_SAML_ROLE_ID =
  UserDomain.validators.UserRoleEnumSchema.parse('role_viewer')

/**
 * Controller for public SAML authentication flows:
 * SP-initiated login, ACS (assertion consumption), and metadata.
 */
export class SamlController extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * SP-initiated SSO entry point.
   * Redirects the browser to the appropriate IdP's SSO URL.
   */
  async initiateLogin(req: Request, res: Response): Promise<void> {
    const idpId = this._getStringValue(req.query.idp)
    const relayState = this._getStringValue(req.query.relayState)

    try {
      const idps =
        await this.environment.samlConfigurationService.listIdentityProviders()
      const enabledIdps = idps.filter(idp => idp.enabled)

      if (enabledIdps.length === 0) {
        throw new ValidationError(
          'SAML authentication is not configured. Please contact your administrator.'
        )
      }

      const idp = idpId
        ? enabledIdps.find(i => i.id === idpId)
        : enabledIdps.length === 1
          ? enabledIdps[0]
          : null

      if (!idp) {
        // Multiple IdPs and no specific one requested — would render an IdP picker page.
        // For now, throw an error indicating the need to specify an IdP.
        throw new ValidationError(
          'Multiple identity providers are configured. Please specify an IdP.'
        )
      }

      const redirectUrl =
        await this.environment.samlService.buildLoginRedirectUrl(
          idp,
          relayState,
          '/saml/acs',
          this._getSamlRequestCache(req)
        )

      res.redirect(redirectUrl)
    } catch (error) {
      this._handleAuthError(req, res, error, 'SAML login initiation failed')
    }
  }

  /**
   * Assertion Consumer Service.
   * Receives the SAML assertion from the IdP, validates it, and creates a session.
   */
  async handleAcs(req: Request, res: Response): Promise<void> {
    const samlResponse = this._getStringValue(req.body?.SAMLResponse)
    const relayState = this._getStringValue(req.body?.RelayState)

    if (!samlResponse) {
      res.status(400).send('Missing SAMLResponse')
      return
    }

    try {
      // Resolve the IdP before validating so one-time AuthnRequest state is consumed once.
      const idps =
        await this.environment.samlConfigurationService.listIdentityProviders()
      const enabledIdps = idps.filter(idp => idp.enabled)

      if (enabledIdps.length === 0) {
        throw new ValidationError('No SAML identity providers are enabled.')
      }

      const assertionIssuer =
        this.environment.samlService.getAssertionIssuer(samlResponse)
      const matchedIdp = enabledIdps.find(
        idp => idp.entity_id === assertionIssuer
      )

      if (!matchedIdp) {
        throw new ValidationError(
          'SAML assertion issuer does not match an enabled identity provider.'
        )
      }

      const assertionUser =
        await this.environment.samlService.validateAssertion(
          matchedIdp,
          samlResponse,
          '/saml/acs',
          this._getSamlRequestCache(req)
        )

      // Resolve the user's role from SAML groups
      const roleId = await this._resolveRole(matchedIdp, assertionUser.groups)

      // Create or find the user, then establish a session
      await this._establishSession(req, assertionUser.email, roleId)

      const redirectUrl =
        this._getSafeRelayStateRedirect(relayState) ??
        this.appConfig.clientWebappRedirectUrl
      res.redirect(redirectUrl)
    } catch (error) {
      this._handleAuthError(req, res, error, 'SAML assertion validation failed')
    }
  }

  /**
   * Starts a SAML connection test with an unsaved IdP config.
   * Stores the config in session, generates an AuthnRequest redirect URL.
   */
  async startTestAuth(
    config: SamlTestConfig,
    req: Request
  ): Promise<SamlTestStartResponse> {
    this._removeExpiredSamlTests(req)

    const testId = randomUUID()
    const transactions = this._getSamlTestTransactions(req)
    transactions[testId] = {
      config,
      expiresAt: Date.now() + SAML_TEST_TTL_MILLISECONDS,
      result: { status: 'pending' }
    }

    // Build a minimal IdP-like object from the test config
    const testIdp = {
      id: '__test__',
      name: 'Test Connection',
      entity_id: config.entity_id,
      sso_url: config.sso_url,
      slo_url: config.slo_url ?? undefined,
      certificate: config.certificate,
      ca_certificate: undefined,
      enabled: true,
      role_overrides_enabled: false,
      profiles: [],
      default_role_id: undefined,
      // eslint-disable-next-line @typescript-eslint/naming-convention
      created_at: new Date().toISOString(),
      // eslint-disable-next-line @typescript-eslint/naming-convention
      updated_at: new Date().toISOString()
    }

    const redirectUrl =
      await this.environment.samlService.buildLoginRedirectUrl(
        testIdp,
        `${SAML_TEST_RELAY_STATE_PREFIX}${testId}`,
        '/saml/test/acs',
        this._getSamlRequestCache(req)
      )

    return { redirectUrl, testId }
  }

  /**
   * Handles the SAML assertion callback during a connection test.
   * Validates against the pending config stored in session (not a persisted IdP).
   */
  async handleTestAcs(req: Request, res: Response): Promise<void> {
    try {
      const samlResponse = this._getStringValue(req.body?.SAMLResponse)
      const testId = this._getSamlTestId(req.body?.RelayState)
      const transaction = testId
        ? this._getSamlTestTransactions(req)[testId]
        : undefined

      if (!samlResponse) throw new ValidationError('Missing SAMLResponse')
      if (!transaction || transaction.expiresAt <= Date.now()) {
        throw new ValidationError(
          'SAML connection test has expired. Please try again.'
        )
      }

      const { config } = transaction

      // Build a minimal IdP-like object from the test config
      const testIdp = {
        id: '__test__',
        name: 'Test Connection',
        entity_id: config.entity_id,
        sso_url: config.sso_url,
        slo_url: config.slo_url ?? undefined,
        certificate: config.certificate,
        ca_certificate: undefined,
        enabled: true,
        role_overrides_enabled: false,
        profiles: [],
        default_role_id: undefined,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        created_at: new Date().toISOString(),
        // eslint-disable-next-line @typescript-eslint/naming-convention
        updated_at: new Date().toISOString()
      }

      const assertionUser =
        await this.environment.samlService.validateAssertion(
          testIdp,
          samlResponse,
          '/saml/test/acs',
          this._getSamlRequestCache(req)
        )

      transaction.result = {
        status: 'success',
        loginEmail: assertionUser.email
      }

      res.redirect(this._testResultUrl('success'))
    } catch (error) {
      const testId = this._getSamlTestId(req.body?.RelayState)
      const transaction = testId
        ? this._getSamlTestTransactions(req)[testId]
        : undefined
      const message =
        error instanceof ValidationError
          ? error.message
          : 'SAML assertion validation failed'

      if (transaction) transaction.result = { status: 'error', message }

      this.logger.error({
        message: 'SAML connection test assertion validation failed',
        error: getExceptionMessage(error)
      })

      res.redirect(this._testResultUrl('error'))
    }
  }

  /**
   * Returns the current result for a SAML connection test.
   */
  getTestStatus(req: Request, testId: string): SamlTestStatusResponse {
    this._removeExpiredSamlTests(req)
    const transaction = this._getSamlTestTransactions(req)[testId]

    if (!transaction) {
      return {
        status: 'error',
        message: 'SAML connection test has expired. Please try again.'
      }
    }

    return transaction.result
  }

  /**
   * Removes a completed SAML connection test result.
   */
  clearTestResult(req: Request, testId: string): void {
    delete this._getSamlTestTransactions(req)[testId]
  }

  /**
   * Serves the SP metadata XML for IdP auto-configuration.
   */
  async serveMetadata(_req: Request, res: Response): Promise<void> {
    try {
      const metadata = await this.environment.samlService.generateSpMetadata()

      res.setHeader('Content-Type', 'application/xml')
      res.send(metadata)
    } catch (error) {
      this.logger.error({
        message: 'Failed to generate SP metadata',
        error: getExceptionMessage(error)
      })
      res.status(500).send('Failed to generate SP metadata')
    }
  }

  /**
   * Private Implementation
   */

  /**
   * Builds the test result URL that the popup is redirected to after the test.
   */
  private _testResultUrl(result: 'success' | 'error'): string {
    return `${this.appConfig.clientWebappBaseUrl}/saml/test-result?status=${result}`
  }

  /**
   * Checks that RelayState is an application-local path before redirecting.
   */
  private _isSafeRelativeRedirectPath(
    redirectPath: unknown
  ): redirectPath is string {
    if (
      typeof redirectPath !== 'string' ||
      !redirectPath.startsWith('/') ||
      redirectPath.startsWith('//')
    ) {
      return false
    }

    let decodedPath = redirectPath

    while (true) {
      if (
        decodedPath.startsWith('//') ||
        this._hasUnsafeRedirectCharacters(decodedPath)
      ) {
        return false
      }

      try {
        const nextDecodedPath = decodeURIComponent(decodedPath)

        if (nextDecodedPath === decodedPath) {
          return true
        }

        decodedPath = nextDecodedPath
      } catch {
        return false
      }
    }
  }

  /**
   * Builds an application-local redirect URL from a validated RelayState.
   */
  private _getSafeRelayStateRedirect(relayState: unknown): string | undefined {
    if (!this._isSafeRelativeRedirectPath(relayState)) return undefined

    try {
      const baseUrl = new URL(this.appConfig.clientWebappRedirectUrl)
      const candidateUrl = new URL(relayState, baseUrl)

      if (candidateUrl.origin !== baseUrl.origin) return undefined

      return `${candidateUrl.pathname}${candidateUrl.search}${candidateUrl.hash}`
    } catch {
      return undefined
    }
  }

  private _hasUnsafeRedirectCharacters(redirectPath: string): boolean {
    for (const character of redirectPath) {
      const characterCode = character.charCodeAt(0)

      if (
        character === '\\' ||
        characterCode <= 0x1f ||
        characterCode === 0x7f
      ) {
        return true
      }
    }

    return false
  }

  private _getSamlTestId(relayState: unknown): string | undefined {
    if (
      typeof relayState !== 'string' ||
      !relayState.startsWith(SAML_TEST_RELAY_STATE_PREFIX)
    ) {
      return undefined
    }

    const testId = relayState.slice(SAML_TEST_RELAY_STATE_PREFIX.length)

    if (UNSAFE_OBJECT_KEYS.has(testId)) return undefined

    const result = SamlTestIdSchema.shape.testId.safeParse(testId)
    return result.success ? result.data : undefined
  }

  private _getStringValue(value: unknown): string | undefined {
    return typeof value === 'string' ? value : undefined
  }

  private _getSamlTestTransactions(
    req: Request
  ): NonNullable<typeof req.session.samlTestTransactions> {
    req.session.samlTestTransactions ??= {}
    return req.session.samlTestTransactions
  }

  private _getSamlRequestCache(req: Request): SamlRequestCache {
    req.session.samlRequestCache ??= {}
    return new SamlRequestCache(req.session.samlRequestCache)
  }

  private _removeExpiredSamlTests(req: Request): void {
    const now = Date.now()
    const transactions = this._getSamlTestTransactions(req)

    for (const [testId, transaction] of Object.entries(transactions)) {
      if (transaction.expiresAt <= now) delete transactions[testId]
    }
  }

  /**
   * Resolves the user's role from SAML group memberships.
   * Checks IdP-level overrides first, falls back to tenant defaults.
   */
  private async _resolveRole(
    idp: SamlIdentityProvider,
    groups: string[]
  ): Promise<string> {
    let profiles =
      idp.role_overrides_enabled && idp.profiles ? idp.profiles : []
    let defaultRoleId = idp.role_overrides_enabled
      ? idp.default_role_id
      : undefined

    if (!idp.role_overrides_enabled) {
      try {
        const tenantConfig =
          await this.environment.samlConfigurationService.getConfiguration()
        profiles = tenantConfig.profiles
        defaultRoleId = tenantConfig.default_role_id
      } catch (error) {
        this.logger.warn({
          message: 'Failed to load tenant SAML role mappings; using fallback',
          error: getExceptionMessage(error)
        })
      }
    }

    // Try to match a group to a role
    for (const profile of profiles) {
      if (
        groups.some(g => g.toLowerCase() === profile.group_name.toLowerCase())
      ) {
        return profile.role_id
      }
    }

    // Fall back to the IdP's default or the tenant default
    return defaultRoleId ?? DEFAULT_SAML_ROLE_ID
  }

  /**
   * Establishes an authenticated session for a SAML user.
   * Looks up the user by email, creates if needed (when signup is enabled),
   * and logs them in.
   */
  private async _establishSession(
    req: Request,
    email: string,
    roleId: string
  ): Promise<void> {
    const normalizedEmail = email.toLowerCase()

    const existingUser =
      await this.environment.userService.find(normalizedEmail)

    if (existingUser) {
      if (existingUser.user.active === false) {
        throw new ValidationError(
          'Account activation is currently disabled. Please contact your administrator.'
        )
      }

      if (existingUser.user.roles.includes('role_no_access')) {
        throw new ValidationError('Access denied.')
      }

      const currentAuthTypes = existingUser.user.authTypes ?? []
      const hasSaml = currentAuthTypes.includes('SAML')
      const updatedAuthTypes = hasSaml
        ? currentAuthTypes
        : [...currentAuthTypes, 'SAML' as const]

      if (!hasSaml) {
        const updateData = {
          user: {
            email: existingUser.user.email,
            name: existingUser.user.name,
            active: existingUser.user.active,
            createdAt: existingUser.user.createdAt,
            roles: existingUser.user.roles,
            groups: existingUser.user.groups,
            authTypes: updatedAuthTypes
          }
        } satisfies UserDomain.UserCreateRequest

        await this.environment.userService.createOrUpdate(updateData)
      }

      const sessionUser: Express.User = {
        email: normalizedEmail,
        user: {
          name: existingUser.user.name,
          email: existingUser.user.email,
          active: existingUser.user.active,
          createdAt: existingUser.user.createdAt,
          authTypes: updatedAuthTypes,
          roles: existingUser.user.roles,
          groups: existingUser.user.groups
        }
      }

      await this._logInAndTrack(req, sessionUser, normalizedEmail)
      return
    }

    const signupAllowed =
      await this.environment.authHelperService.isSignupAllowed('saml')

    if (!signupAllowed) {
      throw new ValidationError(
        'SAML signup is disabled. Please contact your administrator.'
      )
    }

    const activateAllowed =
      await this.environment.authHelperService.isActivateNewAllowed(
        'saml',
        normalizedEmail
      )

    const now = new Date().toISOString()
    const defaultRoleId = UserDomain.validators.UserRoleEnumSchema.parse(
      roleId || DEFAULT_SAML_ROLE_ID
    )

    if (defaultRoleId === 'role_no_access') {
      throw new ValidationError('Access denied.')
    }

    const userData = {
      user: {
        name: email,
        email: normalizedEmail,
        active: activateAllowed,
        createdAt: now,
        authTypes: ['SAML'],
        roles: [defaultRoleId],
        groups: []
      }
    } satisfies UserDomain.UserCreateRequest

    await this.environment.userService.createOrUpdate(userData)

    if (!activateAllowed) {
      throw new ValidationError(
        'Account activation is currently disabled. Please contact your administrator.'
      )
    }

    const sessionUser: Express.User = {
      email: normalizedEmail,
      user: {
        name: email,
        email: normalizedEmail,
        active: activateAllowed,
        createdAt: now,
        authTypes: ['SAML'],
        roles: [defaultRoleId],
        groups: []
      }
    }

    await this._logInAndTrack(req, sessionUser, normalizedEmail)
  }

  private async _logInAndTrack(
    req: Request,
    user: Express.User,
    email: string
  ): Promise<void> {
    await this._logIn(req, user)
    await updateLastLogin(this.environment, email, {
      requestId: req.get('x-request-id'),
      authMethod: 'SAML'
    })
  }

  /**
   * Wraps req.logIn in a promise.
   */
  private _logIn(req: Request, user: Express.User): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      req.logIn(user, err => {
        if (err) {
          reject(err)
        } else {
          resolve()
        }
      })
    })
  }

  /**
   * Handles errors in auth flow endpoints and redirects with error info.
   */
  private _handleAuthError(
    req: Request,
    res: Response,
    error: unknown,
    context: string
  ): void {
    const errorMessage =
      error instanceof ValidationError
        ? error.message
        : 'An unexpected authentication error occurred.'

    this.logger.error({
      message: context,
      error: getExceptionMessage(error)
    })

    // For SAML flow errors, redirect to the client app with error info
    const redirectUrl = `${this.appConfig.clientWebappRedirectUrl}?error=${encodeURIComponent(errorMessage)}`
    res.redirect(redirectUrl)
  }
}
