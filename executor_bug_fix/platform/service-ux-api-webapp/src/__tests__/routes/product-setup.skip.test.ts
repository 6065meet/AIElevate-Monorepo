// import bodyParser from 'body-parser'
// import express, { type Express } from 'express'
// import request from 'supertest'
// import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'

// // Mock middleware
// jest.mock(
//   'express-rate-limit',
//   () => () => (req: any, res: any, next: any) => next()
// )
// jest.mock('../../middlewares/requireAuth', () => ({
//   requireAuth: (req: any, res: any, next: any) => {
//     req.user = { user: { email: req.headers['x-email'] } }
//     req.userId =
//       req.user?.user?.email || (req.headers['x-user-id'] as string) || undefined
//     next()
//   }
// }))

// // Mock controller
// const mockProductSetupController = {
//   applyConfiguration: jest.fn(),
//   testElasticSearchConnection: jest.fn(),
//   ping: jest.fn(),
//   status: jest.fn()
// }
// jest.mock('../../controllers/ProductSetupController', () => {
//   return {
//     ProductSetupController: jest.fn(() => mockProductSetupController)
//   }
// })

// // Mock the ValidatorMiddlewareFactory to work with standard Express middleware pattern
// jest.mock(
//   '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory',
//   () => ({
//     ValidatorMiddlewareFactory: jest.fn().mockImplementation(() => ({
//       create:
//         () =>
//         (config: any) =>
//         (handler: any) =>
//         async (req: any, res: any, next: any) => {
//           try {
//             const result = await handler({
//               userContext: {
//                 requestId: req.headers['x-request-id']
//               },
//               body: req.body,
//               send: (data: any) => res.json(data)
//             })
//             return result
//           } catch (error) {
//             return next(error)
//           }
//         }
//     }))
//   })
// )

// // Mock getValidatorMiddlewareFactoryParams
// jest.mock('../../lib/validatorMiddlewareFactory', () => ({
//   getValidatorMiddlewareFactoryParams: jest.fn(() => ({}))
// }))

// // Mock config
// jest.mock('../../config', () => ({
//   limiterConfig: {
//     windowMs: 15 * 60 * 1000,
//     max: 100
//   }
// }))

// // Mock logger
// jest.mock('../../lib/logger')

// import { productSetupRouter } from '../../routes/product-setup'

// describe('Product Setup Routes', () => {
//   let app: Express
//   const mockRequestId = 'test-request-id-123'

//   const mockProductSetupRequest: ProductSetupDomain.ProductSetupRequest = {
//     hosts: ['http://elasticsearch:9200'],
//     basic_user: 'elastic',
//     basic_pass: 'password123',
//     ca_certs: '',
//     verify_certs: false,
//     request_timeout: 30
//   }

//   const mockProductSetupResponse: ProductSetupDomain.ProductSetupResponse = {
//     ok: true
//   }

//   const mockPingResponse: ProductSetupDomain.ProductSetupPingResponse = {
//     ok: true
//   }

//   const mockStatusResponse: ProductSetupDomain.ProductSetupStatusResponse = {
//     ready: true,
//     elastic_deployed: true,
//     has_config: true,
//     hosts: ['http://elasticsearch:9200']
//   }

//   beforeAll(() => {
//     app = express()
//     app.use(bodyParser.json())
//     app.use('/product-setup', productSetupRouter)
//   })

//   beforeEach(() => {
//     jest.clearAllMocks()
//   })

//   describe('POST /product-setup/config/apply', () => {
//     it('should successfully apply configuration', async () => {
//       mockProductSetupController.applyConfiguration.mockResolvedValue(
//         mockProductSetupResponse
//       )

//       const response = await request(app)
//         .post('/product-setup/config/apply')
//         .set('x-request-id', mockRequestId)
//         .send(mockProductSetupRequest)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockProductSetupResponse)
//       expect(
//         mockProductSetupController.applyConfiguration
//       ).toHaveBeenCalledWith(mockProductSetupRequest, mockRequestId)
//     })

//     it('should handle configuration apply without request id', async () => {
//       mockProductSetupController.applyConfiguration.mockResolvedValue(
//         mockProductSetupResponse
//       )

//       const response = await request(app)
//         .post('/product-setup/config/apply')
//         .send(mockProductSetupRequest)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockProductSetupResponse)
//       expect(
//         mockProductSetupController.applyConfiguration
//       ).toHaveBeenCalledWith(mockProductSetupRequest, undefined)
//     })

//     it('should handle controller error when applying configuration', async () => {
//       const errorMessage = 'Configuration apply failed'
//       mockProductSetupController.applyConfiguration.mockRejectedValue(
//         new Error(errorMessage)
//       )

