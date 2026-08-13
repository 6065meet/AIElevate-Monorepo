// import express from 'express'
// import request from 'supertest'
// import { ConnectionController } from '../../controllers/ConnectionController'
// import { connectionsRouter } from '../../routes/connections'

// // Mock the ConnectionController
// jest.mock('../../controllers/ConnectionController')

// // Mock the middlewares
// jest.mock('../../middlewares/requireAuth', () => ({
//   requireAuth: (req: any, res: any, next: any) => {
//     // Mock the requireAuth middleware to set userId like the real middleware does
//     req.userId =
//       req.user?.user?.email || (req.headers['x-user-id'] as string) || undefined
//     next()
//   }
// }))

// // Mock express-rate-limit
// jest.mock('express-rate-limit', () => {
//   return jest.fn(() => (req: any, res: any, next: any) => next())
// })

// describe('Connections Routes', () => {
//   let app: express.Application

//   beforeEach(() => {
//     jest.clearAllMocks()

//     // Reset all mock implementations to prevent test interference
//     const mockInstance =
//       ConnectionController.prototype as jest.Mocked<ConnectionController>
//     if (mockInstance.testConnection) mockInstance.testConnection.mockReset()
//     if (mockInstance.testConnectionById)
//       mockInstance.testConnectionById.mockReset()
//     if (mockInstance.getConnectionById)
//       mockInstance.getConnectionById.mockReset()
//     if (mockInstance.updateConnection) mockInstance.updateConnection.mockReset()

//     app = express()
//     app.use(express.json())
//     app.use('/', connectionsRouter)
//   })

//   describe('POST /test-connection', () => {
//     it('should return 200 and call controller for SQL Connection', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const payload = {
//         name: 'Test SQL Connection',
//         type: 'sql',
//         frequency: 'daily',
//         time: '02:00:00',
//         config: {
//           host: 'example.com',
//           port: 8080,
//           user: 'u',
//           password: 'p',
//           database: 'testdb'
//         }
//       }
//       const result = { success: true, message: 'ok' }
//       mockInstance.testConnection.mockResolvedValueOnce(result)

//       const response = await request(app)
//         .post('/test-connection')
//         .set('x-request-id', 'req2')
//         .set('x-user-id', 'user2')
//         .send(payload)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(result)
//       expect(mockInstance.testConnection).toHaveBeenCalledWith(
//         payload,
//         'req2',
//         'user2'
//       )
//     })

//     it('should return 400 when request has missing required fields', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       // Don't mock testConnection since validation middleware catches this first

//       const response = await request(app)
//         .post('/test-connection')
//         .set('x-request-id', 'req3')
//         .send({
//           name: 'Incomplete Connection',
//           type: 'sql'
//           // missing required fields: frequency, time, config
//         })

//       expect(response.status).toBe(400)
//       expect(response.body).toMatchObject({
//         success: false,
//         error: expect.stringMatching(/Validation failed/)
//       })
//       // Controller should not be called due to validation failure
//       expect(mockInstance.testConnection).not.toHaveBeenCalled()
//     })

//     it('should return 500 when controller throws generic error', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.testConnection.mockRejectedValueOnce(
//         new Error('some failure')
//       )

//       const response = await request(app)
//         .post('/test-connection')
//         .send({
//           name: 'Test SQL Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '02:00:00',
//           config: {
//             host: 'db.example.com',
//             port: 5432,
//             user: 'user',
//             password: 'pass',
//             database: 'test-db'
//           }
//         })

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error: 'Error while testing organization connection: some failure'
//       })
//     })

//     it('should return appropriate status code when controller throws error with status', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const error = new Error('Bad request: Invalid connection configuration')
//       ;(error as any).status = 400
//       mockInstance.testConnection.mockRejectedValueOnce(error)

//       const response = await request(app)
//         .post('/test-connection')
//         .set('x-request-id', 'req-status-test')
//         .send({
//           name: 'Test Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '02:00:00',
//           config: {
//             host: 'invalid.domain',
//             port: 5432,
//             user: 'user',
//             password: 'pass',
//             database: 'testdb'
//           }
//         })

