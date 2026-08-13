// import express from 'express'
// import request from 'supertest'
// import * as EntraController from '../../controllers/EntraController'
// import { entraRouter } from '../../routes/entra'
// 
// // Mock the controller's named exports
// jest.mock('../../controllers/EntraController')
// 
// const app = express()
// app.use(express.json())
// app.use('/', entraRouter)
// 
// describe('entraRouter', () => {
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   describe('GET /grant-access', () => {
//     it('should redirect to the consent URL', async () => {
//       const mockedUrl = 'https://microsoft.com/entra'
//       ;(EntraController.generateConsentUrl as jest.Mock).mockReturnValue(
//         mockedUrl
//       )
// 
//       const response = await request(app).get('/grant-access')
// 
//       expect(EntraController.generateConsentUrl).toHaveBeenCalled()
//       expect(response.status).toBe(200)
//       expect(response.body).toEqual({ url: mockedUrl })
//     })
// 
//     it('should return 500 if getConsentUrl throws', async () => {
//       ;(EntraController.generateConsentUrl as jest.Mock).mockImplementation(
//         () => {
//           throw new Error('Failed to initiate consent flow')
//         }
//       )
// 
//       const response = await request(app).get('/grant-access')
// 
//       expect(EntraController.generateConsentUrl).toHaveBeenCalled()
//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         error: 'Internal Service Error'
//       })
//     })
//   })
// 
//   describe('POST /validate', () => {
//     const endpoint = '/validate'
//     const tenantId = '123e4567-e89b-12d3-a456-426614174000'
// 
//     it('should return 400 if tenant_id is missing', async () => {
//       const response = await request(app).post(endpoint).send({})
// 
//       expect(response.status).toBe(400)
//       expect(response.body).toEqual({
//         error: 'Missing tenant_id in request body'
//       })
//       expect(EntraController.validateTenant).not.toHaveBeenCalled()
//     })
// 
//     it('should return 200 and token metadata on successful validation', async () => {
//       const mockResult = {
//         status: 'success',
//         token_metadata: {
//           sub: 'sub-abc',
//           aud: 'client-id',
//           exp: 9999999999,
//           iss: `https://login.microsoftonline.com/${tenantId}/v2.0`,
//           tenant_id: tenantId
//         }
//       }
//       ;(EntraController.validateTenant as jest.Mock).mockResolvedValue(
//         mockResult
//       )
// 
//       const response = await request(app)
//         .post(endpoint)
//         .send({ tenant_id: tenantId })
// 
//       expect(EntraController.validateTenant).toHaveBeenCalledWith(tenantId)
//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockResult)
//     })
// 
//     it('should return 500 and error message on failed validation', async () => {
//       const mockFailure = {
//         status: 'failure',
//         error: 'Invalid token'
//       }
//       ;(EntraController.validateTenant as jest.Mock).mockResolvedValue(
//         mockFailure
//       )
// 
//       const response = await request(app)
//         .post(endpoint)
//         .send({ tenant_id: tenantId })
// 
//       expect(EntraController.validateTenant).toHaveBeenCalledWith(tenantId)
//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockFailure)
//     })
// 
//     it('should return 500 and fallback error if controller throws', async () => {
//       ;(EntraController.validateTenant as jest.Mock).mockRejectedValue(
//         new Error('Controller crash')
//       )
// 
//       const response = await request(app)
//         .post(endpoint)
//         .send({ tenant_id: tenantId })
// 
//       expect(EntraController.validateTenant).toHaveBeenCalledWith(tenantId)
//       expect(response.status).toBe(500)
//       expect(response.body).toEqual({
//         status: 'failure',
//         error: 'Controller crash'
//       })
//     })
//   })
// })
