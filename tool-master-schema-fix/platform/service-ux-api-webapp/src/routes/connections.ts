import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'

const router = Router()

router.use(requireAuth)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

const connectionTestResponseSchema = {
  description: 'Return connection test result',
  schema: ConnectionDomain.validators.ConnectionTestResponseSchema
}

const connectionTestLoggerMessages = {
  onSuccess: 'Successfully tested EHR system connection',
  onError: 'Failed to test EHR system connection'
}

/**
 * @swagger
 * /connections:
 *   get:
 *     summary: Get connections list with ListParams
 *     description: Retrieve connections list using ListParams query parameters for filtering, sorting, pagination, and distinct values.
 *     tags:
 *       - Connections
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [offset]
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number for offset pagination
 *       - in: query
 *         name: size
 *         schema:
 *           type: integer
 *         description: Number of connections per page
 *       - in: query
 *         name: filter[]
 *         schema:
 *           type: string
 *         description: ListParams filter expression(s)
 *       - in: query
 *         name: filterOr[]
 *         schema:
 *           type: string
 *         description: ListParams OR filter expression(s)
 *       - in: query
 *         name: sort[]
 *         schema:
 *           type: string
 *         description: ListParams sort expression(s)
 *       - in: query
 *         name: distinct[]
 *         schema:
 *           type: string
 *         description: ListParams distinct field expression(s)
 *     responses:
 *       200:
 *         description: Successfully retrieved connections list
 */
router.get(
  '/',
  withValidators({
    method: 'get',
    path: '/connections',
    summary: 'Get connections list',
    query: {
      description: 'List parameters',
      schema: ConnectionDomain.validators.ConnectionGetListParamsSchema
    },
    response: {
      description: 'Connections list retrieved successfully',
      schema: ConnectionDomain.validators.ConnectionGetListParamsResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully obtained connections list',
      onError: 'Failed to get connections list'
    }
  })(async ({ send, query, locals, userContext }) => {
    const result = await locals.environment.connectionController.getConnections(
      query,
      userContext
    )

    send(result)
  })
)