//       expect(response.status).toBe(400)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: Bad request: Invalid connection configuration'
//       })
//     })

//     it('should return 500 when controller throws non-Error instance', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const nonError = 'String error occurred'
//       mockInstance.testConnection.mockRejectedValueOnce(nonError)

//       const response = await request(app)
//         .post('/test-connection')
//         .set('x-request-id', 'req-non-error')
//         .send({
//           name: 'Test Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '02:00:00',
//           config: {
//             host: 'test.domain',
//             port: 5432,
//             user: 'user',
//             password: 'pass',
//             database: 'testdb'
//           }
//         })

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: String error occurred'
//       })
//     })
//   })

//   describe('GET /test-connection/:orgId/:connectionId', () => {
//     const successResponse = {
//       success: true,
//       message: 'Connection to EHR system verified successfully'
//     }

//     const failureResponse = {
//       success: false,
//       message: 'Connection failed: Authentication error',
//       error: 'UNAUTHORIZED'
//     }

//     it('should return 200 and test result when connection is found and test succeeds', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.testConnectionById.mockResolvedValueOnce(successResponse)

//       const response = await request(app)
//         .get('/test-connection/org-123/epic-conn-123')
//         .set('x-request-id', 'req-test-epic')
//         .set('x-user-id', 'user-test-epic')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(successResponse)
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'epic-conn-123',
//         'org-123',
//         'req-test-epic',
//         'user-test-epic'
//       )
//     })

//     it('should return 200 and test failure result when connection is found but test fails', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.testConnectionById.mockResolvedValueOnce(failureResponse)

//       const response = await request(app)
//         .get('/test-connection/org-456/failing-conn-456')
//         .set('x-request-id', 'req-test-fail')
//         .set('x-user-id', 'user-test-fail')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(failureResponse)
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'failing-conn-456',
//         'org-456',
//         'req-test-fail',
//         'user-test-fail'
//       )
//     })

//     it('should handle missing headers and use defaults', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.testConnectionById.mockResolvedValueOnce(successResponse)

//       const response = await request(app).get(
//         '/test-connection/org-789/conn-no-headers'
//       )

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(successResponse)
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'conn-no-headers',
//         'org-789',
//         'unknown',
//         undefined
//       )
//     })

//     it('should handle partial headers (only x-request-id)', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.testConnectionById.mockResolvedValueOnce(successResponse)

//       const response = await request(app)
//         .get('/test-connection/org-partial/partial-req-conn')
//         .set('x-request-id', 'req-partial')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(successResponse)
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'partial-req-conn',
//         'org-partial',
//         'req-partial',
//         undefined
//       )
//     })

//     it('should handle partial headers (only x-user-id)', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.testConnectionById.mockResolvedValueOnce(successResponse)

//       const response = await request(app)
//         .get('/test-connection/org-user/partial-user-conn')
//         .set('x-user-id', 'user-partial')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(successResponse)
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'partial-user-conn',
//         'org-user',
//         'unknown',
//         'user-partial'
//       )
//     })

//     it('should return 404 when connection is not found', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const notFoundError = new Error(
//         'Connection with ID missing-conn not found'
//       )
//       ;(notFoundError as any).status = 404
//       mockInstance.testConnectionById.mockRejectedValueOnce(notFoundError)

//       const response = await request(app)
//         .get('/test-connection/org-404/missing-conn')
//         .set('x-request-id', 'req-404')
//         .set('x-user-id', 'user-404')

//       expect(response.status).toBe(404)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: Connection with ID missing-conn not found'
//       })
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'missing-conn',
//         'org-404',
//         'req-404',
//         'user-404'
//       )
//     })

//     it('should return 500 when controller throws error with "not found" message', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const notFoundError = new Error('Document not found in database')
//       mockInstance.testConnectionById.mockRejectedValueOnce(notFoundError)

