// import express from 'express'
// import request from 'supertest'
// import { ValidationError } from '@/library-common-resources/errors/exceptions'
// import { handlePDFRequest } from '../../controllers/PdfController'
// import { logger } from '../../lib/logger'
// import { pdfRouter } from '../../routes/pdf'
// 
// // Mock dependencies
// jest.mock('../../controllers/PdfController')
// jest.mock('../../lib/logger', () => ({
//   logger: {
//     info: jest.fn(),
//     error: jest.fn()
//   }
// }))
// jest.mock('../../middlewares/requireAuth', () => ({
//   requireAuth: (req: any, res: any, next: any) => {
//     // Mock the requireAuth middleware to set userId like the real middleware does
//     req.userId =
//       req.user?.user?.email || (req.headers['x-user-id'] as string) || undefined
//     next()
//   }
// }))
// jest.mock(
//   'express-rate-limit',
//   () => () => (req: any, res: any, next: any) => next()
// )
// 
// describe('POST /export/pdf', () => {
//   const app = express()
//   app.use(express.json())
//   app.use('/export', pdfRouter)
// 
//   const mockBuffer = Buffer.from('PDF content')
// 
//   const defaultHeaders = {
//     'x-request-id': 'test-request-id',
//     'x-user-id': 'test-user-id'
//   }
// 
//   const originalNow = global.performance.now
// 
//   let callCount = 0
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
// 
//     Object.defineProperty(global.performance, 'now', {
//       configurable: true,
//       writable: true,
//       value: () => {
//         callCount++
//         return callCount === 1 ? 1000 : 1100
//       }
//     })
//   })
// 
//   afterEach(() => {
//     Object.defineProperty(global.performance, 'now', {
//       configurable: true,
//       writable: true,
//       value: originalNow
//     })
//   })
// 
//   it('should generate a PDF and return 200 with proper headers', async () => {
//     ;(handlePDFRequest as jest.Mock).mockResolvedValue({
//       buffer: mockBuffer,
//       contentDisposition: 'inline; filename="custom.pdf"'
//     })
// 
//     const res = await request(app)
//       .post('/export/pdf')
//       .set(defaultHeaders)
//       .send({ url: 'https://example.com' })
// 
//     expect(res.status).toBe(200)
//     expect(res.header['content-type']).toBe('application/pdf')
//     expect(res.header['content-disposition']).toBe(
//       'inline; filename="custom.pdf"'
//     )
//     expect(res.header['content-transfer-encoding']).toBe('binary')
//     expect(res.body.toString()).toBe(mockBuffer.toString())
// 
//     expect(logger.info).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: 'created PDF report',
//         requestId: 'test-request-id',
//         userId: 'test-user-id',
//         metadata: { duration: '100.00ms' }
//       })
//     )
//   })
// 
//   it('should fallback to default filename if contentDisposition is undefined', async () => {
//     ;(handlePDFRequest as jest.Mock).mockResolvedValue({
//       buffer: mockBuffer,
//       contentDisposition: undefined
//     })
// 
//     const res = await request(app)
//       .post('/export/pdf')
//       .set(defaultHeaders)
//       .send({ url: 'https://example.com' })
// 
//     expect(res.header['content-disposition']).toBe(
//       'attachment; filename=document.pdf'
//     )
//   })
// 
//   it('should return 400 if ValidationError is thrown', async () => {
//     ;(handlePDFRequest as jest.Mock).mockRejectedValue(
//       new ValidationError('Invalid input')
//     )
// 
//     const res = await request(app)
//       .post('/export/pdf')
//       .set(defaultHeaders)
//       .send({ url: '' })
// 
//     expect(res.status).toBe(400)
//     expect(res.body).toEqual({ error: 'Invalid input' })
//     expect(logger.error).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: 'Failed to generate PDF',
//         error: 'Invalid input'
//       })
//     )
//   })
// 
//   it('should return 500 for unexpected errors', async () => {
//     ;(handlePDFRequest as jest.Mock).mockRejectedValue(
//       new Error('Unexpected failure')
//     )
// 
//     const res = await request(app)
//       .post('/export/pdf')
//       .set(defaultHeaders)
//       .send({ url: 'https://example.com' })
// 
//     expect(res.status).toBe(500)
//     expect(res.body).toEqual({
//       success: false,
//       error: 'Unexpected failure'
//     })
//     expect(logger.error).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: 'Failed to generate PDF',
//         error: 'Unexpected failure'
//       })
//     )
//   })
// 
//   it('should fallback to "unknown" requestId if header is missing', async () => {
//     ;(handlePDFRequest as jest.Mock).mockResolvedValue({
//       buffer: Buffer.from('PDF content'),
//       contentDisposition: undefined
//     })
// 
//     const res = await request(app)
//       .post('/export/pdf')
//       .send({ url: 'https://example.com' }) // no x-request-id header
// 
//     expect(res.status).toBe(200)
//     expect(logger.info).toHaveBeenCalledWith(
//       expect.objectContaining({
//         requestId: 'unknown'
//       })
//     )
//   })
// 
//   it('should handle non-Error type and return generic message', async () => {
//     ;(handlePDFRequest as jest.Mock).mockRejectedValue(
//       'some unexpected string error'
//     )
// 
//     const res = await request(app)
//       .post('/export/pdf')
//       .send({ url: 'https://example.com' })
// 
//     expect(res.status).toBe(500)
//     expect(res.body).toEqual({
//       success: false,
//       error: 'Failed to generate PDF'
//     })
//     expect(logger.error).toHaveBeenCalledWith(
//       expect.objectContaining({
//         error: 'Failed to generate PDF'
//       })
//     )
//   })
// })