/**
 * @swagger
 * /connections/test-connection:
 *   post:
 *     summary: Test EHR system connection
 *     description: |
 *       Tests the connection to an Electronic Health Record (EHR) system.
 *       Supports both SQL-based and SMB-based connections with different authentication methods.
 *
 *       **SQL Connection**: Requires host, port, user, password, and optional database
 *       **SMB Connection**: Requires host, share, port, user, and password
 *     tags:
 *       - Connections
 *     requestBody:
 *       required: true
 *       description: Connection configuration for the EHR system
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ConnectionTestRequest'
 *           examples:
 *             sql_connection:
 *               summary: SQL-based EHR Connection
 *               description: Example of connecting to SQL-based EHR system
 *               value:
 *                 name: "Hospital SQL Connection"
 *                 type: "sql"
 *                 frequency: "daily"
 *                 config:
 *                   type: "sql"
 *                   host: "db.hospital.com"
 *                   port: 5432
 *                   user: "ehr-user"
 *                   password: "ehr-password"
 *                   database: "ehr_database"
 *             smb_connection:
 *               summary: SMB File Share Connection
 *               description: Example of connecting to SMB file share for clinical documents
 *               value:
 *                 name: "Hospital File Share"
 *                 type: "smb"
 *                 frequency: "daily"
 *                 config:
 *                   type: "smb"
 *                   host: "fileserver.hospital.com"
 *                   share: "nextgen-claims"
 *                   port: 445
 *                   user: "HOSPITAL\\fileaccess"
 *                   password: "c21iLXBhc3N3b3Jk"
 *     responses:
 *       200:
 *         description: Connection test completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TestConnectionResponse'
 *             examples:
 *               success:
 *                 summary: Successful connection
 *                 value:
 *                   success: true
 *                   message: "Connection to EHR system verified successfully"
 *               failure:
 *                 summary: Failed connection
 *                 value:
 *                   success: false
 *                   message: "Connection failed: Authentication error"
 *                   error: "UNAUTHORIZED"
 *
 * components:
 *   schemas:
 *     ConnectionTestRequest:
 *       type: object
 *       required:
 *         - name
 *         - type
 *         - frequency
 *         - config
 *       properties:
 *         name:
 *           type: string
 *           description: Name of the connection
 *           minLength: 1
 *           example: "Hospital EHR Connection"
 *         type:
 *           type: string
 *           description: Type of the connection (SQL or SMB)
 *           enum: [sql, smb]
 *           example: "sql"
 *         frequency:
 *           type: string
 *           description: How often the connection should be used for data synchronization
 *           enum: [hourly, daily, "every 12 hours"]
 *           example: "daily"
 *         config:
 *           oneOf:
 *             - $ref: '#/components/schemas/SQLConnectionConfig'
 *             - $ref: '#/components/schemas/SMBConnectionConfig'
 *           discriminator:
 *             propertyName: type
 *       additionalProperties: false
 *
 *     ConnectionData:
 *       type: object
 *       required:
 *         - name
 *         - type
 *         - frequency
 *         - config
 *       properties:
 *         id:
 *           type: string
 *           description: Optional connection ID for updates
 *           example: "conn-12345"
 *         name:
 *           type: string
 *           description: Name of the connection
 *           minLength: 1
 *           example: "Hospital EHR Connection"
 *         type:
 *           type: string
 *           description: Type of the connection (SQL or SMB)
 *           enum: [sql, smb]
 *           example: "sql"
 *         frequency:
 *           type: string
 *           description: How often the connection should be used for data synchronization
 *           enum: [hourly, daily, "every 12 hours"]
 *           example: "daily"
 *         config:
 *           oneOf:
 *             - $ref: '#/components/schemas/SQLConnectionConfig'
 *             - $ref: '#/components/schemas/SMBConnectionConfig'
 *           discriminator:
 *             propertyName: type
 *       additionalProperties: false
 *
 *     SQLConnectionConfig:
 *       type: object
 *       required:
 *         - type
 *         - host
 *         - port
 *         - user
 *         - password
 *         - database
 *       properties:
 *         type:
 *           type: string
 *           enum: [sql]
 *           description: Connection type identifier
 *         host:
 *           type: string
 *           description: The database server hostname or IP address
 *           example: "db.hospital.com"
 *         port:
 *           type: integer
 *           minimum: 1
 *           maximum: 65535
 *           description: Port number for the database server
 *           example: 5432
 *         user:
 *           type: string
 *           description: Username for database authentication
 *           example: "ehr-user"
 *         password:
 *           type: string
 *           format: password
 *           description: Password for database authentication
 *           example: "ehr-password"
 *         database:
 *           type: string
 *           description: Target database name
 *           example: "ehr_database"
 *       additionalProperties: false
 *
 *     SMBConnectionConfig:
 *       type: object
 *       required:
 *         - type
 *         - host
 *         - share
 *         - port
 *         - user
 *         - password
 *       properties:
 *         type:
 *           type: string
 *           enum: [smb]
 *           description: Connection type identifier
 *         host:
 *           type: string
 *           description: SMB server hostname or IP address (without UNC prefix)
 *           example: "fileserver.hospital.com"
 *         share:
 *           type: string
 *           description: SMB share name used for file operations
 *           example: "nextgen-claims"
 *         port:
 *           type: integer
 *           minimum: 1
 *           maximum: 65535
 *           description: SMB server port number (default 445 for SMB, 139 for legacy)
 *           default: 445
 *           example: 445
 *         user:
 *           type: string
 *           description: SMB username for authentication (format DOMAIN\\user or user@domain)
 *           example: "HOSPITAL\\fileaccess"
 *         password:
 *           type: string
 *           format: password
 *           description: SMB password for authentication (base64 encoded)
 *           example: "c21iLXBhc3N3b3Jk"
 *       additionalProperties: false
 *
 *     TestConnectionResponse:
 *       type: object
 *       required:
 *         - success
 *         - message
 *       properties:
 *         success:
 *           type: boolean
 *           description: Indicates whether the connection test was successful
 *           example: true
 *         message:
 *           type: string
 *           description: Human-readable message describing the connection test result
 *           example: "Connection to EHR system verified successfully"
 *         error:
 *           type: string
 *           description: Error code when connection fails (only present when success is false)
 *           example: "UNAUTHORIZED"
 *       additionalProperties: false
 *
 *     ConnectionDocument:
 *       allOf:
 *         - $ref: '#/components/schemas/ConnectionData'
 *         - type: object
 *           required:
 *             - id
 *             - created_at
 *           properties:
 *             id:
 *               type: string
 *               description: Unique identifier for the connection
 *               example: "conn-12345"
 *             created_at:
 *               type: string
 *               format: date-time
 *               description: ISO 8601 timestamp when the connection was created
 *               example: "2025-07-01T10:00:00Z"
 *             updated_at:
 *               type: string
 *               format: date-time
 *               description: ISO 8601 timestamp when the connection was last updated (nullable)
 *               example: "2025-07-04T15:30:00Z"
 *               nullable: true
 *             last_processed_at:
 *               type: string
 *               format: date-time
 *               description: ISO 8601 timestamp when the connection was last successfully processed (nullable)
 *               example: "2025-07-03T02:00:00Z"
 *               nullable: true
 *             error:
 *               type: string
 *               description: Last error message if the connection failed (nullable)
 *               example: "Connection timeout"
 *               nullable: true
 *           additionalProperties: false
 */