//       const response = await request(app)
//         .get('/test-connection/org-500/not-found-conn')
//         .set('x-request-id', 'req-not-found')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: Document not found in database'
//       })
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'not-found-conn',
//         'org-500',
//         'req-not-found',
//         undefined
//       )
//     })

//     it('should return 500 when controller throws error with "Not found" message', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const notFoundError = new Error('Connection Not found')
//       mockInstance.testConnectionById.mockRejectedValueOnce(notFoundError)

//       const response = await request(app).get(
//         '/test-connection/org-not-found/not-found-conn-2'
//       )

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: Connection Not found'
//       })
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'not-found-conn-2',
//         'org-not-found',
//         'unknown',
//         undefined
//       )
//     })

//     it('should return 500 when controller throws non-404 Error', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const serverError = new Error('Database connection failed')
//       mockInstance.testConnectionById.mockRejectedValueOnce(serverError)

//       const response = await request(app)
//         .get('/test-connection/org-error/server-error-conn')
//         .set('x-request-id', 'req-server-error')
//         .set('x-user-id', 'user-server-error')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: Database connection failed'
//       })
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'server-error-conn',
//         'org-error',
//         'req-server-error',
//         'user-server-error'
//       )
//     })

//     it('should return 500 when controller throws validation Error', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const validationError = new Error(
//         'Invalid connection data: missing fields'
//       )
//       mockInstance.testConnectionById.mockRejectedValueOnce(validationError)

//       const response = await request(app)
//         .get('/test-connection/org-validation/validation-error-conn')
//         .set('x-request-id', 'req-validation')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: Invalid connection data: missing fields'
//       })
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'validation-error-conn',
//         'org-validation',
//         'req-validation',
//         undefined
//       )
//     })

//     it('should return 500 when controller throws non-Error', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.testConnectionById.mockImplementationOnce(() => {
//         throw 'Network timeout string'
//       })

//       const response = await request(app)
//         .get('/test-connection/org-timeout/timeout-conn')
//         .set('x-request-id', 'req-timeout')
//         .set('x-user-id', 'user-timeout')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: Network timeout string'
//       })
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'timeout-conn',
//         'org-timeout',
//         'req-timeout',
//         'user-timeout'
//       )
//     })

//     it('should handle connection test timeout scenarios', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const timeoutError = new Error('Connection timeout after 30 seconds')
//       mockInstance.testConnectionById.mockRejectedValueOnce(timeoutError)

//       const response = await request(app)
//         .get('/test-connection/org-slow/slow-conn')
//         .set('x-request-id', 'req-slow')
//         .set('x-user-id', 'user-slow')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: Connection timeout after 30 seconds'
//       })
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'slow-conn',
//         'org-slow',
//         'req-slow',
//         'user-slow'
//       )
//     })

//     it('should handle encrypted connection test scenarios', async () => {
//       const encryptedTestResponse = {
//         success: true,
//         message: 'Encrypted connection verified successfully'
//       }

//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.testConnectionById.mockResolvedValueOnce(
//         encryptedTestResponse
//       )

//       const response = await request(app)
//         .get('/test-connection/org-encrypt/encrypted-conn')
//         .set('x-request-id', 'req-encrypted')
//         .set('x-user-id', 'user-encrypted')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(encryptedTestResponse)
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'encrypted-conn',
//         'org-encrypt',
//         'req-encrypted',
//         'user-encrypted'
//       )
//     })

//     it('should handle special characters in connectionId and orgId', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.testConnectionById.mockResolvedValueOnce(successResponse)

//       const connectionIdWithSpecialChars = 'conn-123_test-connection.v1'
//       const orgIdWithSpecialChars = 'org-456_test-org.v2'
//       const response = await request(app)
//         .get(
//           `/test-connection/${orgIdWithSpecialChars}/${connectionIdWithSpecialChars}`
//         )
//         .set('x-request-id', 'req-special')
//         .set('x-user-id', 'user-special')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(successResponse)
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         connectionIdWithSpecialChars,
//         orgIdWithSpecialChars,
//         'req-special',
//         'user-special'
//       )
//     })

