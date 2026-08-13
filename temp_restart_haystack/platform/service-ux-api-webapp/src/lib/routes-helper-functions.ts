import {
  getExceptionMessage,
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { IEnvironment } from '@/src/environment/types'
import type { HitsMetaHitsSchema } from '@/src/schemas/elasticSearch'
import type {
  DocIdsPayload,
  DocumentUpdateArray,
  InputPayload
} from '../types/data-service'
import type { PDFRequestBody } from '../types/pdf'
import { validateEmail } from './emailValidation'
import { isDefined } from './isDefined'

const isoDateRegex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

export async function trackUserActivityEvent(
  environment: IEnvironment,
  event: EmailDigestDomain.UserActivityTrackEvent
): Promise<void> {
  const occurredAt = event.occurred_at || new Date().toISOString()

  try {
    await environment.dataService.createDocument(
      environment.appConfigEntity.getEsIndex('user_activity'),
      {
        event_type: event.event_type,
        user_id: event.user_id,
        occurred_at: occurredAt,
        request_id: event.request_id,
        organization_ids: event.organization_ids,
        claim_id: event.claim_id,
        auth_method: event.auth_method,
        source: 'service-ux-api-webapp'
      },
      event.request_id,
      event.user_id
    )
  } catch (error) {
    environment.logger.warn({
      message: 'Failed to track user activity event',
      requestId: event.request_id || 'unknown',
      userId: event.user_id || 'unknown',
      metadata: {
        eventType: event.event_type,
        occurredAt,
        error: getExceptionMessage(error)
      }
    })
  }
}

/**
 * Normalize and validate organization IDs input.
 *
 * @param orgIds - An array of org IDs.
 * @returns Promise that resolves to an array of organization ID strings.
 * @throws Error if the OrganizationService call fails.
 */
export async function validateOrgId(
  environment: IEnvironment,
  orgIds: unknown
): Promise<string[]> {
  const isEmptyArray = Array.isArray(orgIds) && orgIds.length === 0

  if (orgIds == null || isEmptyArray) {
    const results =
      await environment.organizationsController.getOrganizationList()
    return results.docs.map(org => org.id).filter(isDefined)
  }

  if (!Array.isArray(orgIds)) {
    throw new ValidationError('org_ids must be an array')
  }

  return orgIds.map(org_id => String(org_id))
}

/**
 * Compute the default date range spanning the last 30 days.
 *
 * @returns A tuple `[startDate, endDate]` where:
 *  - `startDate` is 30 days ago at 00:00:00.000
 *  - `endDate` is today at 23:59:59.999
 */
function getLast30DaysRange(): [Date, Date] {
  const now = new Date()

  const start = new Date(now)
  start.setDate(now.getDate() - 30)
  start.setUTCHours(0, 0, 0, 0)

  const end = new Date(now)
  end.setUTCHours(23, 59, 59, 999)

  return [start, end]
}

/**
 * Validate and parse a raw date input.
 *
 * @param raw - The raw date value (string, Date, or other).
 * @returns A `Date` instance if valid, or `undefined` if blank.
 * @throws Error if the format is invalid or the date is not real.
 */
export function validateDate(raw: unknown): Date | undefined {
  if (raw == null) {
    return
  }
  const str = String(raw).trim()
  if (str === '') {
    return
  }
  if (!isoDateRegex.test(str)) {
    throw new ValidationError('Date must be in YYYY‑MM‑DD format')
  }
  const formatted_date = new Date(str)
  if (
    Number.isNaN(formatted_date.getTime()) ||
    formatted_date.toISOString().slice(0, 10) !== str
  ) {
    throw new ValidationError('Date is not a valid calendar date')
  }
  return formatted_date
}

/**
 * Validate and normalize a start/end date range.
 *
 * @param raw_start_date - Optional validated `Date` for the range start.
 * @param raw_end_date   - Optional validated `Date` for the range end.
 * @returns A tuple `[startDate, endDate]` of `Date` objects.
 * @throws Error if the provided dates are in the wrong order or incomplete.
 */
export function validateDateRange(
  raw_start_date?: Date,
  raw_end_date?: Date
): [Date, Date] {
  if (raw_start_date && raw_end_date) {
    const start = new Date(raw_start_date.getTime())
    const end = new Date(raw_end_date.getTime())
    if (start > end) {
      throw new ValidationError('start_date cannot be after end_date')
    }

    // Make sure start_date is midnight and end_date is 23:59:59.999
    start.setUTCHours(0, 0, 0, 0)
    end.setUTCHours(23, 59, 59, 999)

    return [start, end]
  }

  if (raw_start_date && !raw_end_date) {
    const start = new Date(raw_start_date.getTime())
    const end = new Date()
    if (start > end) {
      throw new ValidationError('start_date cannot be after end_date')
    }

    // Make sure start_date is midnight and end_date is 23:59:59.999
    start.setUTCHours(0, 0, 0, 0)
    end.setUTCHours(23, 59, 59, 999)

    return [start, end]
  }

  if (raw_end_date && !raw_start_date) {
    throw new ValidationError('end_date provided without start_date')
  }
  // If no dates are provided, use the last 30 days as default
  const [start, end] = getLast30DaysRange()

  return [start, end]
}

export function validateBoolean(
  key: string,
  value: unknown
): boolean | undefined {
  if (value == null) {
    return undefined
  }
  const str = String(value).trim().toLowerCase()
  if (str === 'true' || str === '1') {
    return true
  }
  if (str === 'false' || str === '0') {
    return false
  }
  throw new ValidationError(`${key} must be a boolean`)
}

export async function updateLastLogin(
  environment: IEnvironment,
  email: string,
  options?: {
    requestId?: string
    authMethod?: EmailDigestDomain.UserActivityAuthMethod
  }
): Promise<void> {
  const requestBody = {
    user: {
      lastSignIn: new Date().toISOString()
    }
  }
  try {
    await environment.dataService.createOrUpdateDocument(
      'users',
      email,
      requestBody
    )

    environment.logger.info({
      message: `Updated last login for user ${email}`,
      metadata: {
        lastSignIn: requestBody.user.lastSignIn
      }
    })

    await trackUserActivityEvent(environment, {
      event_type: 'user_login',
      user_id: email,
      request_id: options?.requestId,
      auth_method: options?.authMethod || 'UNKNOWN',
      occurred_at: requestBody.user.lastSignIn
    })
  } catch (error) {
    environment.logger.error({
      message: 'Failed to update last login',
      metadata: {
        email,
        error: getExceptionMessage(error)
      }
    })
    throw new ValidationError('Failed to update last login')
  }
}

export async function updateAuthTypes(
  environment: IEnvironment,
  authType: string,
  email: string
): Promise<void> {
  try {
    const currentUser = await environment.dataService.getDocument(
      'users',
      email
    )
    // Safely handle authTypes - default to empty array if null, undefined, or not an array
    const currentAuthTypes = Array.isArray(
      currentUser?.properties?.user?.authTypes
    )
      ? currentUser.properties.user.authTypes
      : []

    //check if the user already has the auth type
    if (currentAuthTypes.includes(authType)) {
      environment.logger.info({
        message: `User ${email} already has auth type ${authType}`,
        metadata: {
          currentAuthTypes
        }
      })
    } else {
      //if not, add the auth type to the list
      const newAuthTypes = [...currentAuthTypes, authType]

      const requestBody = {
        user: {
          authTypes: newAuthTypes
        }
      }
      await environment.dataService.createOrUpdateDocument(
        'users',
        email,
        requestBody
      )
      environment.logger.info({
        message: `Updated auth types for user ${email}`,
        metadata: {
          authTypes: newAuthTypes
        }
      })
    }
  } catch (error) {
    environment.logger.error({
      message: 'Failed to update auth types',
      metadata: {
        email,
        error: getExceptionMessage(error)
      }
    })
    throw new ValidationError('Failed to update auth types')
  }
}

/**
 * Validate and format user documents for bulk operations.
 * Only includes users that exist in the system.
 *
 * @param input - The input payload containing emails and properties.
 * @returns An array of formatted user documents for existing users only.
 * @throws Error if the input format is invalid or if any email is invalid.
 */
export async function validateUpdateDocuments(
  environment: IEnvironment,
  input: unknown
): Promise<DocumentUpdateArray> {
  if (
    typeof input !== 'object' ||
    input === null ||
    !Array.isArray((input as any).emails) ||
    typeof (input as any).properties !== 'object' ||
    (input as any).properties === null
  ) {
    throw new Error('Invalid input format')
  }

  const { emails, properties } = input as InputPayload

  const documents: DocumentUpdateArray = []

  // Process emails in parallel
  const results = await Promise.all(
    emails.map(async email => {
      if (typeof email !== 'string' || !validateEmail(email)) {
        return null
      }

      const user = await environment.userService.find(email)
      if (!user) {
        environment.logger.warn({
          message: 'User not found, skipping update',
          metadata: { email }
        })
        return null
      }

      return email
    })
  )

  // Create documents for existing users
  results.forEach(email => {
    if (email) {
      documents.push({
        _id: email.toLowerCase(),
        body: {
          user: {
            ...properties
          }
        }
      })
    }
  })

  return documents
}

/**
 * Format input to DocIdsPayload.
 *
 * @param input - The input payload containing emails.
 * @returns A DocIdsPayload object with encoded email IDs.
 * @throws Error if the input format is invalid or if any email is invalid.
 */
export function validateDocIds(input: unknown): DocIdsPayload {
  if (
    typeof input !== 'object' ||
    input === null ||
    !Array.isArray((input as any).emails)
  ) {
    throw new Error('Invalid input format: expected { emails: string[] }')
  }

  const { emails } = input as InputPayload

  const doc_ids = emails.map(email => {
    if (typeof email !== 'string' || !validateEmail(email)) {
      throw new Error(`Invalid email format: ${email}`)
    }
    return email.toLowerCase()
  })

  return {
    doc_ids
  }
}

export const extractAndValidateUrl = (body: PDFRequestBody): string => {
  if (!body?.url || typeof body.url !== 'string') {
    throw new ValidationError('URL is required')
  }

  return body.url
}

export function formatUptime(): string {
  const totalSeconds = Math.floor(process.uptime())
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  const parts = []
  if (hours > 0) parts.push(`${hours}h`)
  if (minutes > 0) parts.push(`${minutes}m`)
  parts.push(`${seconds}s`)

  return parts.join(' ')
}

/**
 * Validate that administrators exist and have admin role
 * @param administrators - Array of administrator email addresses
 * @param context - Context for error logging (e.g., 'create organization', 'organization update')
 * @param additionalMetadata - Additional metadata to include in error logs
 * @throws ValidationError if validation fails
 */
const validateAdministratorsRole = async (
  environment: IEnvironment,
  administrators: string[],
  context: string,
  additionalMetadata: Record<string, unknown> = {}
): Promise<void> => {
  if (
    !administrators ||
    !Array.isArray(administrators) ||
    administrators.length === 0
  ) {
    return // No validation needed for empty arrays
  }

  try {
    // Get all users with role_admin role
    const adminUsersQuery = {
      query: {
        term: {
          'user.roles.keyword': 'role_admin'
        }
      },
      size: 1000, // Adjust size based on expected number of admin users
      _source: ['user.email']
    }

    const adminUsersResult = await environment.dataService.searchRawDocuments(
      'users',
      adminUsersQuery
    )

    // Extract emails of users with admin role, handling malformed entries gracefully
    const adminEmails = new Set<string>()
    if (adminUsersResult?.hits?.hits) {
      for (const hit of adminUsersResult.hits.hits) {
        try {
          if (hit?._source?.user?.email) {
            adminEmails.add(hit._source.user.email)
          }
        } catch (e) {}
      }
    }

    // Check if all passed administrators have admin role
    const invalidAdministrators = administrators.filter(
      email => !adminEmails.has(email)
    )

    if (invalidAdministrators.length > 0) {
      throw new ValidationError(
        `The following administrators do not exist or do not have admin role: ${invalidAdministrators.join(', ')}`
      )
    }
  } catch (error) {
    environment.logger.error({
      message: `Failed to validate administrators during ${context}`,
      metadata: {
        ...additionalMetadata,
        administrators,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    })

    if (error instanceof ValidationError) {
      throw error
    }
    throw new ValidationError(
      `Failed to validate administrators during ${context}`
    )
  }
}

/**
 * Check if organization name already exists (case-insensitive)
 * @param organizationName - Name to check for duplicates
 * @param excludeOrgId - Optional organization ID to exclude from the search (for updates)
 * @throws ValidationError if duplicate name exists
 */
const validateOrganizationNameUnique = async (
  environment: IEnvironment,
  organizationName: string,
  excludeOrgId?: string
): Promise<void> => {
  const searchQuery = {
    query: {
      bool: {
        must: [
          {
            term: {
              name: organizationName.toLowerCase()
            }
          }
        ],
        must_not: excludeOrgId
          ? [
              {
                ids: {
                  values: [excludeOrgId]
                }
              }
            ]
          : []
      }
    },
    size: 1
  }

  const searchResult = await environment.dataService.searchRawDocuments(
    environment.appConfigEntity.getEsIndex('organizations'),
    searchQuery
  )

  if (searchResult?.hits?.hits?.length > 0) {
    throw new ValidationError(
      `An organization with the name ${organizationName} already exists.`
    )
  }
}

/**
 * Type guard to check if a value is a connection object with a password config
 */
function isConnectionWithPassword(value: unknown): value is {
  type: 'sql' | 'smb'
  config: { password: string; [key: string]: unknown }
} {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    (value.type === 'sql' || value.type === 'smb') &&
    'config' in value &&
    typeof value.config === 'object' &&
    value.config !== null &&
    'password' in value.config &&
    typeof value.config.password === 'string'
  )
}

/**
 * Decode base64-encoded password in a connection config
 */
function isValidBase64String(value: string): boolean {
  return /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
    value
  )
}

