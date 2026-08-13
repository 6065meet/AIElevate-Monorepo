import { randomUUID } from 'node:crypto'
import { lookup } from 'node:dns/promises'
import { request as httpsRequest } from 'node:https'
import { isIP } from 'node:net'
import type { XmlJsObject } from '@node-saml/node-saml/lib/types'
import { parseXml2JsFromString } from '@node-saml/node-saml/lib/xml'
import {
  getExceptionMessage,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { Schemas } from '@/library-common-resources/schemas'
import { DEFAULT_SAML_CONFIG } from '@/src/constants/AuthConfigs'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type {
  CreateIdentityProviderPayload,
  ImportMetadataFilePayload,
  ImportMetadataResult,
  ImportMetadataUrlPayload,
  SamlConfiguration,
  SamlIdentityProvider,
  UpdateIdentityProviderPayload,
  UpdateSpConfigurationPayload
} from '@/src/types/saml'

const MAX_METADATA_BYTES = 1_000_000
const METADATA_REQUEST_TIMEOUT_MILLISECONDS = 15_000

/**
 * CRUD operations for SAML identity providers and SP-level configuration.
 * Follows the same pattern as AuthHelperService for Entra/MagicLink.
 */
export class SamlConfigurationService extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * Returns the full SAML configuration: SP settings (from auth config) + all IdPs.
   */
  async getConfiguration(
    requestId?: string,
    userId?: string
  ): Promise<SamlConfiguration> {
    const authConfig = await this._getOrCreateSamlAuthConfig(requestId, userId)

    const idps = await this.listIdentityProviders(requestId, userId)

    return {
      active: authConfig.active,
      signup_enabled: authConfig.signup_enabled,
      activate_new_account: authConfig.activate_new_account ?? false,
      auto_login: authConfig.auto_login ?? false,
      name: authConfig.name,
      sortId: authConfig.sortId,
      profiles: authConfig.profiles ?? [],
      default_role_id: authConfig.default_role_id ?? 'role_viewer',
      sign_outgoing_requests: authConfig.sign_outgoing_requests ?? false,
      sp_entity_id: authConfig.sp_entity_id ?? '',
      sp_public_certificate: authConfig.sp_public_certificate ?? null,
      server_url: this._buildServerUrl('/saml/login'),
      acs_url: this._buildServerUrl('/saml/acs'),
      metadata_url: this._buildServerUrl('/saml/metadata'),
      identity_providers: idps
    }
  }

  /**
   * Updates SAML-specific SP settings on the auth config doc.
   */
  async updateSpConfiguration(
    payload: UpdateSpConfigurationPayload,
    requestId?: string,
    userId?: string
  ): Promise<void> {
    const existing = await this._getOrCreateSamlAuthConfig(requestId, userId)
    const spPublicCertificate =
      payload.sign_outgoing_requests === true
        ? await this.environment.samlService.ensureSpKeyPair()
        : existing.sp_public_certificate
    const updated = {
      ...existing,
      ...payload,
      id: 'saml',
      name: existing.name ?? DEFAULT_SAML_CONFIG.name,
      description: existing.description ?? DEFAULT_SAML_CONFIG.description,
      active: payload.active ?? existing.active ?? DEFAULT_SAML_CONFIG.active,
      type: existing.type ?? DEFAULT_SAML_CONFIG.type,
      protocol: existing.protocol ?? DEFAULT_SAML_CONFIG.protocol,
      sortId: existing.sortId ?? DEFAULT_SAML_CONFIG.sortId,
      signup_enabled:
        payload.signup_enabled ??
        existing.signup_enabled ??
        DEFAULT_SAML_CONFIG.signup_enabled,
      auto_login:
        payload.auto_login ??
        existing.auto_login ??
        DEFAULT_SAML_CONFIG.auto_login,
      activate_new_account:
        payload.activate_new_account ??
        existing.activate_new_account ??
        DEFAULT_SAML_CONFIG.activate_new_account,
      profiles: payload.profiles ?? existing.profiles ?? [],
      default_role_id:
        payload.default_role_id ??
        existing.default_role_id ??
        DEFAULT_SAML_CONFIG.default_role_id,
      sign_outgoing_requests:
        payload.sign_outgoing_requests ??
        existing.sign_outgoing_requests ??
        DEFAULT_SAML_CONFIG.sign_outgoing_requests,
      sp_entity_id: payload.sp_entity_id ?? existing.sp_entity_id ?? '',
      sp_public_certificate: spPublicCertificate
    }

    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('authentication_configurations'),
      'saml',
      updated,
      requestId,
      userId
    )

    this.logger.info({
      message: 'Updated SAML SP configuration',
      requestId,
      userId
    })
  }

  /**
   * Lists all identity providers for the tenant.
   */
  async listIdentityProviders(
    requestId?: string,
    userId?: string
  ): Promise<SamlIdentityProvider[]> {
    try {
      const result = await this.environment.dataService.getDocuments(
        this.appConfigEntity.getEsIndex('saml_identity_providers'),
        undefined,
        requestId,
        userId
      )

      const docs = result.docs ?? []

      return docs.map((doc: Record<string, unknown>) =>
        Schemas.validators.samlIdentityProvider.parse(this._flattenDoc(doc))
      )
    } catch (error: unknown) {
      const errMsg = getExceptionMessage(error)

      this.logger.error({
        message: 'Failed to list SAML identity providers',
        requestId,
        userId,
        error: errMsg
      })

      throw error
    }
  }

  /**
   * Gets a single identity provider by ID.
   */
  async getIdentityProvider(
    id: string,
    requestId?: string,
    userId?: string
  ): Promise<SamlIdentityProvider> {
    const result = await this.environment.dataService.getDocument(
      this.appConfigEntity.getEsIndex('saml_identity_providers'),
      id,
      requestId,
      userId
    )

    return Schemas.validators.samlIdentityProvider.parse(
      this._flattenDoc(result)
    )
  }

  /**
   * Creates a new identity provider.
   */
  async createIdentityProvider(
    payload: CreateIdentityProviderPayload,
    requestId?: string,
    userId?: string
  ): Promise<SamlIdentityProvider> {
    const now = new Date().toISOString()
    const id = randomUUID()

    const doc: SamlIdentityProvider = {
      id,
      name: payload.name,
      enabled: payload.enabled ?? true,
      entity_id: payload.entity_id,
      sso_url: payload.sso_url,
      slo_url: payload.slo_url ?? undefined,
      certificate: payload.certificate,
      certificate_expires_at: payload.certificate_expires_at ?? undefined,
      ca_certificate: payload.ca_certificate ?? undefined,
      role_overrides_enabled: payload.role_overrides_enabled,
      profiles: payload.profiles,
      default_role_id: payload.default_role_id ?? undefined,
      created_at: now,
      updated_at: now
    }

    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('saml_identity_providers'),
      id,
      doc,
      requestId,
      userId
    )

    this.logger.info({
      message: `Created SAML identity provider: ${payload.name}`,
      requestId,
      userId
    })

    return doc
  }

  /**
   * Updates an existing identity provider.
   */
  async updateIdentityProvider(
    id: string,
    payload: UpdateIdentityProviderPayload,
    requestId?: string,
    userId?: string
  ): Promise<SamlIdentityProvider> {
    const existing = await this.getIdentityProvider(id, requestId, userId)

    const updated: SamlIdentityProvider = {
      ...existing,
      ...payload,
      id,
      slo_url:
        'slo_url' in payload
          ? (payload.slo_url ?? undefined)
          : existing.slo_url,
      certificate_expires_at:
        'certificate_expires_at' in payload
          ? (payload.certificate_expires_at ?? undefined)
          : existing.certificate_expires_at,
      ca_certificate:
        'ca_certificate' in payload
          ? (payload.ca_certificate ?? undefined)
          : existing.ca_certificate,
      default_role_id:
        'default_role_id' in payload
          ? (payload.default_role_id ?? undefined)
          : existing.default_role_id,
      updated_at: new Date().toISOString()
    }

    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('saml_identity_providers'),
      id,
      updated,
      requestId,
      userId
    )

    this.logger.info({
      message: `Updated SAML identity provider: ${updated.name}`,
      requestId,
      userId
    })

    return updated
  }

  /**
   * Deletes an identity provider.
   */
  async deleteIdentityProvider(
    id: string,
    requestId?: string,
    userId?: string
  ): Promise<void> {
    // Ensure the IdP exists before attempting deletion
    await this.getIdentityProvider(id, requestId, userId)

    await this.environment.dataService.deleteDocument(
      this.appConfigEntity.getEsIndex('saml_identity_providers'),
      id,
      requestId,
      userId
    )

    this.logger.info({
      message: `Deleted SAML identity provider: ${id}`,
      requestId,
      userId
    })
  }

  /**
   * Imports an IdP from a metadata URL (parse only, does not save).
   */
  async importMetadataFromUrl(
    payload: ImportMetadataUrlPayload
  ): Promise<ImportMetadataResult> {
    const xml = await this._fetchMetadataXml(payload.metadata_url)
    return await this._parseMetadataXml(xml)
  }

  /**
   * Imports an IdP from raw metadata XML (parse only, does not save).
   */
  async importMetadataFromFile(
    payload: ImportMetadataFilePayload
  ): Promise<ImportMetadataResult> {
    return await this._parseMetadataXml(payload.metadata_xml)
  }

  /**
   * Private Implementation
   */

  /**
   * Gets or creates the SAML auth config document.
   */
  private async _getOrCreateSamlAuthConfig(
    requestId?: string,
    userId?: string
  ): Promise<Schemas.AuthenticationConfiguration> {
    try {
      const result = await this.environment.dataService.getDocument(
        this.appConfigEntity.getEsIndex('authentication_configurations'),
        'saml',
        requestId,
        userId
      )

      return Schemas.validators.authenticationConfiguration.parse({
        id: 'saml',
        ...this._flattenDoc(result)
      })
    } catch (error: unknown) {
      const errMsg = getExceptionMessage(error)

      if (errMsg.includes('404')) {
        this.logger.info({
          message: 'No SAML auth config found; creating default',
          requestId,
          userId
        })

        await this.environment.dataService.createOrUpdateDocument(
          this.appConfigEntity.getEsIndex('authentication_configurations'),
          'saml',
          DEFAULT_SAML_CONFIG,
          requestId,
          userId
        )

        return Schemas.validators.authenticationConfiguration.parse({
          id: 'saml',
          ...DEFAULT_SAML_CONFIG
        })
      }

      throw error
    }
  }

  /**
   * Fetches an IdP metadata XML from a URL.
   */
  private async _fetchMetadataXml(url: string): Promise<string> {
    try {
      const metadataUrl = new URL(url)

      if (metadataUrl.protocol !== 'https:') {
        throw new ValidationError('Metadata URL must use HTTPS.')
      }

      const address = await this._resolvePublicAddress(metadataUrl.hostname)
      return await this._requestMetadataXml(metadataUrl, address)
    } catch (error: unknown) {
      if (error instanceof ValidationError) throw error

      const errMsg = getExceptionMessage(error)

      throw new ValidationError(`Failed to fetch metadata from URL: ${errMsg}`)
    }
  }

  /**
   * Resolves a metadata hostname once and rejects non-public destinations.
   */
  private async _resolvePublicAddress(hostname: string): Promise<{
    address: string
    family: 4 | 6
  }> {
    const normalizedHostname = hostname.replace(/^\[|\]$/g, '').toLowerCase()

    if (
      normalizedHostname === 'localhost' ||
      normalizedHostname.endsWith('.localhost')
    ) {
      throw new ValidationError('Metadata URL must target a public host.')
    }

    const addressFamily = isIP(normalizedHostname)
    const addresses = addressFamily
      ? [{ address: normalizedHostname, family: addressFamily }]
      : await lookup(normalizedHostname, { all: true, verbatim: true })

    if (
      addresses.length === 0 ||
      addresses.some(address => !this._isPublicIpAddress(address.address))
    ) {
      throw new ValidationError('Metadata URL must target a public host.')
    }

    const address = addresses[0]

    return {
      address: address.address,
      family: address.family === 6 ? 6 : 4
    }
  }

  /**
   * Requests metadata without following redirects and pins the checked DNS address.
   */
  private _requestMetadataXml(
    metadataUrl: URL,
    address: { address: string; family: 4 | 6 }
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const request = httpsRequest(
        metadataUrl,
        {
          headers: { Accept: 'application/xml, text/xml' },
          lookup: (_hostname, options, callback) => {
            if (options.all) {
              callback(null, [address])
              return
            }

            callback(null, address.address, address.family)
          }
        },
        response => {
          const statusCode = response.statusCode ?? 0

          if (statusCode < 200 || statusCode >= 300) {
            response.resume()
            reject(
              new ValidationError(
                'Metadata URL must return a successful response without redirects.'
              )
            )
            return
          }

          const contentLength = Number(response.headers['content-length'])
          if (contentLength > MAX_METADATA_BYTES) {
            response.resume()
            reject(new ValidationError('Metadata XML exceeds the size limit.'))
            return
          }

          let receivedBytes = 0
          const chunks: Buffer[] = []

          response.on('data', (chunk: Buffer) => {
            receivedBytes += chunk.length

            if (receivedBytes > MAX_METADATA_BYTES) {
              request.destroy(
                new ValidationError('Metadata XML exceeds the size limit.')
              )
              return
            }

            chunks.push(chunk)
          })
          response.on('end', () =>
            resolve(Buffer.concat(chunks).toString('utf8'))
          )
          response.on('error', reject)
        }
      )

      request.setTimeout(METADATA_REQUEST_TIMEOUT_MILLISECONDS, () => {
        request.destroy(new Error('Metadata request timed out.'))
      })
      request.on('error', reject)
      request.end()
    })
  }

  /**
   * Returns whether an IP address is publicly routable enough for metadata retrieval.
   */
  private _isPublicIpAddress(address: string): boolean {
    if (isIP(address) === 4) {
      const [first, second, third] = address.split('.').map(Number)

      if (
        first === 0 ||
        first === 10 ||
        first === 127 ||
        first >= 224 ||
        (first === 100 && second >= 64 && second <= 127) ||
        (first === 169 && second === 254) ||
        (first === 172 && second >= 16 && second <= 31) ||
        (first === 192 && second === 0) ||
        (first === 192 && second === 168) ||
        (first === 198 && (second === 18 || second === 19 || second === 51)) ||
        (first === 203 && second === 0 && third === 113)
      ) {
        return false
      }

      return true
    }

    if (isIP(address) !== 6) return false

    const normalizedAddress = address.toLowerCase()

    if (
      normalizedAddress === '::' ||
      normalizedAddress === '::1' ||
      normalizedAddress.startsWith('::') ||
      normalizedAddress.startsWith('fc') ||
      normalizedAddress.startsWith('fd') ||
      /^fe[89ab]/.test(normalizedAddress) ||
      normalizedAddress.startsWith('ff') ||
      normalizedAddress.startsWith('2001:db8:')
    ) {
      return false
    }

    return true
  }

  /**
   * Parses IdP metadata with Node-SAML's XML parser and extracts key fields.
   */
  private async _parseMetadataXml(xml: string): Promise<ImportMetadataResult> {
    let metadata: XmlJsObject

    try {
      metadata = await parseXml2JsFromString(xml)
    } catch (error) {
      throw new ValidationError(
        `Could not parse metadata XML: ${getExceptionMessage(error)}`
      )
    }

    const entityDescriptor = this._findEntityDescriptor(metadata)
    const entityId = this._getAttribute(entityDescriptor, 'entityID')
    const ssoUrl = this._getServiceLocation(
      entityDescriptor,
      'SingleSignOnService'
    )
    const sloUrl = this._getServiceLocation(
      entityDescriptor,
      'SingleLogoutService'
    )
    const certificate = this._getCertificate(entityDescriptor)

    if (!entityId) {
      throw new ValidationError('Could not find EntityID in metadata XML')
    }

    if (!ssoUrl) {
      throw new ValidationError(
        'Could not find SingleSignOnService URL in metadata XML'
      )
    }

    if (!certificate) {
      throw new ValidationError(
        'Could not find X509Certificate in metadata XML'
      )
    }

    return {
      entity_id: entityId,
      sso_url: ssoUrl,
      slo_url: sloUrl ?? null,
      certificate
    }
  }

  /**
   * Finds the first descriptor that contains IdP SSO metadata.
   */
  private _findEntityDescriptor(metadata: XmlJsObject): XmlJsObject {
    const entityDescriptors = this._findElements(metadata, 'EntityDescriptor')
    const idpDescriptor = entityDescriptors.find(descriptor => {
      if (!this._isXmlObject(descriptor)) return false

      return this._findElements(descriptor, 'IDPSSODescriptor').some(
        this._isXmlObject
      )
    })

    if (!idpDescriptor || !this._isXmlObject(idpDescriptor)) {
      throw new ValidationError('Could not find IdP metadata in XML')
    }

    return idpDescriptor
  }

  /**
   * Gets an XML attribute value from a parsed element.
   */
  private _getAttribute(
    element: XmlJsObject,
    name: string
  ): string | undefined {
    const attributes = element.$

    if (!this._isXmlObject(attributes)) return undefined

    const value = attributes[name]
    return typeof value === 'string' ? value : undefined
  }

  /**
   * Gets the preferred redirect binding location for a metadata service.
   */
  private _getServiceLocation(
    entityDescriptor: XmlJsObject,
    elementName: string
  ): string | undefined {
    for (const service of this._findElements(entityDescriptor, elementName)) {
      if (!this._isXmlObject(service)) continue

      const binding = this._getAttribute(service, 'Binding')
      const location = this._getAttribute(service, 'Location')

      if (binding?.includes('HTTP-Redirect') && location) {
        return location
      }
    }

    return undefined
  }

  /**
   * Gets the first signing certificate from the selected IdP descriptor.
   */
  private _getCertificate(entityDescriptor: XmlJsObject): string | undefined {
    for (const certificate of this._findElements(
      entityDescriptor,
      'X509Certificate'
    )) {
      const text = this._getTextContent(certificate)

      if (text) return text.replace(/\s+/g, '')
    }

    return undefined
  }

  /**
   * Finds named elements beneath a parsed XML object.
   */
  private _findElements(element: XmlJsObject, name: string): unknown[] {
    const matches: unknown[] = []

    for (const [key, value] of Object.entries(element)) {
      if (key === name) {
        if (Array.isArray(value)) {
          matches.push(...value)
        } else {
          matches.push(value)
        }
      }

      if (Array.isArray(value)) {
        for (const child of value) {
          if (this._isXmlObject(child)) {
            matches.push(...this._findElements(child, name))
          }
        }
      } else if (this._isXmlObject(value)) {
        matches.push(...this._findElements(value, name))
      }
    }

    return matches
  }

  /**
   * Extracts text from an XML parser value.
   */
  private _getTextContent(value: unknown): string | undefined {
    if (typeof value === 'string') return value

    if (Array.isArray(value)) {
      for (const child of value) {
        const text = this._getTextContent(child)
        if (text) return text
      }
      return undefined
    }

    if (!this._isXmlObject(value)) return undefined

    return typeof value._ === 'string' ? value._ : undefined
  }

  /**
   * Returns whether a parsed XML value is an object node.
   */
  private _isXmlObject(value: unknown): value is XmlJsObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
  }

  /**
   * Flattens a document returned from the data service (handles `properties` nesting).
   */
  private _flattenDoc(doc: Record<string, unknown>): Record<string, unknown> {
    const properties = doc.properties as Record<string, unknown> | undefined

    if (properties && Object.keys(properties).length > 0) {
      const { properties: _, ...rest } = doc
      return { ...rest, ...properties }
    }

    return doc
  }

  /**
   * Builds a full server URL for SAML endpoints.
   */
  private _buildServerUrl(path: string): string {
    const baseUrl = this.appConfig.appBaseUrl.replace(/\/$/, '')
    return `${baseUrl}${path}`
  }
}