//     it('should return 500 when controller throws non-Error instance', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const nonError = 'Connection string timeout'
//       mockInstance.testConnectionById.mockRejectedValueOnce(nonError)

//       const response = await request(app)
//         .get('/test-connection/org-non-error/non-error-conn')
//         .set('x-request-id', 'req-non-error')
//         .set('x-user-id', 'user-non-error')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: Connection string timeout'
//       })
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'non-error-conn',
//         'org-non-error',
//         'req-non-error',
//         'user-non-error'
//       )
//     })

//     it('should handle different error status codes correctly', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const badRequestError = new Error('Bad request: Invalid orgId format')
//       ;(badRequestError as any).status = 400
//       mockInstance.testConnectionById.mockRejectedValueOnce(badRequestError)

//       const response = await request(app)
//         .get('/test-connection/invalid-org/test-conn')
//         .set('x-request-id', 'req-bad-request')
//         .set('x-user-id', 'user-bad-request')

//       expect(response.status).toBe(400)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: Bad request: Invalid orgId format'
//       })
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'test-conn',
//         'invalid-org',
//         'req-bad-request',
//         'user-bad-request'
//       )
//     })

//     it('should handle forbidden access correctly', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const forbiddenError = new Error(
//         'Forbidden: Access denied to this organization'
//       )
//       ;(forbiddenError as any).status = 403
//       mockInstance.testConnectionById.mockRejectedValueOnce(forbiddenError)

//       const response = await request(app)
//         .get('/test-connection/forbidden-org/restricted-conn')
//         .set('x-request-id', 'req-forbidden')
//         .set('x-user-id', 'user-forbidden')

//       expect(response.status).toBe(403)
//       expect(response.body).toEqual({
//         error:
//           'Error while testing organization connection: Forbidden: Access denied to this organization'
//       })
//       expect(mockInstance.testConnectionById).toHaveBeenCalledWith(
//         'restricted-conn',
//         'forbidden-org',
//         'req-forbidden',
//         'user-forbidden'
//       )
//     })
//   })

//   describe('GET /:connectionId', () => {
//     const sqlConnection = {
//       id: 'sql-conn-123',
//       name: 'Test SQL Connection',
//       type: 'sql' as const,
//       frequency: 'daily' as const,
//       time: '03:00',
//       created_at: '2024-06-10T10:15:30Z',
//       config: {
//         host: 'nextgen-test.com',
//         port: 8080,
//         user: 'test-user',
//         password: 'test-password',
//         database: 'test_db'
//       }
//     }

//     it('should return 200 and SQL connection data when found', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.getConnectionById.mockResolvedValueOnce(sqlConnection)

//       const response = await request(app)
//         .get('/epic-conn-123')
//         .set('x-request-id', 'req-get-epic')
//         .set('x-user-id', 'user-get-epic')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(sqlConnection)
//       expect(mockInstance.getConnectionById).toHaveBeenCalledWith(
//         'epic-conn-123',
//         'req-get-epic',
//         'user-get-epic'
//       )
//     })

//     it('should return 200 and SQL connection data when found', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.getConnectionById.mockResolvedValueOnce(sqlConnection)

//       const response = await request(app)
//         .get('/nextgen-conn-456')
//         .set('x-request-id', 'req-get-nextgen')
//         .set('x-user-id', 'user-get-nextgen')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(sqlConnection)
//       expect(mockInstance.getConnectionById).toHaveBeenCalledWith(
//         'nextgen-conn-456',
//         'req-get-nextgen',
//         'user-get-nextgen'
//       )
//     })

//     it('should handle missing headers and use defaults', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.getConnectionById.mockResolvedValueOnce(sqlConnection)

//       const response = await request(app).get('/conn-no-headers')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(sqlConnection)
//       expect(mockInstance.getConnectionById).toHaveBeenCalledWith(
//         'conn-no-headers',
//         'unknown',
//         undefined
//       )
//     })

