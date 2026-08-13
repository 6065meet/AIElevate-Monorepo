// import {
//   generateConsentUrl,
//   validateTenant
// } from '../../controllers/EntraController'
// import entraManager from '../../managers/EntraManager'
// 
// jest.mock('../../managers/EntraManager')
// const mockEntraManager = entraManager as jest.Mocked<typeof entraManager>
// 
// describe('EntraController', () => {
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   describe('generateConsentUrl', () => {
//     it('should call entraManager.initiateConsentFlow and return its result', () => {
//       const fakeUrl = 'https://login.microsoftonline.com/...'
//       mockEntraManager.generateConsentUrl.mockReturnValue(fakeUrl)
// 
//       const result = generateConsentUrl()
// 
//       expect(mockEntraManager.generateConsentUrl).toHaveBeenCalledTimes(1)
//       expect(result).toBe(fakeUrl)
//     })
//   })
// 
//   describe('validateTenant', () => {
//     const tenantId = '123e4567-e89b-12d3-a456-426614174000'
// 
//     it('should call entraManager.validateTenant and return its result', async () => {
//       const mockResult = { status: 'success' } as {
//         status: 'success' | 'failure'
//         error?: string | undefined
//       }
//       mockEntraManager.validateTenant.mockResolvedValue(mockResult)
// 
//       const result = await validateTenant(tenantId)
// 
//       expect(mockEntraManager.validateTenant).toHaveBeenCalledWith(tenantId)
//       expect(result).toBe(mockResult)
//     })
// 
//     it('should propagate errors from entraManager.validateTenant', async () => {
//       const error = new Error('validation failed')
//       mockEntraManager.validateTenant.mockRejectedValue(error)
// 
//       await expect(validateTenant(tenantId)).rejects.toThrow(error)
//       expect(mockEntraManager.validateTenant).toHaveBeenCalledWith(tenantId)
//     })
//   })
// })