function decodeConnectionPassword(connection: {
  config: { password: string; [key: string]: unknown }
}): void {
  const password = connection.config.password

  if (!isValidBase64String(password)) {
    throw new ValidationError('Connection password must be base64 encoded.')
  }

  let decodedPassword: string
  try {
    decodedPassword = Buffer.from(password, 'base64').toString('utf-8')
  } catch {
    throw new ValidationError('Connection password must be base64 encoded.')
  }

  const normalizedInput = password.replace(/=+$/, '')
  const normalizedRoundTrip = Buffer.from(decodedPassword, 'utf-8')
    .toString('base64')
    .replace(/=+$/, '')

  if (normalizedRoundTrip !== normalizedInput) {
    throw new ValidationError('Connection password must be base64 encoded.')
  }

  connection.config.password = decodedPassword
}
/**
 * Type guard to narrow ConnectionUpdateData to ConnectionData (required password).
 * Use this to ensure a connection has password before passing to EHR service methods.
 */
export function hasRequiredPassword(
  connection:
    | ConnectionDomain.ConnectionUpdateData
    | ConnectionDomain.ConnectionData
): connection is ConnectionDomain.ConnectionData {
  return (
    'config' in connection &&
    typeof connection.config === 'object' &&
    connection.config !== null &&
    'password' in connection.config &&
    typeof connection.config.password === 'string' &&
    connection.config.password.length > 0
  )
}