router.post(
  '/test-connection',
  withValidators({
    method: 'post',
    path: '/connections/test-connection',
    summary: 'Test EHR system connection',
    body: {
      schema: ConnectionDomain.validators.ConnectionTestRequestSchema
    },
    response: connectionTestResponseSchema,
    loggerMessages: connectionTestLoggerMessages
  })(async ({ body, locals, userContext, send }) => {
    const results =
      await locals.environment.connectionController.testConnection(
        body,
        userContext.requestId,
        userContext.userId
      )

    send(results)
  })
)

/**
 * @swagger
 * /connections/test-connection/{orgId}/{connectionId}:
 *   get:
 *     summary: Test existing EHR connection by ID
 *     description: |
 *       Tests an existing connection stored in the system by its organization ID and connection ID.
 *       Retrieves the connection details from storage via the EHRConnectionService,
 *       and performs the same connection test as the POST endpoint.
 *     tags:
 *       - Connections
 *     parameters:
 *       - in: path
 *         name: orgId
 *         required: true
 *         description: The organization ID that owns the connection
 *         schema:
 *           type: string
 *           example: "org-12345"
 *       - in: path
 *         name: connectionId
 *         required: true
 *         description: The ID of the stored connection to test
 *         schema:
 *           type: string
 *           example: "conn-12345"
 *     responses:
 *       200:
 *         description: Connection test completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TestConnectionResponse'
 *             examples:
 *               success:
 *                 summary: Successful connection test
 *                 value:
 *                   success: true
 *                   message: "Connection to EHR system verified successfully"
 *               failure:
 *                 summary: Failed connection test
 *                 value:
 *                   success: false
 *                   message: "Connection failed: Authentication error"
 *                   error: "UNAUTHORIZED"
 */
router.get(
  '/test-connection/:orgId/:connectionId',
  withValidators({
    method: 'get',
    path: '/connections/test-connection/:orgId/:connectionId',
    summary: 'Test EHR system connection details with Org and Connection IDs',
    params: {
      schema: ConnectionDomain.validators.ConnectionOrgTestParamsSchema
    },
    response: connectionTestResponseSchema,
    loggerMessages: connectionTestLoggerMessages
  })(async ({ params, locals, userContext, send }) => {
    const results =
      await locals.environment.connectionController.testConnectionById(
        params.connectionId,
        params.orgId,
        userContext.requestId,
        userContext.userId
      )

    send(results)
  })
)

