// import EntraManager from '../../managers/EntraManager'
// import entraService from '../../services/EntraService'
// 
// jest.mock('../../services/EntraService')
// 
// const mockedEntraService = entraService as jest.Mocked<typeof entraService>
// 
// describe('EntraManager', () => {
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   describe('generateConsentUrl', () => {
//     it('should call EntraService.generateConsentUrl and return its result', () => {
//       const fakeUrl = 'https://fake.url'
//       mockedEntraService.generateConsentUrl.mockReturnValue(fakeUrl)
// 
//       const result = EntraManager.generateConsentUrl()
// 
//       expect(mockedEntraService.generateConsentUrl).toHaveBeenCalledTimes(1)
//       expect(result).toBe(fakeUrl)
//     })
//   })
// 
//   describe('validateTenant', () => {
//     const tenantId = 'test-tenant-id'
// 
//     it('should call EntraService.validateTenant and return its result', async () => {
//       const mockResult = { status: 'success' } as {
//         status: 'success' | 'failure'
//         error?: string | undefined
//       }
//       mockedEntraService.validateTenant.mockResolvedValue(mockResult)
// 
//       const result = await EntraManager.validateTenant(tenantId)
// 
//       expect(mockedEntraService.validateTenant).toHaveBeenCalledWith(tenantId)
//       expect(result).toBe(mockResult)
//     })
// 
//     it('should propagate errors thrown by EntraService.validateTenant', async () => {
//       const error = new Error('Validation failed')
//       mockedEntraService.validateTenant.mockRejectedValue(error)
// 
//       await expect(EntraManager.validateTenant(tenantId)).rejects.toThrow(error)
//       expect(mockedEntraService.validateTenant).toHaveBeenCalledWith(tenantId)
//     })
//   })
// })
