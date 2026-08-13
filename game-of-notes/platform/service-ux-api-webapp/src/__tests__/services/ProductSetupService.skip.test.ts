// import axios from 'axios'
// import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
// import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
// import { appConfig } from '../../config'
// import { logger } from '../../lib/logger'
// import { ProductSetupService } from '../../services/ProductSetupService'

// // Mock axios, logger, and appConfig
// jest.mock('axios')
// jest.mock('../../lib/logger')
// jest.mock('../../config')
// jest.mock('@/library-common-resources/errors/exceptions')

// const mockedAxios = axios as jest.Mocked<typeof axios>
// const mockedLogger = logger as jest.Mocked<typeof logger>
// const mockedAppConfig = appConfig as jest.Mocked<typeof appConfig>
// const mockedGetExceptionMessage = getExceptionMessage as jest.MockedFunction<
//   typeof getExceptionMessage
// >

// describe('ProductSetupService', () => {
//   let productSetupService: ProductSetupService
//   const mockApiGatewayUrl = 'https://api.example.com'
//   const mockRequestId = 'test-request-id'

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

//   beforeEach(() => {
//     // Reset all mocks
//     jest.resetAllMocks()

//     // Mock appConfig
//     mockedAppConfig.apiGatewayUrl = mockApiGatewayUrl

//     // Mock getExceptionMessage
//     mockedGetExceptionMessage.mockReturnValue('Mocked error message')

//     // Create service instance
//     productSetupService = new ProductSetupService()
//   })

//   describe('configApply', () => {
//     it('should successfully apply configuration', async () => {
//       mockedAxios.post.mockResolvedValue({
//         data: mockProductSetupResponse,
//         status: 200
//       })

//       const result = await productSetupService.configApply(
//         mockProductSetupRequest,
//         mockRequestId
//       )

//       expect(mockedAxios.post).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/data/api/v1/product-setup/config/apply`,
//         mockProductSetupRequest,
//         {
//           headers: { 'Content-Type': 'application/json' }
//         }
//       )
//       expect(result).toEqual(mockProductSetupResponse)
//       expect(mockedLogger.error).not.toHaveBeenCalled()
//     })

//     it('should successfully apply configuration without requestId', async () => {
//       mockedAxios.post.mockResolvedValue({
//         data: mockProductSetupResponse,
//         status: 200
//       })

//       const result = await productSetupService.configApply(
//         mockProductSetupRequest
//       )

//       expect(mockedAxios.post).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/data/api/v1/product-setup/config/apply`,
//         mockProductSetupRequest,
//         {
//           headers: { 'Content-Type': 'application/json' }
//         }
//       )
//       expect(result).toEqual(mockProductSetupResponse)
//       expect(mockedLogger.error).not.toHaveBeenCalled()
//     })

//     it('should handle error when applying configuration fails', async () => {
//       const mockError = new Error('Network error')
//       mockedAxios.post.mockRejectedValue(mockError)

//       await expect(
//         productSetupService.configApply(mockProductSetupRequest, mockRequestId)
//       ).rejects.toThrow('Network error')

//       expect(mockedGetExceptionMessage).toHaveBeenCalledWith(mockError)
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while applying configuration',
//         requestId: mockRequestId,
//         metadata: {
//           error: 'Mocked error message'
//         }
//       })
//     })

//     it('should handle error when applying configuration fails without requestId', async () => {
//       const mockError = new Error('Network error')
//       mockedAxios.post.mockRejectedValue(mockError)

//       await expect(
//         productSetupService.configApply(mockProductSetupRequest)
//       ).rejects.toThrow('Network error')

//       expect(mockedGetExceptionMessage).toHaveBeenCalledWith(mockError)
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while applying configuration',
//         requestId: undefined,
//         metadata: {
//           error: 'Mocked error message'
//         }
//       })
//     })
//   })

//   describe('configTest', () => {
//     it('should successfully test configuration', async () => {
//       mockedAxios.post.mockResolvedValue({
//         data: mockProductSetupResponse,
//         status: 200
//       })

//       const result = await productSetupService.configTest(
//         mockProductSetupRequest,
//         mockRequestId
//       )

//       expect(mockedAxios.post).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/data/api/v1/product-setup/config/test`,
//         mockProductSetupRequest,
//         {
//           headers: { 'Content-Type': 'application/json' }
//         }
//       )
//       expect(result).toEqual(mockProductSetupResponse)
//       expect(mockedLogger.error).not.toHaveBeenCalled()
//     })

//     it('should successfully test configuration without requestId', async () => {
//       mockedAxios.post.mockResolvedValue({
//         data: mockProductSetupResponse,
//         status: 200
//       })

//       const result = await productSetupService.configTest(
//         mockProductSetupRequest
//       )

//       // Assert
//       expect(mockedAxios.post).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/data/api/v1/product-setup/config/test`,
//         mockProductSetupRequest,
//         {
//           headers: { 'Content-Type': 'application/json' }
//         }
//       )
//       expect(result).toEqual(mockProductSetupResponse)
//       expect(mockedLogger.error).not.toHaveBeenCalled()
//     })

