import { type Request, type Response, Router } from 'express'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { requireAuth } from '../middlewares/requireAuth'
import { validateBody } from '../middlewares/validate'
import type { RequestWithAuth } from '../types/auth'

const router = Router()

router.use(requireAuth)

/**
 * @swagger
 * /connections/test-connection:
 *   post:
 *     summary: Test EHR system connection
 *     description: |
 *       Tests the connection to an Electronic Health Record (EHR) system.
 *       Supports both SQL-based and API-based connections with different authentication methods.
 *
 *       **SQL Connection**: Requires host, port, user, password, and optional database
 *       **API Connection**: Requires url, auth_type, and headers with Authorization
 *     tags:
 *       - Connections
 *     parameters:
 *       - in: header
 *         name: x-request-id
 *         required: false
 *         description: Request ID for tracking purposes. If not provided, defaults to 'unknown'.
 *         schema:
 *           type: string
 *           example: "req-12345"
 *       - in: header
 *         name: x-user-id
 *         required: false
 *         description: User ID making the request.
 *         schema:
 *           type: string
 *           example: "user-67890"
 *     requestBody:
 *       required: true
 *       description: Connection configuration for the EHR system
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ConnectionData'
 *           examples:
 *             sql_connection:
 *               summary: SQL-based EHR Connection
 *               description: Example of connecting to SQL-based EHR system
 *               value:
 *                 name: "Hospital SQL Connection"
 *                 type: "sql"
 *                 frequency: "daily"
 *                 time: "02:00:00"
 *                 config:
 *                   host: "db.hospital.com"
 *                   port: 5432
 *                   user: "ehr-user"
 *                   password: "ehr-password"
 *                   database: "ehr_database"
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
 *       400:
 *         description: Invalid connection data provided
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   description: Error message describing the validation issue
 *             examples:
 *               invalid_connection_structure:
 *                 summary: Invalid connection structure
 *                 value:
 *                   error: "Invalid connection data. Must include name, type, frequency, time, and config"
 *               missing_sql_fields:
 *                 summary: Missing SQL connection fields
 *                 value:
 *                   error: "SQL connection requires host, port, user, and password"
 *               missing_api_fields:
 *                 summary: Missing API connection fields
 *                 value:
 *                   error: "API connection requires url, auth_type, and headers"
 *       500:
 *         description: Internal server error during connection test
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while testing organization connection"
 *
 * components:
 *   schemas:
 *     ConnectionData:
 *       type: object
 *       required:
 *         - name
 *         - type
 *         - frequency
 *         - time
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
 *           description: Type of the connection (currently only SQL is supported)
 *           enum: [sql]
 *           example: "sql"
 *         frequency:
 *           type: string
 *           description: How often the connection should be used for data synchronization
 *           enum: [hourly, daily, "every 12 hours"]
 *           example: "daily"
 *         time:
 *           type: string
 *           pattern: "^\\d{2}:\\d{2}:\\d{2}$"
 *           description: Time when the connection should be executed in HH:MM:SS format (must be in half-hour increments like 02:00:00 or 02:30:00)
 *           example: "02:00:00"
 *         config:
 *           $ref: '#/components/schemas/SQLConnectionConfig'
 *       additionalProperties: false
 *
 *     SQLConnectionConfig:
 *       type: object
 *       required:
 *         - host
 *         - port
 *         - user
 *         - password
 *         - database
 *       properties:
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
  validateBody(ConnectionDomain.validators.ConnectionDataSchema),
  async (
    req: Request,
    res: Response<ConnectionDomain.ConnectionTestResponse | { error: string }>
  ) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    try {
      const connectionData: ConnectionDomain.ConnectionData = req.body

      const result =
        await res.locals.environment.connectionManager.testConnection(
          connectionData,
          requestId,
          userId
        )

      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: 'Connection test completed',
        requestId,
        userId,
        metadata: {
          duration,
          success: result.success
        }
      })

      res.status(200).json(result)
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const statusCode = (error as any)?.status || 500
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      logger.error({
        message: 'Failed to test organization connection',
        requestId,
        userId,
        metadata: {
          duration,
          error: errorMessage
        }
      })

      res.status(statusCode).json({
        error: `Error while testing organization connection: ${errorMessage}`
      })
    }
  }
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
 *       - in: header
 *         name: x-request-id
 *         required: false
 *         description: Request ID for tracking purposes. If not provided, defaults to 'unknown'.
 *         schema:
 *           type: string
 *           example: "req-12345"
 *       - in: header
 *         name: x-user-id
 *         required: false
 *         description: User ID making the request.
 *         schema:
 *           type: string
 *           example: "user-67890"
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
 *       404:
 *         description: Connection not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Connection not found"
 *       500:
 *         description: Internal server error during connection test
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while testing connection"
 */
router.get(
  '/test-connection/:orgId/:connectionId',
  async (req: Request, res: Response) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const { orgId, connectionId } = req.params
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    try {
      const result =
        await res.locals.environment.connectionController.testConnectionById(
          connectionId,
          orgId,
          requestId,
          userId
        )

      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: 'Connection test by ID completed',
        requestId,
        userId,
        metadata: {
          orgId,
          connectionId,
          duration,
          success: result.success
        }
      })

      res.status(200).json(result)
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const statusCode = (error as any)?.status || 500
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      logger.error({
        message: 'Failed to test connection by ID',
        requestId,
        userId,
        metadata: {
          orgId,
          connectionId,
          duration,
          error: error instanceof Error ? error.message : String(error)
        }
      })

      res.status(statusCode).json({
        error: `Error while testing organization connection: ${errorMessage}`
      })
    }
  }
)

