import { type Request, type Response, Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'
import { validateBody } from '../middlewares/validate'
import type { RequestWithAuth } from '../types/auth'

const router = Router()

router.use(requireAuth)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /organizations:
 *   get:
 *     summary: Get organization list (legacy endpoint)
 *     description: Retrieves a basic list of organizations using the legacy OrganizationService. This endpoint returns raw document data structure with a 'docs' array.
 *     tags:
 *       - Organization
 *     responses:
 *       200:
 *         description: Organization list retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 docs:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Unique identifier for the organization
 *                         example: "org_123"
 *                       name:
 *                         type: string
 *                         description: Name of the organization
 *                         example: "Acme Healthcare"
 *                       description:
 *                         type: string
 *                         description: Description of the organization
 *                         example: "Healthcare provider with multiple locations"
 *                       ehrVendorId:
 *                         type: string
 *                         description: EHR vendor identifier
 *                         example: "vendor_123"
 *                       connectionId:
 *                         type: string
 *                         description: Connection identifier
 *                         example: "conn_456"
 *                       status:
 *                         type: string
 *                         description: Organization status
 *                         example: "Active"
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                         description: Creation timestamp
 *                         example: "2024-06-10T10:15:30Z"
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *                         description: Last update timestamp
 *                         example: "2024-06-10T10:15:30Z"
 *                       administrators:
 *                         type: array
 *                         items:
 *                           type: string
 *                         description: Array of administrator IDs
 *                         example: ["admin_1", "admin_2"]
 *                       frequency:
 *                         type: string
 *                         description: Data sync frequency (from connection)
 *                         example: "daily"
 *                       frequencyStartTime:
 *                         type: string
 *                         description: Sync start time (from connection)
 *                         example: "02:00:00"
 *       500:
 *         description: Failed to retrieve organization list.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while getting organization list"
 */

router.get('/', async (req: Request, res: Response) => {
  const logger = res.locals.environment.logger
  const start = performance.now()
  const requestId = (req.headers['x-request-id'] as string) || 'unknown'
  const userId = (req as RequestWithAuth).userId

  const listResponse =
    await res.locals.environment.organizationService.getOrganizationList()

  const duration = `${(performance.now() - start).toFixed(2)}ms`
  logger.info({
    message: 'Obtained hospital list',
    requestId,
    userId,
    metadata: {
      duration
    }
  })

  res.status(200).json(listResponse)
})

/**
 * @swagger
 * /organizations/ehr-vendors:
 *   get:
 *     summary: Get EHR vendors list
 *     description: Retrieves a list of all available Electronic Health Record (EHR) vendors.
 *     tags:
 *       - Organization
 *     responses:
 *       200:
 *         description: EHR vendors list retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                     description: Unique identifier for the EHR vendor
 *                     example: "1"
 *                   name:
 *                     type: string
 *                     description: Name of the EHR vendor
 *                     example: "Epic"
 *                 required:
 *                   - id
 *                   - name
 *             example:
 *               - id: "1"
 *                 name: "Epic"
 *               - id: "2"
 *                 name: "Cerner"
 *               - id: "3"
 *                 name: "Allscripts"
 *       500:
 *         description: Failed to retrieve EHR vendors.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while getting EHR vendor details"
 */
router.get(
  '/ehr-vendors',
  async (
    req: Request,
    res: Response<EHRVendorDomain.EHRVendor[] | { error: string }>
  ) => {
    const logger = res.locals.environment.logger
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    try {
      const results =
        await res.locals.environment.organizationsManager.getEHRVendors(
          requestId,
          userId
        )
      res.status(200).json(results)
    } catch (error) {
      logger.error({
        message: 'Failed to get ehr vendor details',
        requestId,
        userId,
        metadata: {
          error: error instanceof Error ? error.message : String(error)
        }
      })
      res.status(500).json({ error: 'Error while getting EHR vendor details' })
    }
  }
)

/**
 * @swagger
 * /organizations/all:
 *   get:
 *     summary: Get all organizations with enriched data
 *     description: Retrieves a comprehensive list of all organizations with connection details enriched (frequency and time from EHR connections when available). Returns an array of organizations directly (not wrapped in an object).
 *     tags:
 *       - Organization
 *     responses:
 *       200:
 *         description: All organizations retrieved successfully with connection enrichment.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                     description: Unique identifier for the organization
 *                     example: "org_123"
 *                   name:
 *                     type: string
 *                     description: Name of the organization
 *                     example: "Acme Healthcare"
 *                   description:
 *                     type: string
 *                     description: Description of the organization
 *                     example: "Healthcare provider with multiple locations"
 *                   ehr_vendor_id:
 *                     type: string
 *                     description: EHR vendor identifier (snake_case)
 *                     example: "vendor_123"
 *                   connection_id:
 *                     type: string
 *                     description: EHR connection identifier (snake_case)
 *                     example: "conn_456"
 *                   status:
 *                     type: string
 *                     description: Organization status
 *                     example: "Active"
 *                   administrators:
 *                     type: array
 *                     items:
 *                       type: string
 *                     description: Array of administrator email addresses
 *                     example: ["admin@healthcare.com", "manager@healthcare.com"]
 *                   notes:
 *                     type: boolean
 *                     description: Whether notes are enabled for this organization
 *                     example: false
 *                   last_processed_at:
 *                     type: string
 *                     format: date-time
 *                     nullable: true
 *                     description: Last processing timestamp from connection (snake_case)
 *                     example: "2024-06-10T10:15:30Z"
 *                   frequency:
 *                     type: string
 *                     description: Data sync frequency (enriched from EHR connection)
 *                     example: "daily"
 *                     enum: ["every 12 hours", "daily", "hourly"]
 *                   time:
 *                     type: string
 *                     description: Sync start time (enriched from EHR connection)
 *                     example: "02:00:00"
 *                     pattern: "^\\d{2}:\\d{2}:\\d{2}$"
 *                 required:
 *                   - name
 *                   - ehr_vendor_id
 *                   - connection_id
 *                   - frequency
 *                   - time
 *             example:
 *               - id: "org_123"
 *                 name: "Acme Healthcare"
 *                 description: "Healthcare provider with multiple locations"
 *                 ehr_vendor_id: "vendor_123"
 *                 connection_id: "conn_456"
 *                 status: "Active"
 *                 administrators: ["admin@healthcare.com"]
 *                 notes: false
 *                 last_processed_at: "2024-06-10T10:15:30Z"
 *                 frequency: "daily"
 *                 time: "02:00:00"
 *       500:
 *         description: Failed to retrieve organizations.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while getting all organizations"
 */
router.get(
  '/all',
  async (
    req: Request,
    res: Response<
      OrganizationDomain.OrganizationSummaryGetResponse[] | { error: string }
    >
  ) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId
    try {
      const results =
        await res.locals.environment.organizationsController.getAllOrganizations(
          requestId,
          userId
        )
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: 'Obtained all organizations',
        requestId,
        userId,
        metadata: {
          duration
        }
      })
      res.status(200).json(results)
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.error({
        message: 'Failed to get all organizations',
        requestId,
        userId,
        metadata: {
          duration,
          error: error instanceof Error ? error.message : String(error)
        }
      })
      res.status(500).json({ error: 'Error while getting all organizations' })
    }
  }
)