//     it('should return 404 when connection not found', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const notFoundError = new Error(
//         'Connection with ID missing-conn not found'
//       )
//       ;(notFoundError as any).status = 404
//       mockInstance.getConnectionById.mockRejectedValueOnce(notFoundError)

//       const response = await request(app)
//         .get('/missing-conn')
//         .set('x-request-id', 'req-404')
//         .set('x-user-id', 'user-404')

//       expect(response.status).toBe(404)
//       expect(response.body).toEqual({
//         error:
//           'Error while retrieving connection: Connection with ID missing-conn not found'
//       })
//       expect(mockInstance.getConnectionById).toHaveBeenCalledWith(
//         'missing-conn',
//         'req-404',
//         'user-404'
//       )
//     })

//     it('should return 500 when controller throws error with "not found" message', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const notFoundError = new Error('Document not found in database')
//       mockInstance.getConnectionById.mockRejectedValueOnce(notFoundError)

//       const response = await request(app)
//         .get('/not-found-conn')
//         .set('x-request-id', 'req-not-found')
//         .set('x-user-id', 'user-not-found')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error:
//           'Error while retrieving connection: Document not found in database'
//       })
//     })

//     it('should return 500 when controller throws error with "Not found" message', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const notFoundError = new Error('Connection Not found')
//       mockInstance.getConnectionById.mockRejectedValueOnce(notFoundError)

//       const response = await request(app)
//         .get('/not-found-conn-2')
//         .set('x-request-id', 'req-not-found-2')
//         .set('x-user-id', 'user-not-found-2')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error: 'Error while retrieving connection: Connection Not found'
//       })
//     })

//     it('should return 500 when controller throws error with "NOT_FOUND" message', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const notFoundError = new Error('NOT_FOUND: Connection does not exist')
//       mockInstance.getConnectionById.mockRejectedValueOnce(notFoundError)

//       const response = await request(app).get('/not-found-conn-3')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error:
//           'Error while retrieving connection: NOT_FOUND: Connection does not exist'
//       })
//     })

//     it('should return 500 when controller throws non-404 Error', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const serverError = new Error('Database connection failed')
//       mockInstance.getConnectionById.mockRejectedValueOnce(serverError)

//       const response = await request(app)
//         .get('/server-error-conn')
//         .set('x-request-id', 'req-server-error')
//         .set('x-user-id', 'user-server-error')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error: 'Error while retrieving connection: Database connection failed'
//       })
//     })

//     it('should return 500 when controller throws non-Error', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.getConnectionById.mockImplementationOnce(() => {
//         throw 'Network timeout'
//       })

//       const response = await request(app)
//         .get('/timeout-conn')
//         .set('x-request-id', 'req-timeout')
//         .set('x-user-id', 'user-timeout')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error: 'Error while retrieving connection: Network timeout'
//       })
//     })

//     it('should handle partial headers (only x-request-id)', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.getConnectionById.mockResolvedValueOnce(sqlConnection)

//       const response = await request(app)
//         .get('/partial-headers-conn')
//         .set('x-request-id', 'req-partial')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(sqlConnection)
//       expect(mockInstance.getConnectionById).toHaveBeenCalledWith(
//         'partial-headers-conn',
//         'req-partial',
//         undefined
//       )
//     })

//     it('should handle partial headers (only x-user-id)', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       mockInstance.getConnectionById.mockResolvedValueOnce(sqlConnection)

//       const response = await request(app)
//         .get('/partial-headers-conn-2')
//         .set('x-user-id', 'user-partial')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(sqlConnection)
//       expect(mockInstance.getConnectionById).toHaveBeenCalledWith(
//         'partial-headers-conn-2',
//         'unknown',
//         'user-partial'
//       )
//     })

//     it('should return appropriate status code when controller throws error with status', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const error = new Error('Forbidden: Access denied to this connection')
//       ;(error as any).status = 403
//       mockInstance.getConnectionById.mockRejectedValueOnce(error)

