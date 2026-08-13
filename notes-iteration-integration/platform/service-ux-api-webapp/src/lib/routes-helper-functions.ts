import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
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
  email: string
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
  } catch (error) {
    environment.logger.error({
      message: 'Failed to update last login',
      metadata: {
        email,
        error: error instanceof Error ? error.message : String(error)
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
        error: error instanceof Error ? error.message : String(error)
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

export const validateCreateOrganization = async (
  environment: IEnvironment,
  reqBody: unknown
): Promise<OrganizationDomain.OrganizationCreateRequest> => {
  if (!reqBody || typeof reqBody !== 'object') {
    throw new ValidationError('Request body is required and must be an object.')
  }

  const body = reqBody as Record<string, unknown>

  try {
    // Validate organization name uniqueness
    await validateOrganizationNameUnique(environment, String(body.name))

    // Validate administrators have admin role
    if (body.administrators && Array.isArray(body.administrators)) {
      await validateAdministratorsRole(
        environment,
        body.administrators,
        'create organization'
      )
    }

    if (
      typeof body.connection === 'object' &&
      body.connection !== null &&
      'type' in body.connection &&
      (body.connection as any).type === 'sql'
    ) {
      const decodedPassword = Buffer.from(
        (body.connection as any).config.password,
        'base64'
      ).toString('utf-8')
      ;(
        body.connection as unknown as { config: { password: string } }
      ).config.password = decodedPassword
    }

    return body as OrganizationDomain.OrganizationCreateRequest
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

  // Check if the connection IDs match
  if (organization.connection_id !== connectionId) {
    throw new ValidationError(
      `Provided Connection ID ${connectionId} does not match the connection ID ${organization.connection_id} associated with organization ${orgId}`
    )
  }
}

export const validateTestConnectionData = (
  environment: IEnvironment,
  connectionData: ConnectionDomain.ConnectionData
): ConnectionDomain.ConnectionData => {
  if (!connectionData || typeof connectionData !== 'object') {
    throw new ValidationError(
      'Connection data is required and must be an object.'
    )
  }

  try {
    let validatedConnectionData: ConnectionDomain.ConnectionData = {
      ...connectionData
    }
    if (
      validatedConnectionData.type === 'sql' &&
      typeof validatedConnectionData.config === 'object' &&
      validatedConnectionData.config !== null &&
      'password' in validatedConnectionData.config
    ) {
      const decodedPassword = Buffer.from(
        validatedConnectionData.config.password,
        'base64'
      ).toString('utf-8')

      validatedConnectionData = {
        ...validatedConnectionData,
        config: {
          ...validatedConnectionData.config,
          password: decodedPassword
        }
      }
    }

    return validatedConnectionData
  } catch (error) {
    // Log unexpected errors
    environment.logger.error({
      message: 'Failed to validate connection data',
      metadata: {
        connectionData,
        error: error instanceof Error ? error.message : String(error)
      }
    })

    throw error
  }
}

export const validateOrganizationUpdate = async (
  environment: IEnvironment,
  orgId: string,
  organizationData: OrganizationDomain.OrganizationUpdateRequest
): Promise<OrganizationDomain.OrganizationUpdateRequest> => {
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
    await validateAdministratorsRole(
      environment,
      organizationData.administrators,
      'organization update',
      { orgId }
    )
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
