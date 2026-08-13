// import express from 'express'
// import request from 'supertest'
// import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
// import { loginMethodsRouter } from '../../routes/login-methods'
// import { DataService } from '../../services/DataService'
// import RestService from '../../services/RestService'
// 
// jest.mock('../../middlewares/requireAuth', () => ({
//   requireAuth: (req: any, res: any, next: any) => {
//     // Mock the requireAuth middleware to set userId like the real middleware does
//     req.userId =
//       req.user?.user?.email || (req.headers['x-user-id'] as string) || undefined
//     next()
//   }
// }))
// 
// process.env.AUTHENTICATION_INDEX = 'dummy-index'
// 
// const app = express()
// app.use(express.json())
// app.use('/', loginMethodsRouter)
// 
// describe('loginMethodsRouter', () => {
//   const requestId = 'test-request'
//   const userId = 'test-user'
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   describe('parseBoolean functionality', () => {
//     it('should handle different boolean string variations in PUT requests', async () => {
//       const dummyDoc = {
//         properties: {
//           id: 'saml',
//           name: 'SAML',
//           description: 'desc',
//           active: false
//         }
//       }
// 
//       // Test parseBoolean with '1'
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockResolvedValueOnce(dummyDoc)
//       jest
//         .spyOn(DataService.prototype, 'create_update_Document')
//         .mockResolvedValueOnce({})
// 
//       let res = await request(app)
//         .put('/status/saml/1')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(204)
// 
//       // Test parseBoolean with '0'
//       jest.spyOn(DataService.prototype, 'getDocument').mockResolvedValueOnce({
//         ...dummyDoc,
//         properties: { ...dummyDoc.properties, active: true }
//       })
//       jest
//         .spyOn(DataService.prototype, 'create_update_Document')
//         .mockResolvedValueOnce({})
// 
//       res = await request(app)
//         .put('/status/saml/0')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(204)
// 
//       // Test parseBoolean with 'false'
//       jest.spyOn(DataService.prototype, 'getDocument').mockResolvedValueOnce({
//         ...dummyDoc,
//         properties: { ...dummyDoc.properties, active: true }
//       })
//       jest
//         .spyOn(DataService.prototype, 'create_update_Document')
//         .mockResolvedValueOnce({})
// 
//       res = await request(app)
//         .put('/status/saml/false')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(204)
// 
//       // Test parseBoolean with invalid value (should be false)
//       jest.spyOn(DataService.prototype, 'getDocument').mockResolvedValueOnce({
//         ...dummyDoc,
//         properties: { ...dummyDoc.properties, active: true }
//       })
//       jest
//         .spyOn(DataService.prototype, 'create_update_Document')
//         .mockResolvedValueOnce({})
// 
//       res = await request(app)
//         .put('/status/saml/invalid')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(204)
//     })
//   })
// 
//   describe('Request ID handling', () => {
//     it('should handle requests without x-request-id header', async () => {
//       const dummyResult = {
//         login_methods: [
//           { id: 'saml', name: 'SAML', description: 'desc', active: true }
//         ]
//       } satisfies LoginDomain.LoginMethodsGetResponse
//       jest
//         .spyOn(RestService.prototype, 'getLoginMethods')
//         .mockResolvedValueOnce(dummyResult)
// 
//       const res = await request(app).get('/').set('x-user-id', userId)
//       // No x-request-id header
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(dummyResult)
//     })
// 
//     it('should handle status requests without x-request-id header', async () => {
//       const dummyDoc = {
//         properties: {
//           id: 'saml',
//           name: 'SAML',
//           description: 'desc',
//           active: true
//         }
//       }
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockResolvedValueOnce(dummyDoc)
// 
//       const res = await request(app)
//         .get('/status/saml')
//         .set('x-user-id', userId)
//       // No x-request-id header
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual({ active: true })
//     })
// 
//     it('should handle PUT requests without x-request-id header', async () => {
//       const dummyDoc = {
//         properties: {
//           id: 'saml',
//           name: 'SAML',
//           description: 'desc',
//           active: false
//         }
//       }
// 
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockResolvedValueOnce(dummyDoc)
//       jest
//         .spyOn(DataService.prototype, 'create_update_Document')
//         .mockResolvedValueOnce({})
// 
//       const res = await request(app)
//         .put('/status/saml/true')
//         .set('x-user-id', userId)
//       // No x-request-id header
// 
//       expect(res.status).toBe(204)
//     })
// 
//     it('should handle requests without x-user-id header', async () => {
//       const dummyResult = {
//         login_methods: [
//           { id: 'saml', name: 'SAML', description: 'desc', active: true }
//         ]
//       } satisfies LoginDomain.LoginMethodsGetResponse
//       jest
//         .spyOn(RestService.prototype, 'getLoginMethods')
//         .mockResolvedValueOnce(dummyResult)
// 
//       const res = await request(app).get('/').set('x-request-id', requestId)
//       // No x-user-id header
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(dummyResult)
//     })
// 
//     it('should handle requests without both headers', async () => {
//       const dummyDoc = {
//         properties: {
//           id: 'saml',
//           name: 'SAML',
//           description: 'desc',
//           active: false
//         }
//       }
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockResolvedValueOnce(dummyDoc)
// 
//       const res = await request(app).get('/status/saml')
//       // No headers
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual({ active: false })
//     })
//   })
// 
//   describe('GET /', () => {
//     it('should call RestService.getLoginMethods, log info, and return 200 with the login methods', async () => {
//       const dummyResult = {
//         login_methods: [
//           { id: 'saml', name: 'SAML', description: 'desc', active: true }
//         ]
//       } satisfies LoginDomain.LoginMethodsGetResponse
//       jest
//         .spyOn(RestService.prototype, 'getLoginMethods')
//         .mockResolvedValueOnce(dummyResult)
// 
//       const res = await request(app)
//         .get('/')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(dummyResult)
//     })
//   })
// 
//   describe('GET /status/:auth_method_id', () => {
//     it('should return active status when ds.getDocument succeeds', async () => {
//       const dummyDoc = {
//         properties: {
//           id: 'saml',
//           name: 'SAML',
//           description: 'desc',
//           active: true
//         }
//       }
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockResolvedValueOnce(dummyDoc)
// 
//       const res = await request(app)
//         .get('/status/saml')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual({ active: true })
//     })
// 
//     it('should catch Error instances, log error, and return 500 with error message', async () => {
//       const error = new Error('Request failed with status code 404')
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockRejectedValueOnce(error)
// 
//       const res = await request(app)
//         .get('/status/saml')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error:
//           'Failed to get active status: Request failed with status code 404'
//       })
//     })
// 
//     it('should catch non-Error objects, convert to string, and return 500', async () => {
//       const nonErrorObject = { message: 'Something went wrong', code: 'ERR001' }
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockRejectedValueOnce(nonErrorObject)
// 
//       const res = await request(app)
//         .get('/status/saml')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: `Failed to get active status: ${String(nonErrorObject)}`
//       })
//     })
// 
//     it('should respect custom status codes from error objects', async () => {
//       const errorWithStatus = new Error('Not found')
//       ;(errorWithStatus as any).status = 404
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockRejectedValueOnce(errorWithStatus)
// 
//       const res = await request(app)
//         .get('/status/saml')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(404)
//       expect(res.body).toEqual({
//         error: 'Failed to get active status: Not found'
//       })
//     })
// 
//     it('should handle primitive values as errors', async () => {
//       const primitiveError = 'String error message'
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockRejectedValueOnce(primitiveError)
// 
//       const res = await request(app)
//         .get('/status/saml')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Failed to get active status: String error message'
//       })
//     })
// 
//     it('should handle errors with null status property', async () => {
//       const errorWithNullStatus = new Error('Error with null status')
//       ;(errorWithNullStatus as any).status = null
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockRejectedValueOnce(errorWithNullStatus)
// 
//       const res = await request(app)
//         .get('/status/saml')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(500) // Should default to 500 since null is falsy
//       expect(res.body).toEqual({
//         error: 'Failed to get active status: Error with null status'
//       })
//     })
// 
//     it('should handle errors without status property', async () => {
//       const errorWithoutStatus = new Error('Error without status')
//       // Explicitly don't set status property so it's undefined
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockRejectedValueOnce(errorWithoutStatus)
// 
//       const res = await request(app)
//         .get('/status/saml')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(500) // Should default to 500 since undefined is falsy
//       expect(res.body).toEqual({
//         error: 'Failed to get active status: Error without status'
//       })
//     })
// 
//     it('should handle non-object errors in logging', async () => {
//       const nullError = null
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockRejectedValueOnce(nullError)
// 
//       const res = await request(app)
//         .get('/status/saml')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(500) // null?.status should be undefined, defaulting to 500
//       expect(res.body).toEqual({
//         error: 'Failed to get active status: null'
//       })
//     })
//   })
// 
//   describe('PUT /status/:auth_method_id/:new_status', () => {
//     it('should respond with 304 when the status is unchanged', async () => {
//       const dummyDoc = {
//         properties: {
//           id: 'saml',
//           name: 'SAML',
//           description: 'desc',
//           active: true
//         }
//       }
// 
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockResolvedValueOnce(dummyDoc)
//       const createUpdateSpy = jest.spyOn(
//         DataService.prototype,
//         'create_update_Document'
//       )
// 
//       const res = await request(app)
//         .put('/status/saml/true')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(304)
//       expect(createUpdateSpy).not.toHaveBeenCalled()
//     })
// 
//     it('should update status and return 204 when the new status is different', async () => {
//       const dummyDoc = {
//         properties: {
//           id: 'saml',
//           name: 'SAML',
//           description: 'desc',
//           active: true
//         }
//       }
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockResolvedValueOnce(dummyDoc)
//       jest
//         .spyOn(DataService.prototype, 'create_update_Document')
//         .mockResolvedValueOnce({})
// 
//       const res = await request(app)
//         .put('/status/saml/false')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(204)
//       expect(res.text).toEqual('')
//     })
// 
//     it('should catch errors during update (either in getDocument or create_update_Document), log error, and return 500', async () => {
//       const dummyDoc = {
//         properties: {
//           id: 'saml',
//           name: 'SAML',
//           description: 'desc',
//           active: true
//         }
//       }
// 
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockResolvedValueOnce(dummyDoc)
//       const error = new Error('Update failed')
//       jest
//         .spyOn(DataService.prototype, 'create_update_Document')
//         .mockRejectedValueOnce(error)
// 
//       const res = await request(app)
//         .put('/status/saml/false')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({ error: 'Failed to change active status' })
//     })
// 
//     it('should handle Error instances during getDocument phase and return 500', async () => {
//       const error = new Error('Document not found')
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockRejectedValueOnce(error)
// 
//       const res = await request(app)
//         .put('/status/saml/false')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({ error: 'Failed to change active status' })
//     })
// 
//     it('should handle non-Error objects during update operations', async () => {
//       const dummyDoc = {
//         properties: {
//           id: 'saml',
//           name: 'SAML',
//           description: 'desc',
//           active: true
//         }
//       }
// 
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockResolvedValueOnce(dummyDoc)
//       const nonErrorObject = {
//         code: 'UPDATE_FAILED',
//         details: 'Connection lost'
//       }
//       jest
//         .spyOn(DataService.prototype, 'create_update_Document')
//         .mockRejectedValueOnce(nonErrorObject)
// 
//       const res = await request(app)
//         .put('/status/saml/false')
//         .set('x-request-id', requestId)
//         .set('x-user-id', userId)
// 
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({ error: 'Failed to change active status' })
//     })
//   })
// })