//       const response = await request(app)
//         .get('/forbidden-conn')
//         .set('x-request-id', 'req-forbidden')
//         .set('x-user-id', 'user-forbidden')

//       expect(response.status).toBe(403)
//       expect(response.body).toEqual({
//         error:
//           'Error while retrieving connection: Forbidden: Access denied to this connection'
//       })
//       expect(mockInstance.getConnectionById).toHaveBeenCalledWith(
//         'forbidden-conn',
//         'req-forbidden',
//         'user-forbidden'
//       )
//     })

//     it('should return 500 when controller throws non-Error instance', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const nonError = 'Service temporarily down'
//       mockInstance.getConnectionById.mockRejectedValueOnce(nonError)

//       const response = await request(app)
//         .get('/non-error-conn')
//         .set('x-request-id', 'req-non-error')
//         .set('x-user-id', 'user-non-error')

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error: 'Error while retrieving connection: Service temporarily down'
//       })
//       expect(mockInstance.getConnectionById).toHaveBeenCalledWith(
//         'non-error-conn',
//         'req-non-error',
//         'user-non-error'
//       )
//     })
//   })

//   describe('GET /supported-types', () => {
//     const mockSupportedTypes = [
//       {
//         name: 'SQL Database Connection',
//         type: 'sql' as const,
//         frequency: 'daily' as const,
//         time: '02:00',
//         config: {
//           host: 'db.example.com',
//           port: 5432,
//           user: '',
//           password: '',
//           database: ''
//         }
//       }
//     ]
//   })

//   describe('PUT /:connectionId', () => {
//     const mockConnectionId = 'conn-update-123'
//     const mockUpdatedConnection = {
//       id: mockConnectionId,
//       name: 'Updated Connection',
//       type: 'sql' as const,
//       frequency: 'daily' as const,
//       time: '04:00:00',
//       config: {
//         host: 'updated-db.example.com',
//         port: 5432,
//         user: 'updated-user',
//         password: 'updated-pass',
//         database: 'updated-db'
//       },
//       created_at: '2025-07-01T10:00:00Z',
//       updated_at: '2025-07-03T10:30:00Z'
//     }

//     it('should return 200 and update connection with all headers and full data', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const updateData = {
//         name: 'Updated Connection',
//         type: 'sql',
//         frequency: 'daily',
//         time: '04:00:00',
//         config: {
//           host: 'updated-db.example.com',
//           port: 5432,
//           user: 'updated-user',
//           password: 'updated-pass',
//           database: 'updated-db'
//         }
//       }
//       mockInstance.updateConnection.mockResolvedValueOnce(mockUpdatedConnection)

//       const response = await request(app)
//         .put(`/${mockConnectionId}`)
//         .set('x-request-id', 'req-update')
//         .set('x-user-id', 'user-update')
//         .send(updateData)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockUpdatedConnection)
//       expect(mockInstance.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         updateData,
//         'req-update',
//         'user-update'
//       )
//     })

//     it('should return 200 and update connection with default headers', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const updateData = {
//         name: 'Updated Connection Name',
//         type: 'sql',
//         frequency: 'daily',
//         time: '02:00:00',
//         config: {
//           host: 'db.example.com',
//           port: 5432,
//           user: 'user',
//           password: 'pass',
//           database: 'testdb'
//         }
//       }
//       mockInstance.updateConnection.mockResolvedValueOnce(mockUpdatedConnection)

//       const response = await request(app)
//         .put(`/${mockConnectionId}`)
//         .send(updateData)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockUpdatedConnection)
//       expect(mockInstance.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         updateData,
//         'unknown',
//         undefined
//       )
//     })

//     it('should return 200 and update connection with partial data (frequency only)', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const updateData = {
//         name: 'Test Connection',
//         type: 'sql',
//         frequency: 'daily',
//         time: '02:00:00',
//         config: {
//           host: 'db.example.com',
//           port: 5432,
//           user: 'user',
//           password: 'pass',
//           database: 'testdb'
//         }
//       }
//       mockInstance.updateConnection.mockResolvedValueOnce(mockUpdatedConnection)