/**
 * @swagger
 * /organizations/status-check:
 *   get:
 *     summary: Check organizations status for errors
 *     description: Checks if any organizations have a status field set to "error" (case-insensitive) and returns statistics about the organizations' health status.
 *     tags:
 *       - Organization
 *     responses:
 *       200:
 *         description: Organizations status check completed successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 hasErrors:
 *                   type: boolean
 *                   description: Whether any organizations have error status
 *                   example: true
 *                 errorCount:
 *                   type: number
 *                   description: Number of organizations with error status
 *                   example: 3
 *                 totalOrganizations:
 *                   type: number
 *                   description: Total number of organizations checked
 *                   example: 25
 *               required:
 *                 - hasErrors
 *                 - errorCount
 *                 - totalOrganizations
 *             example:
 *               hasErrors: true
 *               errorCount: 3
 *               totalOrganizations: 25
 *       500:
 *         description: Failed to check organizations status.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while checking organizations status"
 */
router.get(
  '/status-check',
  async (
    req: Request,
    res: Response<
      | { hasErrors: boolean; errorCount: number; totalOrganizations: number }
      | { error: string }
    >
  ) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    try {
      const results =
        await res.locals.environment.organizationsController.checkOrganizationsStatus(
          requestId,
          userId
        )

      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: 'Organizations status check completed',
        requestId,
        userId,
        metadata: {
          duration,
          hasErrors: results.hasErrors,
          errorCount: results.errorCount,
          totalOrganizations: results.totalOrganizations
        }
      })

      res.status(200).json(results)
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.error({
        message: 'Failed to check organizations status',
        requestId,
        userId,
        metadata: {
          duration,
          error: error instanceof Error ? error.message : String(error)
        }
      })
      res
        .status(500)
        .json({ error: 'Error while checking organizations status' })
    }
  }
)