/**
 * @swagger
 * /connections/{connectionId}:
 *   get:
 *     summary: Get connection details by ID
 *     description: |
 *       Retrieves the connection details stored in the system by its connection ID.
 *       Returns the connection configuration that can be used for EHR system integration.
 *       Supports both SQL-based and API-based connection types.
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
 *       - in: header
 *         name: x-request-id
 *         required: false
 *         description: Request ID for tracking purposes. If not provided, defaults to 'unknown'.
 *         schema:
 *           type: string
 *           example: "req-12345"
 *       - in: header
 *         name: x-user-id
 *         required: false
 *         description: User ID making the request.
 *         schema:
 *           type: string
 *           example: "user-67890"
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
 *                   time: "02:00:00"
 *                   config:
 *                     host: "db.hospital.com"
 *                     port: 5432
 *                     user: "ehr-user"
 *                     database: "ehr_database"
 *                   created_at: "2025-07-01T10:00:00Z"
 *                   updated_at: "2025-07-04T15:30:00Z"
 *                   last_processed_at: "2025-07-03T02:00:00Z"
 *                   error: null
 *       404:
 *         description: Connection not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Connection not found"
 *       500:
 *         description: Internal server error during connection retrieval
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while retrieving connection"
 */
router.get('/:connectionId', async (req: Request, res: Response) => {
  const logger = res.locals.environment.logger
  const start = performance.now()
  const { connectionId } = req.params
  const requestId = (req.headers['x-request-id'] as string) || 'unknown'
  const userId = (req as RequestWithAuth).userId

  try {
    const connectionData =
      await res.locals.environment.connectionController.getConnectionById(
        connectionId,
        requestId,
        userId
      )

    const duration = `${(performance.now() - start).toFixed(2)}ms`
    logger.info({
      message: 'Connection retrieved successfully',
      requestId,
      userId,
      metadata: {
        connectionId,
        duration
      }
    })

    res.status(200).json(connectionData)
  } catch (error) {
    const duration = `${(performance.now() - start).toFixed(2)}ms`
    const errorMessage = error instanceof Error ? error.message : String(error)
    const statusCode = (error as any)?.status || 500

    logger.error({
      message: 'Failed to retrieve connection',
      requestId,
      userId,
      metadata: {
        connectionId,
        duration,
        error: errorMessage,
        status: statusCode
      }
    })

    res
      .status(statusCode)
      .json({ error: `Error while retrieving connection: ${errorMessage}` })
  }
})

/**
 * @swagger
 * /connections/{connectionId}:
 *   put:
 *     summary: Update an existing connection by ID
 *     description: |
 *       Updates an existing connection configuration in the system.
 *       Supports updating both SQL-based and API-based connection types.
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
 *       - in: header
 *         name: x-request-id
 *         required: false
 *         description: Request ID for tracking purposes. If not provided, defaults to 'unknown'.
 *         schema:
 *           type: string
 *           example: "req-12345"
 *       - in: header
 *         name: x-user-id
 *         required: false
 *         description: User ID making the request.
 *         schema:
 *           type: string
 *           example: "user-67890"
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
 *                 time: "03:00:00"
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
 *                   time: "03:00:00"
 *                   config:
 *                     host: "updated-db.hospital.com"
 *                     port: 5432
 *                     user: "updated-ehr-user"
 *                     database: "updated_ehr_database"
 *                   created_at: "2025-07-01T10:00:00Z"
 *                   updated_at: "2025-07-04T15:30:00Z"
 *                   last_processed_at: null
 *                   error: null
 *       400:
 *         description: Invalid connection data provided
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   description: Error message describing the validation issue
 *             examples:
 *               invalid_connection_data:
 *                 summary: Invalid connection data
 *                 value:
 *                   error: "Invalid connection data. Must include name, type, frequency, time, and config"
 *       404:
 *         description: Connection not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while updating connection: Connection with ID conn-12345 not found"
 *       500:
 *         description: Internal server error during connection update
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while updating connection: Database connection failed"
 */

router.put(
  '/:connectionId',
  validateBody(ConnectionDomain.validators.ConnectionDataSchema),
  async (
    req: Request,
    res: Response<ConnectionDomain.ConnectionResponse | { error: string }>
  ) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const { connectionId } = req.params
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    try {
      const connectionData: ConnectionDomain.ConnectionData = req.body

      const updatedConnection =
        await res.locals.environment.connectionController.updateConnection(
          connectionId,
          connectionData,
          requestId,
          userId
        )

      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: 'Connection updated successfully',
        requestId,
        userId,
        metadata: {
          connectionId,
          duration
        }
      })

      res.status(200).json(updatedConnection)
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      const statusCode = (error as any)?.status || 500

      logger.error({
        message: 'Failed to update connection',
        requestId,
        userId,
        metadata: {
          connectionId,
          duration,
          error: errorMessage
        }
      })

      res.status(statusCode).json({
        error: `Error while updating connection: ${errorMessage}`
      })
    }
  }
)

export { router as connectionsRouter }