//       const response = await request(app)
//         .put(`/${mockConnectionId}`)
//         .set('x-request-id', 'req-partial')
//         .send(updateData)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockUpdatedConnection)
//       expect(mockInstance.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         updateData,
//         'req-partial',
//         undefined
//       )
//     })

//     it('should return 200 and update connection with empty data object', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const updateData = {
//         name: 'Test Connection',
//         type: 'sql',
//         frequency: 'daily',
//         time: '02:00:00',
//         config: {
//           host: 'db.example.com',
//           port: 5432,
//           user: 'user',
//           password: 'pass',
//           database: 'testdb'
//         }
//       }
//       mockInstance.updateConnection.mockResolvedValueOnce(mockUpdatedConnection)

//       const response = await request(app)
//         .put(`/${mockConnectionId}`)
//         .set('x-request-id', 'req-empty')
//         .set('x-user-id', 'user-empty')
//         .send(updateData)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockUpdatedConnection)
//       expect(mockInstance.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         updateData,
//         'req-empty',
//         'user-empty'
//       )
//     })

//     it('should return 200 and update SQL connection config', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const updateData = {
//         name: 'SQL Connection',
//         type: 'sql',
//         frequency: 'hourly',
//         time: '00:00:00',
//         config: {
//           host: 'new-db.example.com',
//           port: 3306,
//           user: 'new-user',
//           password: 'new-pass',
//           database: 'new-db'
//         }
//       }
//       const mockSqlConnection = {
//         ...mockUpdatedConnection,
//         type: 'sql' as const,
//         config: updateData.config
//       }
//       mockInstance.updateConnection.mockResolvedValueOnce(mockSqlConnection)

//       const response = await request(app)
//         .put(`/${mockConnectionId}`)
//         .set('x-request-id', 'req-sql')
//         .set('x-user-id', 'user-sql')
//         .send(updateData)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockSqlConnection)
//       expect(mockInstance.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         updateData,
//         'req-sql',
//         'user-sql'
//       )
//     })

//     it('should return 404 when connection not found', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const notFoundError = new Error(
//         `Connection with ID ${mockConnectionId} not found`
//       )
//       ;(notFoundError as any).status = 404
//       mockInstance.updateConnection.mockRejectedValueOnce(notFoundError)

//       const response = await request(app)
//         .put(`/${mockConnectionId}`)
//         .set('x-request-id', 'req-404')
//         .set('x-user-id', 'user-404')
//         .send({
//           name: 'Updated Name',
//           type: 'sql',
//           frequency: 'daily',
//           time: '02:00:00',
//           config: {
//             host: 'db.example.com',
//             port: 5432,
//             user: 'user',
//             password: 'pass',
//             database: 'testdb'
//           }
//         })

//       expect(response.status).toBe(404)
//       expect(response.body).toEqual({
//         error: `Error while updating connection: Connection with ID ${mockConnectionId} not found`
//       })
//       expect(mockInstance.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         {
//           name: 'Updated Name',
//           type: 'sql',
//           frequency: 'daily',
//           time: '02:00:00',
//           config: {
//             host: 'db.example.com',
//             port: 5432,
//             user: 'user',
//             password: 'pass',
//             database: 'testdb'
//           }
//         },
//         'req-404',
//         'user-404'
//       )
//     })

//     it('should return 500 when controller throws Error instance', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const error = new Error('Database connection failed')
//       mockInstance.updateConnection.mockRejectedValueOnce(error)

//       const response = await request(app)
//         .put(`/${mockConnectionId}`)
//         .set('x-request-id', 'req-error')
//         .send({
//           name: 'Test Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '02:00:00',
//           config: {
//             host: 'db.example.com',
//             port: 5432,
//             user: 'user',
//             password: 'pass',
//             database: 'testdb'
//           }
//         })

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error: 'Error while updating connection: Database connection failed'
//       })
//       expect(mockInstance.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         {
//           name: 'Test Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '02:00:00',
//           config: {
//             host: 'db.example.com',
//             port: 5432,
//             user: 'user',
//             password: 'pass',
//             database: 'testdb'
//           }
//         },
//         'req-error',
//         undefined
//       )
//     })