/**
 * @swagger
 * /organizations/{org_id}:
 *   get:
 *     summary: Get organization details by ID
 *     description: Retrieves detailed information about a specific organization by its ID, including enriched connection data (frequency and time) when available.
 *     tags:
 *       - Organization
 *     parameters:
 *       - in: path
 *         name: org_id
 *         required: true
 *         description: The unique identifier of the organization to retrieve.
 *         schema:
 *           type: string
 *           example: "org_123"
 *     responses:
 *       200:
 *         description: Organization details retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Unique identifier for the organization
 *                   example: "org_123"
 *                 name:
 *                   type: string
 *                   description: Organization name
 *                   example: "Acme Healthcare"
 *                 description:
 *                   type: string
 *                   description: Organization description
 *                   example: "Healthcare provider with multiple locations"
 *                 connectionId:
 *                   type: string
 *                   description: EHR connection identifier
 *                   example: "conn_456"
 *                 ehrVendorId:
 *                   type: string
 *                   description: EHR vendor identifier
 *                   example: "vendor_123"
 *                 status:
 *                   type: string
 *                   description: Organization status
 *                   example: "Active"
 *                 createdAt:
 *                   type: string
 *                   format: date-time
 *                   description: Creation timestamp
 *                   example: "2024-06-10T10:15:30Z"
 *                 updatedAt:
 *                   type: string
 *                   format: date-time
 *                   description: Last update timestamp
 *                   example: "2024-06-10T10:15:30Z"
 *                 administrators:
 *                   type: array
 *                   items:
 *                     type: string
 *                   description: Array of administrator IDs
 *                   example: ["admin_1", "admin_2"]
 *                 frequency:
 *                   type: string
 *                   description: Data sync frequency (enriched from EHR connection when available)
 *                   example: "daily"
 *                   enum: ["every 12 hours", "daily", "hourly"]
 *                 frequencyStartTime:
 *                   type: string
 *                   description: Sync start time (enriched from EHR connection when available)
 *                   example: "02:00:00"
 *                   pattern: "^\\d{2}:\\d{2}:\\d{2}$"
 *               required:
 *                 - id
 *                 - name
 *                 - description
 *                 - ehrVendorId
 *                 - connectionId
 *                 - status
 *                 - createdAt
 *                 - updatedAt
 *       500:
 *         description: Failed to retrieve organization details.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while getting details for org_id: org_123. Organization not found"
 */