//       const response = await request(app)
//         .post('/product-setup/config/apply')
//         .set('x-request-id', mockRequestId)
//         .send(mockProductSetupRequest)

//       expect(response.status).toBe(500)
//       expect(
//         mockProductSetupController.applyConfiguration
//       ).toHaveBeenCalledWith(mockProductSetupRequest, mockRequestId)
//     })
//   })

//   describe('POST /product-setup/config/test', () => {
//     it('should successfully test ElasticSearch connection', async () => {
//       mockProductSetupController.testElasticSearchConnection.mockResolvedValue(
//         mockProductSetupResponse
//       )

//       const response = await request(app)
//         .post('/product-setup/config/test')
//         .set('x-request-id', mockRequestId)
//         .send(mockProductSetupRequest)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockProductSetupResponse)
//       expect(
//         mockProductSetupController.testElasticSearchConnection
//       ).toHaveBeenCalledWith(mockProductSetupRequest, mockRequestId)
//     })

//     it('should handle connection test without request id', async () => {
//       mockProductSetupController.testElasticSearchConnection.mockResolvedValue(
//         mockProductSetupResponse
//       )

//       const response = await request(app)
//         .post('/product-setup/config/test')
//         .send(mockProductSetupRequest)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockProductSetupResponse)
//       expect(
//         mockProductSetupController.testElasticSearchConnection
//       ).toHaveBeenCalledWith(mockProductSetupRequest, undefined)
//     })

//     it('should handle controller error when testing connection', async () => {
//       const errorMessage = 'Connection test failed'
//       mockProductSetupController.testElasticSearchConnection.mockRejectedValue(
//         new Error(errorMessage)
//       )

//       const response = await request(app)
//         .post('/product-setup/config/test')
//         .set('x-request-id', mockRequestId)
//         .send(mockProductSetupRequest)

//       expect(response.status).toBe(500)
//       expect(
//         mockProductSetupController.testElasticSearchConnection
//       ).toHaveBeenCalledWith(mockProductSetupRequest, mockRequestId)
//     })
//   })

//   describe('GET /product-setup/ping', () => {
//     it('should successfully ping ElasticSearch service', async () => {
//       mockProductSetupController.ping.mockResolvedValue(mockPingResponse)

//       const response = await request(app)
//         .get('/product-setup/ping')
//         .set('x-request-id', mockRequestId)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockPingResponse)
//       expect(mockProductSetupController.ping).toHaveBeenCalledWith(
//         mockRequestId
//       )
//     })

//     it('should handle ping without request id', async () => {
//       mockProductSetupController.ping.mockResolvedValue(mockPingResponse)

//       const response = await request(app).get('/product-setup/ping')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockPingResponse)
//       expect(mockProductSetupController.ping).toHaveBeenCalledWith(undefined)
//     })

//     it('should handle controller error when pinging', async () => {
//       const errorMessage = 'Ping failed'
//       mockProductSetupController.ping.mockRejectedValue(new Error(errorMessage))

//       const response = await request(app)
//         .get('/product-setup/ping')
//         .set('x-request-id', mockRequestId)

//       expect(response.status).toBe(500)
//       expect(mockProductSetupController.ping).toHaveBeenCalledWith(
//         mockRequestId
//       )
//     })
//   })

//   describe('GET /product-setup/status', () => {
//     it('should successfully get ElasticSearch status', async () => {
//       mockProductSetupController.status.mockResolvedValue(mockStatusResponse)

//       const response = await request(app)
//         .get('/product-setup/status')
//         .set('x-request-id', mockRequestId)

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockStatusResponse)
//       expect(mockProductSetupController.status).toHaveBeenCalledWith(
//         mockRequestId
//       )
//     })

//     it('should handle status request without request id', async () => {
//       mockProductSetupController.status.mockResolvedValue(mockStatusResponse)

//       const response = await request(app).get('/product-setup/status')

//       expect(response.status).toBe(200)
//       expect(response.body).toEqual(mockStatusResponse)
//       expect(mockProductSetupController.status).toHaveBeenCalledWith(undefined)
//     })

//     it('should handle controller error when getting status', async () => {
//       const errorMessage = 'Status retrieval failed'
//       mockProductSetupController.status.mockRejectedValue(
//         new Error(errorMessage)
//       )

//       const response = await request(app)
//         .get('/product-setup/status')
//         .set('x-request-id', mockRequestId)

//       expect(response.status).toBe(500)
//       expect(mockProductSetupController.status).toHaveBeenCalledWith(
//         mockRequestId
//       )
//     })
//   })

//   describe('Router Setup', () => {
//     it('should export productSetupRouter', () => {
//       expect(productSetupRouter).toBeDefined()
//       expect(typeof productSetupRouter).toBe('function')
//     })
//   })
// })