/**
 * @swagger
 * /connections/test-connection/{connectionId}:
 *   patch:
 *     summary: Test connection with partial updates
 *     description: |
 *       Tests a connection with partial field updates merged with the existing stored connection.
 *       This allows testing changes to host, share, port, user, database without providing the password.
 *       The backend retrieves the existing connection, merges the provided updates, and tests the merged connection.
 *
 *       **Use case**: When editing a connection in the UI with a locked password field,
 *       this endpoint allows testing the modified fields while keeping the stored password.
 *     tags:
 *       - Connections
 *     parameters:
 *       - in: path
 *         name: connectionId
 *         required: true
 *         description: The ID of the stored connection to test with updates
 *         schema:
 *           type: string
 *           example: "conn-12345"
 *     requestBody:
 *       required: true
 *       description: Partial connection updates to merge with existing connection before testing
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 description: Connection name (optional)
 *               type:
 *                 type: string
 *                 enum: [sql, smb]
 *                 description: Connection type (optional)
 *               frequency:
 *                 type: string
 *                 enum: [daily, weekly, monthly, quarterly]
 *                 description: Sync frequency (optional)
 *               config:
 *                 type: object
 *                 description: Partial connection configuration (optional)
 *                 properties:
 *                   type:
 *                     type: string
 *                     enum: [sql, smb]
 *                   host:
 *                     type: string
 *                   share:
 *                     type: string
 *                   port:
 *                     type: number
 *                   user:
 *                     type: string
 *                   password:
 *                     type: string
 *                     description: If omitted, uses stored password
 *                   database:
 *                     type: string
 *           examples:
 *             test_with_new_host:
 *               summary: Test with only host changed
 *               value:
 *                 config:
 *                   type: "sql"
 *                   host: "new-db-host.example.com"
 *             test_with_host_and_port:
 *               summary: Test with host and port changed
 *               value:
 *                 config:
 *                   type: "sql"
 *                   host: "new-db-host.example.com"
 *                   port: 3306
 *     responses:
 *       200:
 *         description: Connection test completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TestConnectionResponse'
 *             examples:
 *               success:
 *                 summary: Successful connection test
 *                 value:
 *                   success: true
 *                   message: "Connection to EHR system verified successfully with updated configuration"
 *               failure:
 *                 summary: Failed connection test
 *                 value:
 *                   success: false
 *                   message: "Connection failed: Cannot resolve host 'new-db-host.example.com'"
 *                   error: "CONNECTION_ERROR"
 */
router.patch(
  '/test-connection/:connectionId',
  withValidators({
    method: 'patch',
    path: '/connections/test-connection/:connectionId',
    summary: 'Test EHR system connection with partial updates',
    params: {
      schema: ConnectionDomain.validators.ConnectionPartialTestParamsSchema
    },
    body: {
      schema: ConnectionDomain.validators.ConnectionPartialTestBodyWithOrgSchema
    },
    response: {
      description: 'Return connection test result',
      schema: ConnectionDomain.validators.ConnectionTestResponseSchema
    },
    loggerMessages: {
      onSuccess:
        'Successfully tested EHR system connection with partial updates',
      onError: 'Failed to test EHR system connection with partial updates'
    }
  })(async ({ params, body, locals, userContext, send }) => {
    const { orgId, ...partialUpdate } = body

    const results =
      await locals.environment.connectionController.testConnectionWithPartialUpdate(
        params.connectionId,
        partialUpdate,
        userContext.requestId,
        userContext.userId,
        orgId
      )

    send(results)
  })
)

