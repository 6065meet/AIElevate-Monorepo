import { createPublicKey, generateKeyPairSync } from 'node:crypto'
import {
  type CacheItem,
  type CacheProvider,
  generateServiceProviderMetadata,
  type Profile,
  SAML,
  type SamlConfig,
  ValidateInResponseTo
} from '@node-saml/node-saml'
import { AkvKey } from '@/library-common-resources/constants'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { SamlIdentityProvider as SamlIdpConfig } from '@/src/types/saml'

/**
 * Core SAML operations: building AuthnRequests, validating assertions,
 * and generating SP metadata.
 *
 * Wraps Node-SAML while keeping tenant configuration outside the library.
 */
export class SamlService extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * Builds a SAML AuthnRequest (SAMLRequest) for SP-initiated SSO.
   * Returns the redirect URL with SAMLRequest parameter appended.
   */
  async buildLoginRedirectUrl(
    idp: SamlIdpConfig,
    relayState?: string,
    acsPath = '/saml/acs',
    requestCache = new SamlRequestCache()
  ): Promise<string> {
    const authConfig = await this._getSamlAuthConfig()
    const saml = this._createSamlClient(authConfig, idp, acsPath, requestCache)

    try {
      return await saml.getAuthorizeUrlAsync(relayState ?? '', undefined, {})
    } catch (error) {
      this.logger.error({
        message: 'Failed to build SAML login request',
        error: getExceptionMessage(error)
      })
      throw error
    }
  }

  /**
   * Extracts the issuer from an encoded SAML response to select its configured IdP.
   * The result is not trusted until the assertion is subsequently validated.
   */
  getAssertionIssuer(samlResponse: string): string {
    const xml = Buffer.from(samlResponse, 'base64').toString('utf8')
    const issuerMatch = xml.match(
      /<(?:[A-Za-z_][\w.-]*:)?Issuer\b[^>]*>([^<]+)<\/(?:[A-Za-z_][\w.-]*:)?Issuer>/i
    )
    const issuer = issuerMatch?.[1]?.trim()

    if (!issuer) {
      throw new Error('SAML response does not contain an issuer')
    }

    return issuer
  }

  /**
   * Validates a SAML assertion from an IdP POST to the ACS endpoint.
   * Returns the parsed user identity from the assertion.
   */
  async validateAssertion(
    idp: SamlIdpConfig,
    samlResponse: string,
    acsPath = '/saml/acs',
    requestCache = new SamlRequestCache()
  ): Promise<SamlAssertionUser> {
    const authConfig = await this._getSamlAuthConfig()
    const saml = this._createSamlClient(authConfig, idp, acsPath, requestCache)

    try {
      const { profile, loggedOut } = await saml.validatePostResponseAsync({
        SAMLResponse: samlResponse
      })

      if (!profile || loggedOut) {
        throw new Error('SAML response did not contain a login assertion')
      }

      if (profile.issuer !== idp.entity_id) {
        throw new Error(
          'SAML assertion issuer does not match the identity provider'
        )
      }

      const nameId = profile.nameID ?? ''
      const attributes = this._extractAttributes(profile)
      const email =
        this._firstString(
          profile.email,
          profile.mail,
          attributes.email,
          attributes.mail,
          attributes[
            'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'
          ],
          attributes[
            'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'
          ]
        ) ?? nameId

      return {
        nameId,
        email,
        attributes,
        groups: this._extractGroups(attributes)
      }
    } catch (error) {
      this.logger.error({
        message: 'SAML assertion validation failed',
        error: getExceptionMessage(error)
      })
      throw error
    }
  }

  /**
   * Generates the SP metadata XML for IdP auto-configuration.
   */
  async generateSpMetadata(): Promise<string> {
    const authConfig = await this._getSamlAuthConfig()
    const issuer = this._getSpEntityId(authConfig)
    const signingOptions =
      authConfig.sign_outgoing_requests &&
      authConfig.sp_private_key &&
      authConfig.sp_public_certificate
        ? {
            privateKey: authConfig.sp_private_key,
            publicCerts: authConfig.sp_public_certificate
          }
        : {}

    return generateServiceProviderMetadata({
      issuer,
      callbackUrl: this._buildServerUrl('/saml/acs'),
      identifierFormat: null,
      wantAssertionsSigned: true,
      signatureAlgorithm: 'sha256',
      ...signingOptions
    })
  }

  /**
   * Ensures an SP key pair exists for the tenant.
   * Generates one if not already stored in AKV. Returns the public cert.
   */
  async ensureSpKeyPair(): Promise<string> {
    try {
      const existing = await this.environment.dataService.getKeyValue(
        AkvKey.SamlSpPrivateKey
      )

      if (existing.value) {
        return createPublicKey(existing.value)
          .export({ type: 'spki', format: 'pem' })
          .toString()
      }
    } catch {
      // Key doesn't exist — generate new pair
    }

    const { publicKey, privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
    })

    await this.environment.dataService.setKeyValue(
      AkvKey.SamlSpPrivateKey,
      privateKey
    )

    this.logger.info({ message: 'Generated new SAML SP key pair' })

    return publicKey
  }

  /**
   * Retrieves the SP private key from AKV.
   */
  async getSpPrivateKey(): Promise<string | null> {
    try {
      const response = await this.environment.dataService.getKeyValue(
        AkvKey.SamlSpPrivateKey
      )
      return response.value ?? null
    } catch {
      return null
    }
  }

  /**
   * Private Implementation
   */

  /**
   * Creates a Node-SAML client from the tenant's SP and IdP settings.
   */
  private _createSamlClient(
    authConfig: SamlSpAuthConfig,
    idp: SamlIdpConfig,
    acsPath = '/saml/acs',
    requestCache = new SamlRequestCache()
  ): SAML {
    const entityId = this._getSpEntityId(authConfig)
    const options: SamlConfig = {
      issuer: entityId,
      audience: entityId,
      callbackUrl: this._buildServerUrl(acsPath),
      entryPoint: idp.sso_url,
      idpCert: idp.certificate,
      logoutUrl: idp.slo_url ?? idp.sso_url,
      signatureAlgorithm: 'sha256',
      identifierFormat: null,
      disableRequestedAuthnContext: true,
      acceptedClockSkewMs: 120_000,
      maxAssertionAgeMs: 600_000,
      validateInResponseTo: ValidateInResponseTo.always,
      requestIdExpirationPeriodMs: SamlRequestCache.EXPIRATION_MS,
      cacheProvider: requestCache,
      wantAssertionsSigned: true,
      wantAuthnResponseSigned: false
    }

    if (authConfig.sign_outgoing_requests && authConfig.sp_private_key) {
      options.privateKey = authConfig.sp_private_key
    }

    return new SAML(options)
  }

  /**
   * Extracts group names from SAML assertion attributes.
   * SAML groups can be sent as a single attribute with multiple values
   * or as multiple attributes.
   */
  private _extractGroups(attributes: Record<string, unknown>): string[] {
    const groupAttr =
      attributes.groups ??
      attributes[
        'http://schemas.microsoft.com/ws/2008/06/identity/claims/groups'
      ] ??
      attributes['http://schemas.xmlsoap.org/claims/Group'] ??
      attributes.memberOf

    if (!groupAttr) {
      return []
    }

    if (Array.isArray(groupAttr)) {
      return groupAttr.map(item => String(item))
    }

    return [String(groupAttr)]
  }

  /**
   * Removes Node-SAML's protocol fields from the assertion attributes.
   */
  private _extractAttributes(profile: Profile): Record<string, unknown> {
    const reservedKeys = new Set([
      'issuer',
      'sessionIndex',
      'nameID',
      'nameIDFormat',
      'nameQualifier',
      'spNameQualifier',
      'ID',
      'getAssertionXml',
      'getAssertion',
      'getSamlResponseXml'
    ])

    return Object.fromEntries(
      Object.entries(profile).filter(
        ([key, value]) => !reservedKeys.has(key) && typeof value !== 'function'
      )
    )
  }

  /**
   * Returns the first non-empty string from scalar or array claim values.
   */
  private _firstString(...values: unknown[]): string | undefined {
    for (const value of values) {
      if (typeof value === 'string' && value.length > 0) {
        return value
      }

      if (Array.isArray(value)) {
        const firstValue = value.find(
          item => typeof item === 'string' && item.length > 0
        )
        if (typeof firstValue === 'string') {
          return firstValue
        }
      }
    }

    return undefined
  }

  /**
   * Pulls the SAML auth config from the environment (lazy, not cached).
   */
  private async _getSamlAuthConfig(): Promise<SamlSpAuthConfig> {
    try {
      const result = await this.environment.dataService.getDocument(
        this.appConfigEntity.getEsIndex('authentication_configurations'),
        'saml'
      )
      const doc = this._flattenDoc(result)
      const spPrivateKey = await this.getSpPrivateKey()

      return {
        sp_entity_id:
          typeof doc.sp_entity_id === 'string' ? doc.sp_entity_id : undefined,
        sp_public_certificate:
          typeof doc.sp_public_certificate === 'string'
            ? doc.sp_public_certificate
            : null,
        sp_private_key: spPrivateKey,
        sign_outgoing_requests: Boolean(doc.sign_outgoing_requests)
      }
    } catch (error) {
      this.logger.warn({
        message: 'Falling back to default SAML SP configuration',
        error: getExceptionMessage(error)
      })

      return {}
    }
  }

  /**
   * Flattens a document returned from the data service (handles `properties` nesting).
   */
  private _flattenDoc(doc: Record<string, unknown>): Record<string, unknown> {
    const properties = doc.properties

    if (
      properties &&
      typeof properties === 'object' &&
      !Array.isArray(properties) &&
      Object.keys(properties).length > 0
    ) {
      const { properties: _, ...rest } = doc
      return { ...rest, ...properties }
    }

    return doc
  }

  /**
   * Derives a tenant slug from the app base URL.
   */
  private _getTenantSlug(): string {
    try {
      const url = new URL(this.appConfig.appBaseUrl)
      const host = url.hostname
      const parts = host.split('.')
      return parts[0] ?? 'default'
    } catch {
      return 'default'
    }
  }

  private _getSpEntityId(authConfig: SamlSpAuthConfig): string {
    return (
      authConfig.sp_entity_id || `revenue-recovery-${this._getTenantSlug()}`
    )
  }

  /**
   * Builds a full server URL for SAML endpoints.
   */
  private _buildServerUrl(path: string): string {
    const baseUrl = this.appConfig.appBaseUrl.replace(/\/$/, '')
    return `${baseUrl}${path}`
  }
}