router.get(
  '/:org_id',
  async (
    req: Request,
    res: Response<OrganizationDomain.Organization | { error: string }>
  ) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const orgId = req.params.org_id
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    try {
      const results =
        await res.locals.environment.organizationsController.getOrganizationDetails(
          orgId,
          requestId,
          userId
        )

      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: `Obtained organization details for org_id: ${orgId}`,
        requestId,
        userId,
        metadata: {
          duration
        }
      })

      res.status(200).json(results)
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      const statusCode = (error as any)?.status || 500
      logger.error({
        message: 'Failed to get organization details',
        requestId,
        userId,
        metadata: {
          orgId,
          duration,
          error: error instanceof Error ? error.message : String(error)
        }
      })
      res.status(statusCode).json({
        error: `Error while getting details for org_id: ${orgId}. ${errorMessage}`
      })
    }
  }
)
/**
 * @swagger
 * /organizations/create:
 *   post:
 *     summary: Create a new organization with EHR connection
 *     description: Creates a new organization along with its EHR connection details. Only SQL connections are supported currently.
 *     tags:
 *       - Organization
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - connection
 *               - ehr_vendor_id
 *               - administrators
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 description: Organization name
 *                 example: "Acme Healthcare"
 *               description:
 *                 type: string
 *                 description: Organization description (optional)
 *                 example: "Healthcare provider with multiple locations"
 *               ehr_vendor_id:
 *                 type: string
 *                 minLength: 1
 *                 description: EHR vendor identifier (snake_case)
 *                 example: "vendor_123"
 *               administrators:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: string
 *                   format: email
 *                 description: Array of administrator email addresses (minimum 1 required)
 *                 example: ["admin@healthcare.com", "manager@healthcare.com"]
 *               notes:
 *                 type: boolean
 *                 description: Whether to enable notes for this organization (optional)
 *                 example: false
 *               connection:
 *                 type: object
 *                 required:
 *                   - name
 *                   - type
 *                   - frequency
 *                   - time
 *                   - config
 *                 properties:
 *                   id:
 *                     type: string
 *                     description: Connection ID (optional)
 *                     example: "conn_123"
 *                   name:
 *                     type: string
 *                     minLength: 1
 *                     description: Connection name
 *                     example: "Acme DB Connection"
 *                   type:
 *                     type: string
 *                     enum: ["sql"]
 *                     description: Connection type (only SQL supported)
 *                     example: "sql"
 *                   frequency:
 *                     type: string
 *                     enum: ["hourly", "daily", "every 12 hours"]
 *                     description: Data sync frequency
 *                     example: "daily"
 *                   time:
 *                     type: string
 *                     pattern: "^\\d{2}:\\d{2}:\\d{2}$"
 *                     description: Sync start time in HH:MM:SS format (must be in half-hour increments)
 *                     example: "02:00:00"
 *                   config:
 *                     type: object
 *                     required:
 *                       - host
 *                       - port
 *                       - user
 *                       - password
 *                       - database
 *                     properties:
 *                       host:
 *                         type: string
 *                         description: Database host
 *                         example: "db.acme.com"
 *                       port:
 *                         type: number
 *                         minimum: 1
 *                         maximum: 65535
 *                         description: Database port
 *                         example: 5432
 *                       user:
 *                         type: string
 *                         description: Database username
 *                         example: "dbuser"
 *                       password:
 *                         type: string
 *                         description: Database password
 *                         example: "dbpass123"
 *                       database:
 *                         type: string
 *                         description: Database name
 *                         example: "acme_ehr"
 *           example:
 *             name: "Acme Healthcare"
 *             description: "Healthcare provider with multiple locations"
 *             ehr_vendor_id: "vendor_123"
 *             administrators: ["admin@healthcare.com", "manager@healthcare.com"]
 *             notes: false
 *             connection:
 *               name: "Acme DB Connection"
 *               type: "sql"
 *               frequency: "daily"
 *               time: "02:00:00"
 *               config:
 *                 host: "db.acme.com"
 *                 port: 5432
 *                 user: "dbuser"
 *                 password: "dbpass123"
 *                 database: "acme_ehr"
 *     responses:
 *       200:
 *         description: Organization created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Unique identifier for the created organization
 *                   example: "org_123"
 *                 name:
 *                   type: string
 *                   description: Organization name
 *                   example: "Acme Healthcare"
 *                 description:
 *                   type: string
 *                   description: Organization description
 *                   example: "Healthcare provider with multiple locations"
 *                 connection_id:
 *                   type: string
 *                   description: ID of the created EHR connection (snake_case)
 *                   example: "conn_456"
 *                 ehr_vendor_id:
 *                   type: string
 *                   description: EHR vendor identifier (snake_case)
 *                   example: "vendor_123"
 *                 administrators:
 *                   type: array
 *                   items:
 *                     type: string
 *                   description: Array of administrator email addresses
 *                   example: ["admin@healthcare.com", "manager@healthcare.com"]
 *                 notes:
 *                   type: boolean
 *                   description: Whether notes are enabled
 *                   example: false
 *                 status:
 *                   type: string
 *                   description: Organization status
 *                   example: "Active"
 *                 created_at:
 *                   type: string
 *                   format: date-time
 *                   description: Creation timestamp (snake_case)
 *                   example: "2024-06-10T10:15:30Z"
 *                 updated_at:
 *                   type: string
 *                   format: date-time
 *                   nullable: true
 *                   description: Last update timestamp (snake_case)
 *                   example: "2024-06-10T10:15:30Z"
 *                 frequency:
 *                   type: string
 *                   description: Data sync frequency (legacy field for backward compatibility)
 *                   example: "daily"
 *                 frequency_start_time:
 *                   type: string
 *                   description: Sync start time (legacy field for backward compatibility)
 *                   example: "02:00:00"
 *               required:
 *                 - id
 *                 - name
 *                 - connection_id
 *                 - ehr_vendor_id
 *                 - status
 *                 - created_at
 *                 - updated_at
 *             example:
 *               id: "org_123"
 *               name: "Acme Healthcare"
 *               description: "Healthcare provider with multiple locations"
 *               connection_id: "conn_456"
 *               ehr_vendor_id: "vendor_123"
 *               administrators: ["admin@healthcare.com"]
 *               notes: false
 *               status: "Active"
 *               created_at: "2024-06-10T10:15:30Z"
 *               updated_at: "2024-06-10T10:15:30Z"
 *               frequency: "daily"
 *               frequency_start_time: "02:00:00"
 *       400:
 *         description: Invalid request data or validation error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while creating organization: Invalid EHR vendor ID provided"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while creating organization: Database connection failed"
 */
