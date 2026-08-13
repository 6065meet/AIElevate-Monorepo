// import { handlePDFRequest } from '../../controllers/PdfController'
// import { logger } from '../../lib/logger'
// import * as RouteHelpers from '../../lib/routes-helper-functions'
// import * as PdfManager from '../../managers/PdfManager'
// 
// jest.mock('../../lib/logger', () => ({
//   logger: {
//     error: jest.fn()
//   }
// }))
// 
// describe('handlePDFRequest', () => {
//   const mockBody = { url: 'https://example.com' }
//   const mockHeaders = { authorization: 'Bearer token' }
//   const mockRequestId = 'req-123'
//   const mockUserId = 'user-456'
//   const mockBuffer = Buffer.from('PDF content')
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   it('should extract URL and return PDF buffer and contentDisposition', async () => {
//     jest
//       .spyOn(RouteHelpers, 'extractAndValidateUrl')
//       .mockReturnValue('https://validated.com')
//     jest.spyOn(PdfManager, 'generatePDFBuffer').mockResolvedValue({
//       buffer: mockBuffer,
//       contentDisposition: 'inline; filename="custom.pdf"'
//     })
// 
//     const result = await handlePDFRequest(
//       mockBody,
//       mockHeaders,
//       mockRequestId,
//       mockUserId
//     )
// 
//     expect(RouteHelpers.extractAndValidateUrl).toHaveBeenCalledWith(mockBody)
//     expect(PdfManager.generatePDFBuffer).toHaveBeenCalledWith(
//       'https://validated.com',
//       mockHeaders,
//       mockRequestId,
//       mockUserId
//     )
//     expect(result).toEqual({
//       buffer: mockBuffer,
//       contentDisposition: 'inline; filename="custom.pdf"'
//     })
//   })
// 
//   it('should log and rethrow if extractAndValidateUrl throws an Error', async () => {
//     const error = new Error('Invalid URL')
//     jest.spyOn(RouteHelpers, 'extractAndValidateUrl').mockImplementation(() => {
//       throw error
//     })
// 
//     await expect(
//       handlePDFRequest(mockBody, mockHeaders, mockRequestId, mockUserId)
//     ).rejects.toThrow('Invalid URL')
// 
//     expect(logger.error).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: 'Error validating params or generating PDF',
//         error: 'Invalid URL'
//       })
//     )
//   })
// 
//   it('should log and rethrow if extractAndValidateUrl throws a non-Error', async () => {
//     jest.spyOn(RouteHelpers, 'extractAndValidateUrl').mockImplementation(() => {
//       throw 'Unexpected string error'
//     })
// 
//     await expect(
//       handlePDFRequest(mockBody, mockHeaders, mockRequestId, mockUserId)
//     ).rejects.toBe('Unexpected string error')
// 
//     expect(logger.error).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: 'Error validating params or generating PDF',
//         error: 'Unexpected string error'
//       })
//     )
//   })
// })