/**
 * Validates organization creation request for single connection (legacy format).
 * Only accepts requests with a single 'connection' object.
 * Rejects requests with 'connections' array.
 */
export const validateCreateOrganizationSingleConnection = async (
  environment: IEnvironment,
  reqBody: unknown
): Promise<OrganizationDomain.OrganizationCreateRequest> => {
  if (!reqBody || typeof reqBody !== 'object') {
    throw new ValidationError('Request body is required and must be an object.')
  }

  const body = reqBody as Record<string, unknown>

  try {
    // Explicitly reject if connections array is present
    if ('connections' in body) {
      throw new ValidationError(
        'This endpoint only accepts single connection format with "connection" field. Use /organizations/multiconnection/create for multiple connections.'
      )
    }

    // Decode password for single connection BEFORE Zod parsing
    if (isConnectionWithPassword(body.connection)) {
      decodeConnectionPassword(body.connection)
    }

    // Parse with single connection schema only
    const parseResult =
      OrganizationDomain.validators.OrganizationCreateRequestSchema.safeParse(
        body
      )

    if (!parseResult.success) {
      throw new ValidationError(
        `Invalid organization create request format: ${parseResult.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join(', ')}`
      )
    }

    const validatedBody = parseResult.data

    // Validate organization name uniqueness
    await validateOrganizationNameUnique(environment, validatedBody.name)

    // Validate administrators have admin role
    await validateAdministratorsRole(
      environment,
      validatedBody.administrators,
      'create organization'
    )

    return validatedBody
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error
    }

    // Log unexpected errors
    environment.logger.error({
      message: 'Failed to perform validation during create organization',
      metadata: {
        organizationName: body.name,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    })

    throw error
  }
}