router.post(
  '/create',
  validateBody(OrganizationDomain.validators.OrganizationCreateRequestSchema),
  async (
    req: Request,
    res: Response<OrganizationDomain.Organization | { error: string }>
  ) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    try {
      // req.body is now validated by middleware
      const organizationData =
        req.body as OrganizationDomain.OrganizationCreateRequest

      const result =
        await res.locals.environment.organizationsController.createOrganization(
          organizationData,
          requestId,
          userId
        )

      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: 'Organization creation completed',
        requestId,
        userId,
        metadata: {
          duration,
          organizationId: result.id
        }
      })

      res.status(200).json(result)
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      const statusCode = (error as any)?.status || 500
      logger.error({
        message: 'Failed to create organization',
        requestId,
        userId,
        metadata: {
          duration,
          error: error instanceof Error ? error.message : String(error)
        }
      })
      res.status(statusCode).json({
        error: `Error while creating organization: ${errorMessage}`
      })
    }
  }
)

/**
 * @swagger
 * /organizations/{org_id}:
 *   delete:
 *     summary: Delete an organization and its EHR connection
 *     description: Deletes an organization by its ID. If the organization has an associated EHR connection, it will also be deleted. The operation continues even if connection deletion fails.
 *     tags:
 *       - Organization
 *     parameters:
 *       - in: path
 *         name: org_id
 *         required: true
 *         description: The unique identifier of the organization to delete.
 *         schema:
 *           type: string
 *           example: "org_123"
 *     responses:
 *       200:
 *         description: Organization deleted successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   description: Success message indicating what was deleted
 *                   example: "Organization org_123 and connection deleted successfully"
 *               required:
 *                 - success
 *                 - message
 *       500:
 *         description: Failed to delete organization.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error deleting org_id: org_123"
 */