/**
 * Stores short-lived SAML request IDs for InResponseTo validation.
 */
export class SamlRequestCache implements CacheProvider {
  static readonly EXPIRATION_MS = 10 * 60 * 1000

  private readonly _entries: Record<string, CacheItem>

  constructor(entries: Record<string, CacheItem> = {}) {
    this._entries = entries
  }

  /**
   * Public API Methods
   */

  /**
   * Stores an AuthnRequest ID for later response correlation.
   */
  async saveAsync(key: string, value: string): Promise<CacheItem | null> {
    this._prune()

    if (this._entries[key]) {
      return null
    }

    const item = { value, createdAt: Date.now() }
    this._entries[key] = item

    return item
  }

  /**
   * Retrieves a non-expired AuthnRequest ID.
   */
  async getAsync(key: string): Promise<string | null> {
    this._prune()

    return this._entries[key]?.value ?? null
  }

  /**
   * Removes an AuthnRequest ID after validation.
   */
  async removeAsync(key: string | null): Promise<string | null> {
    if (!key || !this._entries[key]) {
      return null
    }

    delete this._entries[key]

    return key
  }

  /**
   * Private Implementation
   */

  /**
   * Removes request IDs older than the response validation window.
   */
  private _prune(): void {
    const oldestValidTimestamp = Date.now() - SamlRequestCache.EXPIRATION_MS

    for (const [key, item] of Object.entries(this._entries)) {
      if (item.createdAt <= oldestValidTimestamp) {
        delete this._entries[key]
      }
    }
  }
}

/** User identity extracted from a validated SAML assertion. */
export interface SamlAssertionUser {
  nameId: string
  email: string
  attributes: Record<string, unknown>
  groups: string[]
}

interface SamlSpAuthConfig {
  sp_entity_id?: string
  sp_public_certificate?: string | null
  sp_private_key?: string | null
  sign_outgoing_requests?: boolean | null
}