/**
 * Validates organization creation request for multiple connections (new format).
 * Only accepts requests with a 'connections' array.
 * Rejects requests with single 'connection' object.
 */
export const validateCreateOrganizationMultipleConnections = async (
  environment: IEnvironment,
  reqBody: unknown
): Promise<OrganizationDomain.OrganizationCreateRequestWithMultipleConnections> => {
  if (!reqBody || typeof reqBody !== 'object') {
    throw new ValidationError('Request body is required and must be an object.')
  }

  const body = reqBody as Record<string, unknown>

  try {
    // Explicitly reject if single connection object is present
    if ('connection' in body) {
      throw new ValidationError(
        'This endpoint only accepts multiple connections format with "connections" array. Use /organizations/create for single connection.'
      )
    }

    // Decode password for multiple connections BEFORE Zod parsing
    if (Array.isArray(body.connections)) {
      for (const connection of body.connections) {
        if (isConnectionWithPassword(connection)) {
          decodeConnectionPassword(connection)
        }
      }
    }

    // Parse with multiple connections schema only
    const parseResult =
      OrganizationDomain.validators.OrganizationCreateRequestSchemaWithMultipleConnections.safeParse(
        body
      )

    if (!parseResult.success) {
      throw new ValidationError(
        `Invalid organization create request format: ${parseResult.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join(', ')}`
      )
    }

    const validatedBody = parseResult.data

    // Validate organization name uniqueness
    await validateOrganizationNameUnique(environment, validatedBody.name)

    // Validate administrators have admin role
    await validateAdministratorsRole(
      environment,
      validatedBody.administrators,
      'create organization'
    )

    return validatedBody
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error
    }

    // Log unexpected errors
    environment.logger.error({
      message:
        'Failed to perform validation during create organization with multiple connections',
      metadata: {
        organizationName: body.name,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    })

    throw error
  }
}

