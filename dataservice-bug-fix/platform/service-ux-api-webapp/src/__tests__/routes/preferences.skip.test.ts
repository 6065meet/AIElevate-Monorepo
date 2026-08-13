// import express from 'express'
// import { register } from 'prom-client'
// import request from 'supertest'
// import type { UserPreferences } from '../../types/users'

// const mockUpdate = jest.fn()
// const mockGet = jest.fn()

// jest.mock('../../services/UserService', () => {
//   return {
//     __esModule: true,
//     UserService: jest.fn().mockImplementation(() => ({
//       updateUserPreferences: mockUpdate,
//       getUserPreferences: mockGet
//     }))
//   }
// })

// jest.mock('../../middlewares/requireAuth', () => ({
//   requireAuth: (req: any, res: any, next: any) => {
//     // Mock the requireAuth middleware to set userId like the real middleware does
//     req.userId =
//       req.user?.user?.email || (req.headers['x-user-id'] as string) || undefined
//     next()
//   }
// }))

// const buildTestApp = () => {
//   const app = express()
//   app.use(express.json())

//   // Add middleware to simulate userId being set (like requireAuth would do)
//   app.use((req: any, res, next) => {
//     req.userId =
//       req.user?.user?.email || (req.headers['x-user-id'] as string) || undefined
//     next()
//   })

//   const { preferencesRouter } = require('../../routes/preferences')
//   app.use('/preferences', preferencesRouter)
//   return app
// }

// describe('PUT /preferences/:email', () => {
//   let app: express.Express
//   const headers = {
//     'x-request-id': 'test-req-id',
//     'x-user-id': 'test-user-id'
//   }

//   beforeEach(() => {
//     jest.resetModules()
//     register.clear()
//     app = buildTestApp()
//   })

//   afterEach(() => {
//     jest.clearAllMocks()
//   })

//   it('returns 200 on valid update', async () => {
//     const gatewayResponse = {
//       status: 'updated',
//       preferences: {
//         theme: 'dark',
//         sidebarOpen: true
//       }
//     }

//     mockUpdate.mockResolvedValue(gatewayResponse)

//     const payload: UserPreferences = {
//       theme: 'dark',
//       sidebarOpen: true
//     }

//     const res = await request(app)
//       .put('/preferences/test@example.com')
//       .set(headers)
//       .send(payload)

//     expect(res.status).toBe(200)
//     expect(res.body).toEqual(gatewayResponse)
//     expect(mockUpdate).toHaveBeenCalledWith(
//       'test@example.com',
//       payload,
//       'test-req-id',
//       'test-user-id'
//     )
//   })

//   it('returns 400 on invalid body (non-object)', async () => {
//     const res = await request(app)
//       .put('/preferences/test@example.com')
//       .set(headers)
//       .send([1, 2, 3])

//     expect(res.status).toBe(400)
//     expect(res.body).toEqual({
//       error: 'Invalid request body. Expected a JSON object of key-value pairs.'
//     })

//     expect(mockUpdate).not.toHaveBeenCalled()
//   })

//   it('returns 500 when service throws error', async () => {
//     mockUpdate.mockRejectedValue(new Error('Gateway is down'))

//     const res = await request(app)
//       .put('/preferences/test@example.com')
//       .set(headers)
//       .send({ theme: 'light' })

//     expect(res.status).toBe(500)
//     expect(res.body).toEqual({ error: 'Failed to update user preferences' })
//     expect(mockUpdate).toHaveBeenCalled()
//   })
// })

// describe('GET /preferences/:email', () => {
//   let app: express.Express
//   const headers = {
//     'x-request-id': 'test-req-id',
//     'x-user-id': 'test-user-id'
//   }

//   beforeEach(() => {
//     jest.resetModules()
//     register.clear()
//     app = buildTestApp()
//   })

//   afterEach(() => {
//     jest.clearAllMocks()
//   })

//   it('returns 200 and preferences when found', async () => {
//     const userPrefs = {
//       email: 'jane.doe@ailevate.com',
//       theme: 'dark',
//       notifications_enabled: true,
//       default_organization: 'johns-hopkins-hospital',
//       preferred_language: 'en',
//       sidebar_collapsed: false,
//       last_updated: '2025-04-07T14:23:00Z'
//     }

//     mockGet.mockResolvedValue(userPrefs)

//     const res = await request(app)
//       .get('/preferences/Jane.Doe@Ailevate.com') // test lowercase conversion
//       .set(headers)

//     expect(res.status).toBe(200)
//     expect(res.body).toEqual(userPrefs)

//     expect(mockGet).toHaveBeenCalledWith(
//       'jane.doe@ailevate.com',
//       'test-req-id',
//       'test-user-id'
//     )
//   })

//   it('returns 400 for invalid email format', async () => {
//     const res = await request(app)
//       .get('/preferences/invalid-email')
//       .set(headers)

//     expect(res.status).toBe(400)
//     expect(res.body).toEqual({ error: 'Invalid email format' })
//     expect(mockGet).not.toHaveBeenCalled()
//   })

//   it('returns 404 when preferences not found', async () => {
//     const notFoundError = new Error('User preferences not found')
//     notFoundError.message = 'Request failed with status code 404'

//     mockGet.mockRejectedValueOnce(notFoundError)

//     const res = await request(app)
//       .get('/preferences/jane.doe@ailevate.com')
//       .set(headers)

//     expect(res.status).toBe(404)
//     expect(res.body).toEqual({ message: 'User preferences not found' })
//     expect(mockGet).toHaveBeenCalled()
//   })

//   it('returns 500 for gateway/server errors', async () => {
//     const err = new Error('Internal gateway error')
//     mockGet.mockRejectedValueOnce(err)

//     const res = await request(app)
//       .get('/preferences/jane.doe@ailevate.com')
//       .set(headers)

//     expect(res.status).toBe(500)
//     expect(res.body).toEqual({ error: 'Failed to retrieve user preferences' })
//     expect(mockGet).toHaveBeenCalled()
//   })
// })