router.delete('/:org_id', async (req: Request, res: Response) => {
  const logger = res.locals.environment.logger
  const start = performance.now()
  const orgId = req.params.org_id
  const requestId = (req.headers['x-request-id'] as string) || 'unknown'
  const userId = (req as RequestWithAuth).userId

  try {
    const results =
      await res.locals.environment.organizationsController.deleteOrganization(
        orgId,
        requestId,
        userId
      )

    const duration = `${(performance.now() - start).toFixed(2)}ms`
    logger.info({
      message: `Deleted org_id: ${orgId}`,
      requestId,
      userId,
      metadata: {
        duration
      }
    })

    res.status(200).json(results)
  } catch (error) {
    const duration = `${(performance.now() - start).toFixed(2)}ms`
    const errorMessage = error instanceof Error ? error.message : String(error)
    const statusCode = (error as any)?.status || 500
    logger.error({
      message: 'Failed to delete organization',
      requestId,
      userId,
      metadata: {
        orgId,
        duration,
        error: error instanceof Error ? error.message : String(error)
      }
    })
    res
      .status(statusCode)
      .json({ error: `Error deleting org_id: ${orgId}. ${errorMessage}` })
  }
})

/**
 * @swagger
 * /organizations/{org_id}:
 *   put:
 *     summary: Update an organization
 *     description: Updates an existing organization by its ID. All fields except the organization ID can be updated.
 *     tags:
 *       - Organization
 *     parameters:
 *       - in: path
 *         name: org_id
 *         required: true
 *         description: The unique identifier of the organization to update.
 *         schema:
 *           type: string
 *           example: "org_123"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - ehr_vendor_id
 *               - connection_id
 *               - administrators
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 description: Organization name
 *                 example: "Updated Healthcare Center"
 *               description:
 *                 type: string
 *                 description: Organization description (optional)
 *                 example: "Updated healthcare provider description"
 *               ehr_vendor_id:
 *                 type: string
 *                 minLength: 1
 *                 description: EHR vendor identifier (snake_case)
 *                 example: "vendor_456"
 *               connection_id:
 *                 type: string
 *                 description: EHR connection identifier (snake_case)
 *                 example: "conn_789"
 *               administrators:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: string
 *                   format: email
 *                 description: Array of administrator email addresses (minimum 1 required)
 *                 example: ["admin@updated.com", "manager@updated.com"]
 *               notes:
 *                 type: boolean
 *                 description: Whether notes are enabled for this organization (optional)
 *                 example: true
 *           example:
 *             name: "Updated Healthcare Center"
 *             description: "Updated healthcare provider description"
 *             ehr_vendor_id: "vendor_456"
 *             connection_id: "conn_789"
 *             administrators: ["admin@updated.com", "manager@updated.com"]
 *             notes: true
 *     responses:
 *       200:
 *         description: Organization updated successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Unique identifier for the organization
 *                   example: "org_123"
 *                 name:
 *                   type: string
 *                   description: Organization name
 *                   example: "Updated Healthcare Center"
 *                 description:
 *                   type: string
 *                   description: Organization description
 *                   example: "Updated healthcare provider description"
 *                 connection_id:
 *                   type: string
 *                   description: EHR connection identifier (snake_case)
 *                   example: "conn_789"
 *                 ehr_vendor_id:
 *                   type: string
 *                   description: EHR vendor identifier (snake_case)
 *                   example: "vendor_456"
 *                 administrators:
 *                   type: array
 *                   items:
 *                     type: string
 *                   description: Array of administrator email addresses
 *                   example: ["admin@updated.com", "manager@updated.com"]
 *                 notes:
 *                   type: boolean
 *                   description: Whether notes are enabled
 *                   example: true
 *                 status:
 *                   type: string
 *                   description: Organization status
 *                   example: "Active"
 *                 created_at:
 *                   type: string
 *                   format: date-time
 *                   description: Creation timestamp (snake_case)
 *                   example: "2024-06-10T09:00:00Z"
 *                 updated_at:
 *                   type: string
 *                   format: date-time
 *                   nullable: true
 *                   description: Last update timestamp (snake_case)
 *                   example: "2024-06-10T10:15:30Z"
 *                 frequency:
 *                   type: string
 *                   description: Data sync frequency (legacy field for backward compatibility)
 *                   example: "daily"
 *                 frequency_start_time:
 *                   type: string
 *                   description: Sync start time (legacy field for backward compatibility)
 *                   example: "02:00:00"
 *               required:
 *                 - id
 *                 - name
 *                 - connection_id
 *                 - ehr_vendor_id
 *                 - status
 *                 - created_at
 *                 - updated_at
 *             example:
 *               id: "org_123"
 *               name: "Updated Healthcare Center"
 *               description: "Updated healthcare provider description"
 *               connection_id: "conn_789"
 *               ehr_vendor_id: "vendor_456"
 *               administrators: ["admin@updated.com"]
 *               notes: true
 *               status: "Active"
 *               created_at: "2024-06-10T09:00:00Z"
 *               updated_at: "2024-06-10T10:15:30Z"
 *               frequency: "daily"
 *               frequency_start_time: "02:00:00"
 *       400:
 *         description: Validation error or invalid request.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while updating organization: Name is required"
 *       500:
 *         description: Internal server error.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while updating organization: Database connection failed"
 */