/**
 * @swagger
 * /connections/{connectionId}:
 *   get:
 *     summary: Get connection details by ID
 *     description: |
 *       Retrieves the connection details stored in the system by its connection ID.
 *       Returns the connection configuration that can be used for EHR system integration.
 *       Supports both SQL-based and SMB-based connection types.
 *     tags:
 *       - Connections
 *     parameters:
 *       - in: path
 *         name: connectionId
 *         required: true
 *         description: The ID of the stored connection to retrieve
 *         schema:
 *           type: string
 *           example: "conn-12345"
 *     responses:
 *       200:
 *         description: Connection details retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ConnectionDocument'
 *             examples:
 *               sql_connection:
 *                 summary: SQL-based EHR Connection
 *                 value:
 *                   id: "conn-12345"
 *                   name: "Hospital SQL Connection"
 *                   type: "sql"
 *                   frequency: "daily"
 *                   config:
 *                     host: "db.hospital.com"
 *                     port: 5432
 *                     user: "ehr-user"
 *                     database: "ehr_database"
 *                   created_at: "2025-07-01T10:00:00Z"
 *                   updated_at: "2025-07-04T15:30:00Z"
 *                   last_processed_at: "2025-07-03T02:00:00Z"
 *                   error: null
 */
router.get(
  '/:connectionId',
  withValidators({
    method: 'get',
    path: '/connections/:connectionId',
    summary: 'Get EHR system connection details',
    params: {
      schema: ConnectionDomain.validators.ConnectionParamsSchema
    },
    response: {
      description: 'Return connection details',
      schema: ConnectionDomain.validators.ConnectionGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved EHR system connection details',
      onError: 'Failed to retrieve EHR system connection details'
    }
  })(async ({ params, locals, userContext, send }) => {
    const results =
      await locals.environment.connectionController.getConnectionById(
        params.connectionId,
        userContext.requestId,
        userContext.userId
      )

    send(results)
  })
)

/**
 * @swagger
 * /connections/{connectionId}:
 *   put:
 *     summary: Update an existing connection by ID
 *     description: |
 *       Updates an existing connection configuration in the system.
 *       Supports updating both SQL-based and SMB-based connection types.
 *       All connection fields (name, type, frequency, time, config) can be updated.
 *     tags:
 *       - Connections
 *     parameters:
 *       - in: path
 *         name: connectionId
 *         required: true
 *         description: The ID of the connection to update
 *         schema:
 *           type: string
 *           example: "conn-12345"
 *     requestBody:
 *       required: true
 *       description: Updated connection configuration data
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ConnectionData'
 *           examples:
 *             sql_update:
 *               summary: Update SQL-based EHR Connection
 *               value:
 *                 name: "Updated Hospital SQL Connection"
 *                 type: "sql"
 *                 frequency: "daily"
 *                 config:
 *                   host: "updated-db.hospital.com"
 *                   port: 5432
 *                   user: "updated-ehr-user"
 *                   password: "updated-ehr-password"
 *                   database: "updated_ehr_database"
 *     responses:
 *       200:
 *         description: Connection updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ConnectionDocument'
 *             examples:
 *               updated_connection:
 *                 summary: Successfully updated connection
 *                 value:
 *                   id: "conn-12345"
 *                   name: "Updated Hospital SQL Connection"
 *                   type: "sql"
 *                   frequency: "daily"
 *                   config:
 *                     host: "updated-db.hospital.com"
 *                     port: 5432
 *                     user: "updated-ehr-user"
 *                     database: "updated_ehr_database"
 *                   created_at: "2025-07-01T10:00:00Z"
 *                   updated_at: "2025-07-04T15:30:00Z"
 *                   last_processed_at: null
 *                   error: null
 */
