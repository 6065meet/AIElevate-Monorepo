// import axios from 'axios'
// import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
// import { appConfig } from '../../config'
// import { MOCK_DAILY_DIGEST } from '../../mockContants'
// import { DataService } from '../../services/DataService'
// import RestService from '../../services/RestService'
// import { UserService } from '../../services/UserService'
// import type { EmailDigest } from '../../types/email-digest'
//
// jest.mock('../../types/endpoints', () => ({
//   ...jest.requireActual('../../types/endpoints'),
//   getApiGatewayUrl: jest.fn()
// }))
//
// describe('RestService', () => {
//   let restService: RestService
//   let userService: UserService
//   const OLD_ENV = process.env
//
//   describe('getLoginMethods', () => {
//     beforeEach(() => {
//       restService = new RestService()
//       jest.resetAllMocks()
//       jest.resetModules()
//       process.env = { ...OLD_ENV }
//     })
//
//     afterAll(() => {
//       process.env = OLD_ENV
//       jest.restoreAllMocks()
//     })
//
//     it('should return sorted login methods without the sortId field', async () => {
//       const docsResponse = {
//         docs: [
//           {
//             id: 'saml',
//             name: 'SAML',
//             description: 'Desc A',
//             active: true,
//             sortId: 2
//           },
//           {
//             id: 'microsoft',
//             name: 'Microsoft',
//             description: 'Desc B',
//             active: false,
//             sortId: 1
//           },
//           {
//             id: 'google',
//             name: 'Google',
//             description: 'Desc C',
//             active: true,
//             sortId: 3
//           }
//         ]
//       }
//
//       const documentDetails: Record<string, any> = {
//         saml: {
//           properties: {
//             id: '1',
//             name: 'SAML',
//             description: 'Desc A',
//             active: true,
//             sortId: 2
//           }
//         },
//         microsoft: {
//           properties: {
//             id: '2',
//             name: 'Microsoft',
//             description: 'Desc B',
//             active: false,
//             sortId: 1
//           }
//         },
//         google: {
//           properties: {
//             id: '3',
//             name: 'Google',
//             description: 'Desc C',
//             active: true,
//             sortId: 3
//           }
//         }
//       }
//
//       const getDocumentsSpy = jest
//         .spyOn(DataService.prototype, 'getDocuments')
//         .mockResolvedValueOnce(docsResponse)
//       const getDocumentSpy = jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockImplementation((index: string, docId: string) =>
//           Promise.resolve(documentDetails[docId])
//         )
//
//       const expectedLoginMethods = {
//         login_methods: [
//           {
//             id: 'microsoft',
//             name: 'Microsoft',
//             description: 'Desc B',
//             active: false
//           },
//           {
//             id: 'saml',
//             name: 'SAML',
//             description: 'Desc A',
//             active: true
//           },
//           {
//             id: 'google',
//             name: 'Google',
//             description: 'Desc C',
//             active: true
//           }
//         ]
//       } satisfies LoginDomain.LoginMethodsGetResponse
//
//       const request: LoginDomain.LoginMethodsGetRequest = {}
//       const result = await restService.getLoginMethods(request)
//
//       expect(getDocumentsSpy).toHaveBeenCalledWith(
//         appConfig.indices.authentication
//       )
//       expect(getDocumentSpy).toHaveBeenCalledTimes(docsResponse.docs.length)
//       expect(result).toEqual(expectedLoginMethods)
//     })
//
//     it('should handle document fetch failures by logging the error and then throw error in sorting', async () => {
//       const docsResponse = {
//         docs: [
//           {
//             id: 'saml',
//             name: 'SAML',
//             description: 'Desc A',
//             active: true,
//             sortId: 2
//           },
//           {
//             id: 'microsoft',
//             name: 'Microsoft',
//             description: 'Desc B',
//             active: false,
//             sortId: 1
//           }
//         ]
//       }
//       jest
//         .spyOn(DataService.prototype, 'getDocuments')
//         .mockResolvedValueOnce(docsResponse)
//       const error = new Error('Doc fetch failed')
//       jest
//         .spyOn(DataService.prototype, 'getDocument')
//         .mockImplementation((index: string, docId: string) => {
//           if (docId === 'saml') {
//             return Promise.resolve({
//               properties: {
//                 id: 'saml',
//                 name: 'SAML',
//                 description: 'Desc A',
//                 active: true,
//                 sortId: 2
//               }
//             })
//           }
//           return Promise.reject(error)
//         })
//
//       const consoleSpy = jest
//         .spyOn(console, 'error')
//         .mockImplementation(() => {})
//       const request: LoginDomain.LoginMethodsGetRequest = {}
//
//       await expect(restService.getLoginMethods(request)).rejects.toThrow()
//       expect(consoleSpy).toHaveBeenCalledWith(
//         'Error fetching details for docId: microsoft',
//         expect.any(Error)
//       )
//       consoleSpy.mockRestore()
//     })
//   })
//   describe('getEmailDigest', () => {
//     beforeEach(() => {
//       restService = new RestService()
//       userService = new UserService()
//       jest.resetAllMocks()
//       jest.resetModules()
//       process.env = { ...OLD_ENV }
//     })
//
//     afterAll(() => {
//       process.env = OLD_ENV
//     })
//     it('should return mock digest when MOCK_DATA is TRUE', async () => {
//       process.env.MOCK_DATA = 'TRUE'
//       const expectedResponse: EmailDigest = MOCK_DAILY_DIGEST
//
//       const response = await restService.getEmailDigest()
//       expect(response).toEqual(expectedResponse)
//     })
//
//     // TODO test needs to be updated due to moving env variables to config/index.ts
//     // it('should fetch login methods from the API when MOCK_DATA is NOT TRUE', async () => {
//     //   process.env.MOCK_DATA = 'FALSE'
//     //   const mockFetchResponse: EmailDigest = {
//     //     revenueKpis: {
//     //       costToCollection: getSecureRandomNumber(0, 1000),
//     //       revenueCollectionRate: getSecureRandomNumber(0, 1000),
//     //       accountsReceivable: getSecureRandomNumber(0, 1000)
//     //     },
//     //     claimStatistics: {
//     //       deniedClaims: getSecureRandomNumber(0, 1000),
//     //       deniedClaimsFixed: getSecureRandomNumber(0, 1000),
//     //       deniedClaimsResubmitted: getSecureRandomNumber(0, 1000)
//     //     },
//     //     platformPerformance: {
//     //       aiPredictions: getSecureRandomNumber(0, 1000),
//     //       commonMistakesDetected: getSecureRandomNumber(0, 1000)
//     //     },
//     //     lastUpdated: '2025-03-03T12:00:00Z'
//     //   } as EmailDigest
//
//     //   const axiosClient = jest
//     //     .fn()
//     //     .mockResolvedValueOnce({ data: mockFetchResponse })
//     //   ;(applyCaseMiddleware as jest.Mock).mockReturnValueOnce(axiosClient)
//     //   ;(axios.create as jest.Mock).mockReturnValueOnce(axiosClient)
//
//     //   const response = await restService.getEmailDigest()
//     //   expect(response).toEqual(mockFetchResponse)
//     // })
//   })
//
//   describe('getUserManagement', () => {
//     it('should return temporary user management data', async () => {
//       const response = await userService.getUserManagement({})
//       expect(response).toEqual({
//         UserManagement: [{ name: 'TEMP', id: 'Temp_UM' }]
//       })
//     })
//   })
//
//   describe('getTechnicalIntegration', () => {
//     it('should return temporary technical integration data', async () => {
//       const response = await restService.getTechnicalIntegration({})
//       expect(response).toEqual({
//         technicalIntegration: [{ name: 'TEMP', id: 'Temp_TI' }]
//       })
//     })
//   })
//
//   describe('getConfigurationSubMenu', () => {
//     const dummyAuth = [
//       { name: 'Status', id: 'status' },
//       { name: 'SAML', id: 'saml' },
//       { name: 'Microsoft', id: 'microsoft' },
//       { name: 'Google', id: 'google' },
//       { name: 'Magic Link', id: 'magic_link' }
//     ]
//     const authResponse = {
//       data: {
//         docs: dummyAuth.slice(1)
//       }
//     }
//
//     beforeEach(() => {
//       process.env.API_GATEWAY_URL = 'http://dummy.gateway'
//       process.env.AUTHENTICATION_INDEX = 'dummyAuthIndex'
//     })
//
//     it('should return configuration submenu data with all sections when there is no filter and all calls succeed', async () => {
//       axios.get.mockResolvedValueOnce(authResponse)
//       const response = await restService.getConfigurationSubMenu({})
//       expect(response).toEqual({
//         configuration: [
//           { authentication: dummyAuth },
//           { userManagement: [{ name: 'TEMP', id: 'Temp_UM' }] },
//           { technicalIntegration: [{ name: 'TEMP', id: 'Temp_TI' }] }
//         ]
//       })
//     })
//
//     it('should filter configuration submenu data based on the provided filter (matching only some authentication items)', async () => {
//       axios.get.mockResolvedValueOnce(authResponse)
//       const response = await restService.getConfigurationSubMenu({
//         filter: 'm'
//       })
//       expect(response).toEqual({
//         configuration: [
//           {
//             authentication: [
//               { name: 'SAML', id: 'saml' },
//               { name: 'Microsoft', id: 'microsoft' },
//               { name: 'Magic Link', id: 'magic_link' }
//             ]
//           },
//           { userManagement: [{ name: 'TEMP', id: 'Temp_UM' }] },
//           { technicalIntegration: [{ name: 'TEMP', id: 'Temp_TI' }] }
//         ]
//       })
//     })
//
//     it('should skip sections when filter applied eliminates items', async () => {
//       axios.get.mockResolvedValueOnce(authResponse)
//       const response = await restService.getConfigurationSubMenu({
//         filter: 'otter'
//       })
//       expect(response).toEqual({
//         configuration: []
//       })
//     })
//
//     it('should skip the authentication section when docs array is empty', async () => {
//       const emptyAuthResponse = { data: { docs: [] } }
//       axios.get.mockResolvedValueOnce(emptyAuthResponse)
//       const response = await restService.getConfigurationSubMenu({})
//       expect(response).toEqual({
//         configuration: [
//           { userManagement: [{ name: 'TEMP', id: 'Temp_UM' }] },
//           { technicalIntegration: [{ name: 'TEMP', id: 'Temp_TI' }] }
//         ]
//       })
//     })
//
//     it('should skip authentication section if axios.get rejects', async () => {
//       const errorMessage = 'Auth network error'
//       axios.get.mockRejectedValueOnce(new Error(errorMessage))
//       const consoleErrorSpy = jest
//         .spyOn(console, 'error')
//         .mockImplementation(() => {})
//
//       const response = await restService.getConfigurationSubMenu({})
//       expect(response).toEqual({
//         configuration: [
//           { userManagement: [{ name: 'TEMP', id: 'Temp_UM' }] },
//           { technicalIntegration: [{ name: 'TEMP', id: 'Temp_TI' }] }
//         ]
//       })
//       expect(consoleErrorSpy).toHaveBeenCalledWith(
//         'Error fetching authentication methods:',
//         expect.any(Error)
//       )
//       consoleErrorSpy.mockRestore()
//     })
//
//     it('should skip userManagement section if getUserManagement rejects', async () => {
//       // Silence console.error for this test
//       const consoleErrorSpy = jest
//         .spyOn(console, 'error')
//         .mockImplementation(() => {})
//       axios.get.mockResolvedValueOnce(authResponse)
//       jest
//         .spyOn(UserService.prototype, 'getUserManagement')
//         .mockRejectedValue(new Error('UM error'))
//
//       const response = await restService.getConfigurationSubMenu({})
//
//       // Verify the error was logged
//       expect(consoleErrorSpy).toHaveBeenCalledWith(
//         'Error fetching user management:',
//         expect.any(Error)
//       )
//
//       // Restore original console.error
//       consoleErrorSpy.mockRestore()
//       expect(response).toEqual({
//         configuration: [
//           { authentication: dummyAuth },
//           { technicalIntegration: [{ name: 'TEMP', id: 'Temp_TI' }] }
//         ]
//       })
//     })
//
//     it('should skip technicalIntegration section if getTechnicalIntegration rejects', async () => {
//       axios.get.mockResolvedValueOnce(authResponse)
//       jest
//         .spyOn(restService, 'getTechnicalIntegration')
//         .mockRejectedValue(new Error('TI error'))
//
//       const consoleErrorSpy = jest
//         .spyOn(console, 'error')
//         .mockImplementation(() => {})
//
//       const response = await restService.getConfigurationSubMenu({})
//       expect(response).toEqual({
//         configuration: [
//           { authentication: dummyAuth },
//           { userManagement: [{ name: 'TEMP', id: 'Temp_UM' }] }
//         ]
//       })
//       expect(consoleErrorSpy).toHaveBeenCalledWith(
//         'Error fetching technical integration:',
//         expect.any(Error)
//       )
//       consoleErrorSpy.mockRestore()
//     })
//
//     it('should handle when all three sections throw errors', async () => {
//       axios.get.mockRejectedValueOnce(new Error('Auth error'))
//       jest
//         .spyOn(UserService.prototype, 'getUserManagement')
//         .mockRejectedValue(new Error('UM error'))
//       jest
//         .spyOn(restService, 'getTechnicalIntegration')
//         .mockRejectedValue(new Error('TI error'))
//       const consoleErrorSpy = jest
//         .spyOn(console, 'error')
//         .mockImplementation(() => {})
//
//       const response = await restService.getConfigurationSubMenu({
//         filter: 'any'
//       })
//       expect(response).toEqual({
//         configuration: []
//       })
//       expect(consoleErrorSpy).toHaveBeenCalledTimes(3)
//       consoleErrorSpy.mockRestore()
//     })
//   })
// })