//     it('should handle error when testing configuration fails', async () => {
//       const mockError = new Error('Test error')
//       mockedAxios.post.mockRejectedValue(mockError)

//       await expect(
//         productSetupService.configTest(mockProductSetupRequest, mockRequestId)
//       ).rejects.toThrow('Test error')

//       expect(mockedGetExceptionMessage).toHaveBeenCalledWith(mockError)
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while testing configuration',
//         requestId: mockRequestId,
//         metadata: {
//           error: 'Mocked error message'
//         }
//       })
//     })

//     it('should handle error when testing configuration fails without requestId', async () => {
//       const mockError = new Error('Test error')
//       mockedAxios.post.mockRejectedValue(mockError)

//       await expect(
//         productSetupService.configTest(mockProductSetupRequest)
//       ).rejects.toThrow('Test error')

//       expect(mockedGetExceptionMessage).toHaveBeenCalledWith(mockError)
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while testing configuration',
//         requestId: undefined,
//         metadata: {
//           error: 'Mocked error message'
//         }
//       })
//     })
//   })

//   describe('ping', () => {
//     it('should successfully ping product setup service', async () => {
//       mockedAxios.get.mockResolvedValue({
//         data: mockPingResponse,
//         status: 200
//       })

//       const result = await productSetupService.ping(mockRequestId)

//       expect(mockedAxios.get).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/data/api/v1/product-setup/ping`
//       )
//       expect(result).toEqual(mockPingResponse)
//       expect(mockedLogger.error).not.toHaveBeenCalled()
//     })

//     it('should successfully ping product setup service without requestId', async () => {
//       mockedAxios.get.mockResolvedValue({
//         data: mockPingResponse,
//         status: 200
//       })

//       const result = await productSetupService.ping()

//       expect(mockedAxios.get).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/data/api/v1/product-setup/ping`
//       )
//       expect(result).toEqual(mockPingResponse)
//       expect(mockedLogger.error).not.toHaveBeenCalled()
//     })

//     it('should handle error when ping fails', async () => {
//       const mockError = new Error('Ping error')
//       mockedAxios.get.mockRejectedValue(mockError)

//       await expect(productSetupService.ping(mockRequestId)).rejects.toThrow(
//         'Ping error'
//       )

//       expect(mockedGetExceptionMessage).toHaveBeenCalledWith(mockError)
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while pinging product setup service',
//         requestId: mockRequestId,
//         metadata: {
//           error: 'Mocked error message'
//         }
//       })
//     })

//     it('should handle error when ping fails without requestId', async () => {
//       const mockError = new Error('Ping error')
//       mockedAxios.get.mockRejectedValue(mockError)

//       await expect(productSetupService.ping()).rejects.toThrow('Ping error')

//       expect(mockedGetExceptionMessage).toHaveBeenCalledWith(mockError)
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while pinging product setup service',
//         requestId: undefined,
//         metadata: {
//           error: 'Mocked error message'
//         }
//       })
//     })
//   })

//   describe('status', () => {
//     it('should successfully get product setup status', async () => {
//       mockedAxios.get.mockResolvedValue({
//         data: mockStatusResponse,
//         status: 200
//       })

//       const result = await productSetupService.status(mockRequestId)

//       expect(mockedAxios.get).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/data/api/v1/product-setup/status`
//       )
//       expect(result).toEqual(mockStatusResponse)
//       expect(mockedLogger.error).not.toHaveBeenCalled()
//     })

//     it('should successfully get product setup status without requestId', async () => {
//       mockedAxios.get.mockResolvedValue({
//         data: mockStatusResponse,
//         status: 200
//       })

//       const result = await productSetupService.status()

//       expect(mockedAxios.get).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/data/api/v1/product-setup/status`
//       )
//       expect(result).toEqual(mockStatusResponse)
//       expect(mockedLogger.error).not.toHaveBeenCalled()
//     })

//     it('should handle error when getting status fails', async () => {
//       const mockError = new Error('Status error')
//       mockedAxios.get.mockRejectedValue(mockError)

//       await expect(productSetupService.status(mockRequestId)).rejects.toThrow(
//         'Status error'
//       )

//       expect(mockedGetExceptionMessage).toHaveBeenCalledWith(mockError)
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting product setup status',
//         requestId: mockRequestId,
//         metadata: {
//           error: 'Mocked error message'
//         }
//       })
//     })

//     it('should handle error when getting status fails without requestId', async () => {
//       const mockError = new Error('Status error')
//       mockedAxios.get.mockRejectedValue(mockError)

//       await expect(productSetupService.status()).rejects.toThrow('Status error')

//       expect(mockedGetExceptionMessage).toHaveBeenCalledWith(mockError)
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting product setup status',
//         requestId: undefined,
//         metadata: {
//           error: 'Mocked error message'
//         }
//       })
//     })
//   })
// })