/**
 * @deprecated Use validateCreateOrganizationSingleConnection or validateCreateOrganizationMultipleConnections instead.
 * This function is kept for backwards compatibility but will be removed in a future version.
 *
 * Validates organization creation request for both single and multiple connections.
 * Tries multiple connections schema first, then falls back to single connection schema.
 */
export const validateCreateOrganization = async (
  environment: IEnvironment,
  reqBody: unknown
): Promise<
  | OrganizationDomain.OrganizationCreateRequest
  | OrganizationDomain.OrganizationCreateRequestWithMultipleConnections
> => {
  if (!reqBody || typeof reqBody !== 'object') {
    throw new ValidationError('Request body is required and must be an object.')
  }

  const body = reqBody as Record<string, unknown>

  try {
    // Decode password for single connection (legacy mode) BEFORE Zod parsing
    if (isConnectionWithPassword(body.connection)) {
      decodeConnectionPassword(body.connection)
    }

    // Decode password for multiple connections (new mode) BEFORE Zod parsing
    if (Array.isArray(body.connections)) {
      for (const connection of body.connections) {
        if (isConnectionWithPassword(connection)) {
          decodeConnectionPassword(connection)
        }
      }
    }

    // Try parsing with multiple connections schema first (new format)
    const multipleConnectionsResult =
      OrganizationDomain.validators.OrganizationCreateRequestSchemaWithMultipleConnections.safeParse(
        body
      )

    if (multipleConnectionsResult.success) {
      const validatedBody = multipleConnectionsResult.data

      // Validate organization name uniqueness
      await validateOrganizationNameUnique(environment, validatedBody.name)

      // Validate administrators have admin role
      await validateAdministratorsRole(
        environment,
        validatedBody.administrators,
        'create organization'
      )

      return validatedBody
    }

    // Try parsing with single connection schema (legacy format)
    const singleConnectionResult =
      OrganizationDomain.validators.OrganizationCreateRequestSchema.safeParse(
        body
      )

    if (singleConnectionResult.success) {
      const validatedBody = singleConnectionResult.data

      // Validate organization name uniqueness
      await validateOrganizationNameUnique(environment, validatedBody.name)

      // Validate administrators have admin role
      await validateAdministratorsRole(
        environment,
        validatedBody.administrators,
        'create organization'
      )

      return validatedBody
    }

    // Neither schema matched - throw validation error with details
    throw new ValidationError(
      `Invalid organization create request format: ${multipleConnectionsResult.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join(', ')}`
    )
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error
    }

    // Log unexpected errors
    environment.logger.error({
      message: 'Failed to perform validation during create organization',
      metadata: {
        organizationName: body.name,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    })

    throw error
  }
}

