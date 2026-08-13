// import express, { type Application } from 'express'
// import request from 'supertest'
// import {
//   getSecurityConfig,
//   updateSecurityConfig
// } from '../../controllers/SecurityController'
// import { logger } from '../../lib/logger'
// import { securityRouter } from '../../routes/security'
// import type {
//   DomainEntry,
//   IpEntry,
//   SecuritySettingsResponse
// } from '../../types/security'
// 
// jest.mock('../../controllers/SecurityController', () => ({
//   getSecurityConfig: jest.fn(),
//   updateSecurityConfig: jest.fn()
// }))
// 
// jest.mock('../../lib/logger', () => ({
//   logger: {
//     info: jest.fn(),
//     error: jest.fn()
//   }
// }))
// 
// jest.mock(
//   'express-rate-limit',
//   () => (): any => (_req: any, _res: any, next: any) => next()
// )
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
// describe('securityRouter', () => {
//   let app: Application
// 
//   const fakeConfig: SecuritySettingsResponse = {
//     domainSettings: {
//       active: true,
//       domains: [
//         {
//           domain: 'example.com',
//           description: 'Example domain',
//           createdAt: '2025-05-06T12:00:00Z'
//         } as DomainEntry
//       ]
//     },
//     ipSettings: {
//       active: false,
//       ips: [
//         {
//           ip: '127.0.0.1',
//           description: 'Localhost',
//           createdAt: '2025-05-06T12:00:00Z'
//         } as IpEntry
//       ]
//     }
//   }
// 
//   beforeAll(() => {
//     app = express()
//     app.use(express.json())
//     app.use(securityRouter)
//   })
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   describe('GET /config', () => {
//     it('200 & config, default headers', async () => {
//       ;(getSecurityConfig as jest.Mock).mockResolvedValue(fakeConfig)
// 
//       const res = await request(app).get('/config')
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(fakeConfig)
//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Obtained security config',
//           requestId: 'unknown',
//           userId: undefined,
//           metadata: { duration: expect.any(String) }
//         })
//       )
//     })
// 
//     it('200 & config, with headers', async () => {
//       ;(getSecurityConfig as jest.Mock).mockResolvedValue(fakeConfig)
// 
//       const res = await request(app)
//         .get('/config')
//         .set('x-request-id', 'abc-123')
//         .set('x-user-id', 'user-xyz')
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(fakeConfig)
//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Obtained security config',
//           requestId: 'abc-123',
//           userId: 'user-xyz',
//           metadata: { duration: expect.any(String) }
//         })
//       )
//     })
// 
//     it('400 & error when controller throws Error', async () => {
//       ;(getSecurityConfig as jest.Mock).mockRejectedValue(new Error('fail-get'))
// 
//       const res = await request(app).get('/config')
// 
//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({ error: 'fail-get' })
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting security config',
//         requestId: 'unknown',
//         userId: undefined,
//         error: 'fail-get'
//       })
//     })
// 
//     it('400 & error when controller rejects non-Error', async () => {
//       ;(getSecurityConfig as jest.Mock).mockRejectedValue('oops')
// 
//       const res = await request(app).get('/config')
// 
//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({ error: 'oops' })
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting security config',
//         requestId: 'unknown',
//         userId: undefined,
//         error: 'oops'
//       })
//     })
//   })
// 
//   describe('POST /config', () => {
//     it('200 & result, default headers', async () => {
//       const fakeResp = {}
//       ;(updateSecurityConfig as jest.Mock).mockResolvedValue(fakeResp)
// 
//       const res = await request(app)
//         .post('/config')
//         .send({ config: fakeConfig })
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(fakeResp)
//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Updated security config',
//           requestId: 'unknown',
//           userId: undefined,
//           metadata: { duration: expect.any(String) }
//         })
//       )
//     })
// 
//     it('200 & result, with headers', async () => {
//       const fakeResp = {}
//       ;(updateSecurityConfig as jest.Mock).mockResolvedValue(fakeResp)
// 
//       const res = await request(app)
//         .post('/config')
//         .set('x-request-id', 'req-456')
//         .set('x-user-id', 'user-abc')
//         .send({ config: fakeConfig })
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(fakeResp)
//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Updated security config',
//           requestId: 'req-456',
//           userId: 'user-abc',
//           metadata: { duration: expect.any(String) }
//         })
//       )
//     })
// 
//     it('400 & error when controller throws Error', async () => {
//       ;(updateSecurityConfig as jest.Mock).mockRejectedValue(
//         new Error('fail-update')
//       )
// 
//       const res = await request(app)
//         .post('/config')
//         .send({ config: fakeConfig })
// 
//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({ error: 'fail-update' })
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error updating security config',
//         requestId: 'unknown',
//         userId: undefined,
//         error: 'fail-update'
//       })
//     })
// 
//     it('400 & error when controller rejects non-Error', async () => {
//       ;(updateSecurityConfig as jest.Mock).mockRejectedValue(500)
// 
//       const res = await request(app)
//         .post('/config')
//         .send({ config: fakeConfig })
// 
//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({ error: '500' })
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error updating security config',
//         requestId: 'unknown',
//         userId: undefined,
//         error: '500'
//       })
//     })
//   })
// })