router.put(
  '/:id',
  withValidators({
    method: 'put',
    path: '/organizations/{id}',
    summary: 'Update an organization',
    params: {
      description: 'Path parameters',
      schema: OrganizationDomain.validators.OrganizationIdParamsSchema
    },
    body: {
      description: 'Request body',
      schema: OrganizationDomain.validators.OrganizationUpdateRequestSchema
    },
    response: {
      description: 'Successful response',
      schema: OrganizationDomain.validators.OrganizationUpdateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Updated organization',
      onError: 'Failed to update organization'
    }
  })(async ({ params, body, locals, send, userContext }) => {
    const result =
      await locals.environment.organizationsController.updateOrganization(
        params.id,
        body,
        userContext.requestId,
        userContext.userId
      )
    send(result)
  })
)

/**
 * @swagger
 * /organizations/{id}/notes:
 *   post:
 *     summary: Toggle notes for an organization
 *     description: Enables or disables notes for a specific organization.
 *     tags:
 *       - Organization
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: The unique identifier of the organization.
 *         schema:
 *           type: string
 *           example: "org_123"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               enabled:
 *                 type: boolean
 *                 description: Whether to enable or disable notes for the organization.
 *                 example: true
 *     responses:
 *       200:
 *         description: Successfully toggled notes for the organization.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   description: Success message indicating the new state of notes
 *                   example: "Notes enabled for organization org_123"
 *       404:
 *         description: Organization not found.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Organization {org_id} not found"
 *       500:
 *         description: Internal server error.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Internal server error"
 * */
router.post(
  '/:id/notes',
  withValidators({
    method: 'post',
    path: '/organizations/{id}/notes',
    summary: 'Toggle notes for an organization',
    params: {
      description: 'Path parameters',
      schema: OrganizationDomain.validators.OrganizationIdParamsSchema
    },
    body: {
      description: 'Request body',
      schema: OrganizationDomain.validators.OrganizationEhrNotesGetRequestSchema
    },
    response: {
      description: 'Successful response',
      schema:
        OrganizationDomain.validators.OrganizationEhrNotesGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Toggled organization notes',
      onError: 'Failed to toggle organization notes'
    }
  })(async ({ params, body, locals, send, userContext }) => {
    const result = await locals.environment.organizationsController.claimNotes(
      params.id,
      body,
      userContext.requestId,
      userContext.userId
    )
    send(result)
  })
)

export { router as organizationRouter }
