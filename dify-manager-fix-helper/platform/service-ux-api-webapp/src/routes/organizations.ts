import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { limiterConfig } from '@/src/config'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'

const router = Router()

router.use(requireAuth)

const limiter = rateLimit({
  windowMs: limiterConfig.windowMs,
  max: limiterConfig.max
})

router.use(limiter)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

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
 */
router.get(
  '/ehr-vendors',
  withValidators({
    method: 'get',
    path: '/organizations/ehr-vendors',
    summary: 'Get a list of EHR vendors',
    response: {
      description: 'Return EHR vendors list',
      schema: EHRVendorDomain.validators.EHRVendorsListGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Retrieved EHR vendors details',
      onError: 'Failed to get ehr vendor details'
    }
  })(async ({ locals, send }) => {
    const result =
      await locals.environment.organizationsController.getEHRVendors()
    send(result)
  })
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
 */
router.get(
  '/all',
  withValidators({
    method: 'get',
    path: '/organizations/all',
    summary: 'Get a list of organizations',
    response: {
      description: 'Return organization list',
      schema:
        OrganizationDomain.validators.OrganizationSummaryGetResponseSchema.array()
    },
    loggerMessages: {
      onSuccess: 'Obtained all organizations',
      onError: 'Failed to get all organizations'
    }
  })(async ({ locals, userContext, send }) => {
    const results =
      await locals.environment.organizationsController.getAllOrganizations(
        userContext.requestId,
        userContext.userId
      )
    send(results)
  })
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
 */
router.get(
  '/status-check',
  withValidators({
    method: 'get',
    path: '/organizations/status-check',
    summary: 'Check organizations status',
    response: {
      description: 'Return organizations status',
      schema:
        OrganizationDomain.validators.OrganizationStatusCheckResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Organizations status check completed',
      onError: 'Failed to check organizations status'
    }
  })(async ({ locals, userContext, send }) => {
    const results =
      await locals.environment.organizationsController.checkOrganizationsStatus(
        userContext.requestId,
        userContext.userId
      )
    send(results)
  })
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
 */
router.get(
  '/:id',
  withValidators({
    method: 'get',
    path: '/organizations/:id',
    summary: 'Get organization details',
    params: {
      schema: OrganizationDomain.validators.OrganizationIdParamsSchema
    },
    response: {
      description: 'Return organizations status',
      schema: OrganizationDomain.validators.OrganizationSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully obtained organization details',
      onError: 'Failed to get organization details'
    }
  })(async ({ params, locals, userContext, send }) => {
    const results =
      await locals.environment.organizationsController.getOrganizationDetails(
        params.id,
        userContext.requestId,
        userContext.userId
      )
    send(results)
  })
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
 */
router.post(
  '/create',
  withValidators({
    method: 'post',
    path: '/organizations/create',
    summary: 'Create a new organization',
    body: {
      schema: OrganizationDomain.validators.OrganizationCreateRequestSchema
    },
    response: {
      schema: OrganizationDomain.validators.OrganizationCreateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Organization creation completed',
      onError: 'Failed to create organization'
    }
  })(async ({ body, locals, userContext, send }) => {
    const results =
      await locals.environment.organizationsController.createOrganization(
        body,
        userContext.requestId,
        userContext.userId
      )
    send(results)
  })
)

/**
 * @swagger
 * /organizations/{id}:
 *   delete:
 *     summary: Delete an organization and its EHR connection
 *     description: Deletes an organization by its ID. If the organization has an associated EHR connection, it will also be deleted. The operation continues even if connection deletion fails.
 *     tags:
 *       - Organization
 *     parameters:
 *       - in: path
 *         name: id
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
 */
router.delete(
  '/:id',
  withValidators({
    method: 'delete',
    path: '/organizations/:id',
    summary: 'Delete an organization',
    params: {
      schema: OrganizationDomain.validators.OrganizationIdParamsSchema
    },
    response: {
      schema: OrganizationDomain.validators.OrganizationDeleteResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted organization',
      onError: 'Failed to delete organization'
    }
  })(async ({ params, locals, userContext, send }) => {
    const results =
      await locals.environment.organizationsController.deleteOrganization(
        params.id,
        userContext.requestId,
        userContext.userId
      )
    send(results)
  })
)

/**
 * @swagger
 * /organizations/{id}:
 *   put:
 *     summary: Update an organization
 *     description: Updates an existing organization by its ID. All fields except the organization ID can be updated.
 *     tags:
 *       - Organization
 *     parameters:
 *       - in: path
 *         name: id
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
 *               administrators:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: string
 *                   format: email
 *                 description: Array of administrator email addresses (minimum 1 required)
 *                 example: ["admin@updated.com", "manager@updated.com"]
 *           example:
 *             name: "Updated Healthcare Center"
 *             description: "Updated healthcare provider description"
 *             ehr_vendor_id: "vendor_456"
 *             administrators: ["admin@updated.com", "manager@updated.com"]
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
  })(async ({ params, body, locals, userContext, send }) => {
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
  })(async ({ params, body, locals, userContext, send }) => {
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
