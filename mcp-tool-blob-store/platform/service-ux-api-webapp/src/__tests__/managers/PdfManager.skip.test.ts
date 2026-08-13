// import axios from 'axios'
// import { appConfig } from '../../config'
// import { logger } from '../../lib/logger'
// import { generatePDFBuffer } from '../../managers/PdfManager'
// 
// jest.mock('../../lib/logger', () => ({
//   logger: {
//     error: jest.fn()
//   }
// }))
// 
// describe('generatePDFBuffer', () => {
//   const mockUrl = 'https://example.com'
//   const mockHeaders = { authorization: 'Bearer token' }
//   const mockRequestId = 'req-123'
//   const mockUserId = 'user-456'
//   const mockBuffer = Buffer.from('PDF content')
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   it('should return buffer and contentDisposition from successful response', async () => {
//     axios.post.mockResolvedValue({
//       data: mockBuffer,
//       headers: {
//         'content-disposition': 'inline; filename="doc.pdf"'
//       }
//     })
// 
//     const result = await generatePDFBuffer(
//       mockUrl,
//       mockHeaders,
//       mockRequestId,
//       mockUserId
//     )
// 
//     expect(axios.post).toHaveBeenCalledWith(
//       `${appConfig.pdfGeneratorURL}/generate-pdf`,
//       { url: mockUrl },
//       {
//         headers: mockHeaders,
//         responseType: 'arraybuffer'
//       }
//     )
// 
//     expect(result).toEqual({
//       buffer: mockBuffer,
//       contentDisposition: 'inline; filename="doc.pdf"'
//     })
//   })
// 
//   it('should return buffer with undefined contentDisposition if not in headers', async () => {
//     axios.post.mockResolvedValue({
//       data: mockBuffer,
//       headers: {}
//     })
// 
//     const result = await generatePDFBuffer(
//       mockUrl,
//       mockHeaders,
//       mockRequestId,
//       mockUserId
//     )
// 
//     expect(result).toEqual({
//       buffer: mockBuffer,
//       contentDisposition: undefined
//     })
//   })
// 
//   it('should log and rethrow error if axios throws an Error object', async () => {
//     const error = new Error('PDF generation failed')
//     axios.post.mockRejectedValue(error)
// 
//     await expect(
//       generatePDFBuffer(mockUrl, mockHeaders, mockRequestId, mockUserId)
//     ).rejects.toThrow('PDF generation failed')
// 
//     expect(logger.error).toHaveBeenCalledWith({
//       message: 'Error with PDF generation service',
//       requestId: mockRequestId,
//       userId: mockUserId,
//       metadata: {
//         error: 'PDF generation failed'
//       }
//     })
//   })
// 
//   it('should log and rethrow non-Error values thrown by axios', async () => {
//     const nonError = 'Unexpected failure'
//     axios.post.mockRejectedValue(nonError)
// 
//     await expect(
//       generatePDFBuffer(mockUrl, mockHeaders, mockRequestId, mockUserId)
//     ).rejects.toBe(nonError)
// 
//     expect(logger.error).toHaveBeenCalledWith({
//       message: 'Error with PDF generation service',
//       requestId: mockRequestId,
//       userId: mockUserId,
//       metadata: {
//         error: 'Unknown error'
//       }
//     })
//   })
// })