//     it('should return 500 when controller throws non-Error instance', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const nonError = 'Network timeout occurred'
//       mockInstance.updateConnection.mockRejectedValueOnce(nonError)

//       const response = await request(app)
//         .put(`/${mockConnectionId}`)
//         .set('x-request-id', 'req-non-error')
//         .set('x-user-id', 'user-non-error')
//         .send({
//           name: 'Test Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '05:00:00',
//           config: {
//             host: 'db.example.com',
//             port: 5432,
//             user: 'user',
//             password: 'pass',
//             database: 'testdb'
//           }
//         })

//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error: 'Error while updating connection: Network timeout occurred'
//       })
//       expect(mockInstance.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         {
//           name: 'Test Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '05:00:00',
//           config: {
//             host: 'db.example.com',
//             port: 5432,
//             user: 'user',
//             password: 'pass',
//             database: 'testdb'
//           }
//         },
//         'req-non-error',
//         'user-non-error'
//       )
//     })

//     it('should return appropriate status code when controller throws error with status', async () => {
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>
//       const error = new Error('Bad request: Invalid connection data')
//       ;(error as any).status = 400
//       mockInstance.updateConnection.mockRejectedValueOnce(error)

//       const response = await request(app)
//         .put(`/${mockConnectionId}`)
//         .set('x-request-id', 'req-400')
//         .send({ name: '' }) // Invalid empty name

//       expect(response.status).toBe(400)
//       expect(response.body).toMatchObject({
//         success: false,
//         error: expect.stringMatching(/Validation failed/)
//       })
//     })

//     it('should handle only x-user-id header', async () => {
//       // Complete mock reset to prevent test interference
//       jest.clearAllMocks()
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>

//       // Reset all mock implementations
//       mockInstance.updateConnection.mockReset()

//       const updateData = {
//         name: 'User Only Update',
//         type: 'sql',
//         frequency: 'daily',
//         time: '02:00:00',
//         config: {
//           host: 'db.example.com',
//           port: 5432,
//           user: 'user',
//           password: 'pass',
//           database: 'testdb'
//         }
//       }
//       mockInstance.updateConnection.mockResolvedValueOnce(mockUpdatedConnection)

//       const response = await request(app)
//         .put(`/${mockConnectionId}`)
//         .set('x-user-id', 'user-only')
//         .send(updateData)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockUpdatedConnection)
//       expect(mockInstance.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         updateData,
//         'unknown',
//         'user-only'
//       )
//     })

//     it('should handle complex update with nested config', async () => {
//       // Complete mock reset to prevent test interference
//       jest.clearAllMocks()
//       const mockInstance =
//         ConnectionController.prototype as jest.Mocked<ConnectionController>

//       // Reset all mock implementations
//       mockInstance.updateConnection.mockReset()

//       const updateData = {
//         name: 'Complex Update',
//         type: 'sql' as const,
//         frequency: 'hourly' as const,
//         time: '03:30:00',
//         config: {
//           host: 'complex.db.example.com',
//           port: 3306,
//           user: 'complex-user',
//           password: 'complex-password',
//           database: 'complex-database'
//         }
//       }
//       mockInstance.updateConnection.mockResolvedValueOnce({
//         ...mockUpdatedConnection,
//         ...updateData
//       })

//       const response = await request(app)
//         .put(`/${mockConnectionId}`)
//         .set('x-request-id', 'req-complex')
//         .set('x-user-id', 'user-complex')
//         .send(updateData)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual({
//         ...mockUpdatedConnection,
//         ...updateData
//       })
//       expect(mockInstance.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         updateData,
//         'req-complex',
//         'user-complex'
//       )
//     })
//   })
// })