export const validateExistingConnectionId = async (
  environment: IEnvironment,
  connectionId: string,
  orgId: string
): Promise<void> => {
  // Get the organization document
  const orgDetails = await environment.dataService.getDocument(
    environment.appConfigEntity.getEsIndex('organizations'),
    orgId
  )

  if (!orgDetails || !orgDetails.properties) {
    throw new ValidationError(`Organization with ID ${orgId} not found.`)
  }

  const organization =
    orgDetails.properties satisfies OrganizationDomain.OrganizationGetResponse

  // Check if the connection ID exists in either the legacy connection_id or the new connection_ids array
  const hasLegacyConnection = organization.connection_id === connectionId
  const hasMultiConnection =
    organization.connection_ids &&
    Array.isArray(organization.connection_ids) &&
    organization.connection_ids.includes(connectionId)

  if (!hasLegacyConnection && !hasMultiConnection) {
    const orgConnectionIds =
      organization.connection_ids && Array.isArray(organization.connection_ids)
        ? organization.connection_ids.join(', ')
        : organization.connection_id || 'undefined'

    throw new ValidationError(
      `Provided Connection ID ${connectionId} does not match the connection ID ${orgConnectionIds} associated with organization ${orgId}`
    )
  }
}

export const validateTestConnectionData = <
  T extends
    | ConnectionDomain.ConnectionData
    | ConnectionDomain.ConnectionUpdateRequest