router.put(
  '/:connectionId',
  withValidators({
    method: 'put',
    path: '/connections/:connectionId',
    summary: 'Update EHR system connection',
    params: {
      schema: ConnectionDomain.validators.ConnectionParamsSchema
    },
    body: {
      schema: ConnectionDomain.validators.ConnectionDataSchema
    },
    response: {
      description: 'Return updated connection details',
      schema: ConnectionDomain.validators.ConnectionResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully updated EHR system connection',
      onError: 'Failed to update EHR system connection'
    }
  })(async ({ params, body, locals, userContext, send }) => {
    const results =
      await locals.environment.connectionController.updateConnection(
        params.connectionId,
        body,
        userContext.requestId,
        userContext.userId
      )

    send(results)
  })
)

/**
 * @swagger
 * /connections/{connectionId}:
 *   patch:
 *     summary: Partially update an existing connection by ID
 *     description: |
 *       Partially updates an existing connection configuration in the system.
 *       All fields are optional - only provided fields will be updated.
 *       Password is optional - if omitted, the existing password will be preserved.
 *
 *       **Use case**: When editing a connection in the UI, this endpoint allows
 *       updating connection details (host, port, user, database) without requiring
 *       the password to be provided again.
 *     tags:
 *       - Connections
 *     parameters:
 *       - in: path
 *         name: connectionId
 *         required: true
 *         description: The ID of the connection to update
 *         schema:
 *           type: string
 *           example: "conn-12345"
 *     requestBody:
 *       required: true
 *       description: Partial connection data (all fields optional)
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 description: Connection name (optional)
 *               type:
 *                 type: string
 *                 enum: [sql, smb]
 *                 description: Connection type (optional)
 *               frequency:
 *                 type: string
 *                 enum: [hourly, daily, "every 12 hours"]
 *                 description: Sync frequency (optional)
 *               orgId:
 *                 type: string
 *                 description: Optional organization context used to verify that the connection belongs to the organization
 *               config:
 *                 type: object
 *                 description: Partial connection configuration (optional)
 *                 properties:
 *                   type:
 *                     type: string
 *                     enum: [sql, smb]
 *                   host:
 *                     type: string
 *                   share:
 *                     type: string
 *                   port:
 *                     type: number
 *                   user:
 *                     type: string
 *                   password:
 *                     type: string
 *                     description: If omitted, existing password is preserved
 *                   database:
 *                     type: string
 *           examples:
 *             update_without_password:
 *               summary: Update host and port without changing password
 *               value:
 *                 name: "Updated SQL Connection"
 *                 type: "sql"
 *                 frequency: "daily"
 *                 config:
 *                   type: "sql"
 *                   host: "new-db-host.example.com"
 *                   port: 3306
 *                   user: "dbuser"
 *                   database: "mydb"
 *             update_with_password:
 *               summary: Update connection with new password
 *               value:
 *                 name: "Updated SQL Connection"
 *                 type: "sql"
 *                 frequency: "daily"
 *                 config:
 *                   type: "sql"
 *                   host: "new-db-host.example.com"
 *                   port: 3306
 *                   user: "dbuser"
 *                   password: "newpassword"
 *                   database: "mydb"
 *     responses:
 *       200:
 *         description: Connection updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ConnectionDocument'
 */
router.patch(
  '/:connectionId',
  withValidators({
    method: 'patch',
    path: '/connections/:connectionId',
    summary: 'Partially update EHR system connection',
    params: {
      schema: ConnectionDomain.validators.ConnectionParamsSchema
    },
    body: {
      schema: ConnectionDomain.validators.ConnectionUpdateRequestWithOrgSchema
    },
    response: {
      description: 'Return updated connection details',
      schema: ConnectionDomain.validators.ConnectionUpdateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully updated EHR system connection (partial)',
      onError: 'Failed to update EHR system connection (partial)'
    }
  })(async ({ params, body, locals, userContext, send }) => {
    const { orgId, ...connectionUpdate } = body
    const results =
      await locals.environment.connectionController.updateConnectionPartial(
        params.connectionId,
        connectionUpdate,
        userContext.requestId,
        userContext.userId,
        orgId
      )

    send(results)
  })
)

export { router as connectionsRouter }