>(
  environment: IEnvironment,
  connectionData: T
): T => {
  if (!connectionData || typeof connectionData !== 'object') {
    throw new ValidationError(
      'Connection data is required and must be an object.'
    )
  }

  try {
    const validatedConnectionData: T = {
      ...connectionData
    }

    if (isConnectionWithPassword(validatedConnectionData)) {
      decodeConnectionPassword(validatedConnectionData)
    }

    return validatedConnectionData
  } catch (error) {
    // Log unexpected errors
    environment.logger.error({
      message: 'Failed to validate connection data',
      metadata: {
        connectionData,
        error: getExceptionMessage(error)
      }
    })

    throw error
  }
}

export const validateOrganizationUpdate = async (
  environment: IEnvironment,
  orgId: string,
  organizationData:
    | OrganizationDomain.OrganizationUpdateRequest
    | OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections
): Promise<
  | OrganizationDomain.OrganizationUpdateRequest
  | OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections
> => {
  // Check if orgId exists
  try {
    const searchQuery = {
      size: 0,
      query: {
        ids: {
          values: [orgId]
        }
      }
    }

    const searchResult = await environment.dataService.searchRawDocuments(
      environment.appConfigEntity.getEsIndex('organizations'),
      searchQuery
    )

    if (searchResult.hits.total.value === 0) {
      throw new NotFoundError(
        `An organization with the ID ${orgId} does not exist.`
      )
    }

    // Validate organization name uniqueness (excluding current organization)
    if (organizationData.name) {
      await validateOrganizationNameUnique(
        environment,
        organizationData.name,
        orgId
      )
    }

    // Validate administrators exist and have admin role
    if (organizationData.administrators) {
      await validateAdministratorsRole(
        environment,
        organizationData.administrators,
        'organization update',
        { orgId }
      )
    }

    // Decode password for single connection (legacy mode) if provided
    if ('connection' in organizationData && organizationData.connection) {
      if (isConnectionWithPassword(organizationData.connection)) {
        decodeConnectionPassword(organizationData.connection)
      }
    }

    // Decode password for multiple connections (new mode) if provided
    if ('connections' in organizationData && organizationData.connections) {
      for (const connection of organizationData.connections) {
        if (isConnectionWithPassword(connection)) {
          decodeConnectionPassword(connection)
        }
      }
    }
  } catch (error) {
    environment.logger.error({
      message: 'Failed to perform organization ID validation',
      metadata: {
        orgId,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    })

    if (error instanceof ValidationError || error instanceof NotFoundError) {
      throw error
    }

    throw new ValidationError(
      'Failed to perform validation during organization update'
    )
  }
  return organizationData
}

/**
 * Checks ES and cross references the passed in IDs.
 * Returns an array of missing org IDs.
 */
export const findMissingOrganizationIds = async (
  environment: IEnvironment,
  orgIds: string[]
): Promise<string[]> => {
  if (orgIds.length === 0) return []

  // de-dupe just in case
  const unique = Array.from(new Set(orgIds))

  const searchQuery = {
    size: unique.length,
    query: { ids: { values: unique } }
  }

  const results = await environment.dataService.searchRawDocuments(
    environment.appConfigEntity.getEsIndex('organizations'),
    searchQuery
  )
  const found = new Set<string>(
    results.hits?.hits?.map((h: HitsMetaHitsSchema) => h._id)
  )
  return unique.filter(id => !found.has(id))
}

/**
 * If no orgs IDs are passed in, we get all current org IDs.
 * We then check if orgs exist, and if one doesnt exist,
 * we throw a NotFoundError.
 */
export const kpiOrganizationIdsValidation = async (
  environment: IEnvironment,
  orgIds?: string[]
): Promise<string[]> => {
  const validatedOrgs = await validateOrgId(environment, orgIds)

  const missing = await findMissingOrganizationIds(environment, validatedOrgs)

  if (missing.length) {
    throw new NotFoundError(
      `Organization ID(s) not found: ${missing.join(', ')}`
    )
  }
  return validatedOrgs
}
