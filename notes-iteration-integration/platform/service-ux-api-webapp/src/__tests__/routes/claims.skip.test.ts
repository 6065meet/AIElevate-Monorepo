// import express from 'express'
// import request from 'supertest'
// import { ClaimController } from '../../controllers/ClaimController'
// import { logger } from '../../lib/logger'
// import { claimsRouter } from '../../routes/claims'

// jest.mock('../../lib/logger', () => ({
//   logger: {
//     info: jest.fn(),
//     error: jest.fn()
//   }
// }))

// // Mock the middlewares
// jest.mock('../../middlewares/requireAuth', () => ({
//   requireAuth: (req: any, res: any, next: any) => {
//     // Mock the requireAuth middleware to set userId like the real middleware does
//     req.userId =
//       req.user?.user?.email || (req.headers['x-user-id'] as string) || undefined
//     next()
//   }
// }))

// // Mock express-rate-limit
// jest.mock('express-rate-limit', () => {
//   return jest.fn(() => (req: any, res: any, next: any) => next())
// })

// describe('claimsRouter (prototype approach)', () => {
//   const mockGetClaims = jest.fn()
//   const mockGetClaim = jest.fn()
//   const mockGetClaimLogs = jest.fn()
//   const mockGetFilterOptions = jest.fn()

//   beforeEach(() => {
//     jest.clearAllMocks()

//     ClaimController.prototype.getClaims = mockGetClaims
//     ClaimController.prototype.getClaim = mockGetClaim
//     ClaimController.prototype.getClaimLogs = mockGetClaimLogs
//     ClaimController.prototype.getFilterOptions = mockGetFilterOptions
//   })

//   const app = express()
//   app.use(express.json())
//   app.use('/claims', claimsRouter)

//   describe('POST /claims', () => {
//     const dummyBody = { pageSize: 50, organizationIds: ['org1'] }
//     const dummyResult = { success: true }

//     it('returns 200 and logs info on success', async () => {
//       mockGetClaims.mockResolvedValue(dummyResult)

//       const res = await request(app)
//         .post('/claims')
//         .set('x-request-id', 'req-123')
//         .set('x-user-id', 'user-456')
//         .send(dummyBody)

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(dummyResult)

//       expect(mockGetClaims).toHaveBeenCalledWith(
//         dummyBody,
//         'req-123',
//         'user-456'
//       )

//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'POST /claims completed',
//           requestId: 'req-123',
//           userId: 'user-456',
//           metadata: expect.objectContaining({
//             duration: expect.any(String)
//           })
//         })
//       )
//     })

//     it('handles errors and logs error', async () => {
//       mockGetClaims.mockRejectedValue(new Error('fail'))

//       const res = await request(app)
//         .post('/claims')
//         .set('x-request-id', 'req-xyz')
//         .send(dummyBody)

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting all claims: fail'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Failed to get all claims',
//           requestId: 'req-xyz',
//           metadata: expect.objectContaining({
//             duration: expect.any(String),
//             error: 'fail'
//           })
//         })
//       )
//     })

//     it('handles non-Error rejections', async () => {
//       mockGetClaims.mockRejectedValue('some string error')

//       const res = await request(app).post('/claims').send(dummyBody)

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting all claims: some string error'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Failed to get all claims',
//           metadata: expect.objectContaining({
//             error: 'some string error'
//           })
//         })
//       )
//     })

//     it('accepts valid sort fields from ClaimSummarySchema', async () => {
//       const validBodyWithSort = {
//         pageSize: 25,
//         sort: { field: 'id', order: 'desc' }
//       }

//       mockGetClaims.mockResolvedValue(dummyResult)

//       const res = await request(app)
//         .post('/claims')
//         .set('x-request-id', 'req-sort-valid')
//         .send(validBodyWithSort)

//       expect(res.status).toBe(200)
//       expect(mockGetClaims).toHaveBeenCalledWith(
//         validBodyWithSort,
//         'req-sort-valid',
//         undefined
//       )
//     })

//     it('returns 400 for invalid sort field', async () => {
//       const invalidSortBody = {
//         pageSize: 25,
//         sort: { field: 'invalidField', order: 'asc' }
//       }

//       const res = await request(app)
//         .post('/claims')
//         .set('x-request-id', 'req-sort-invalid')
//         .send(invalidSortBody)

//       expect(res.status).toBe(400)
//       expect(res.body.success).toBe(false)
//       expect(res.body.error).toContain('Validation failed')
//       expect(res.body.error).toContain('expected one of')

//       // The controller should not be called for invalid requests
//       expect(mockGetClaims).not.toHaveBeenCalled()
//     })
//   })

//   describe('GET /claims/:id', () => {
//     const dummyResult = { id: 'abc123' }

//     it('returns 200 and logs info on success', async () => {
//       mockGetClaim.mockResolvedValue(dummyResult)

//       const res = await request(app)
//         .get('/claims/abc123')
//         .set('x-request-id', 'req-456')
//         .set('x-user-id', 'user-789')

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(dummyResult)

//       expect(mockGetClaim).toHaveBeenCalledWith('abc123', 'req-456', 'user-789')

//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Claim retrieved successfully',
//           requestId: 'req-456',
//           userId: 'user-789',
//           metadata: expect.objectContaining({
//             duration: expect.any(String)
//           })
//         })
//       )
//     })

//     it('handles errors and logs error', async () => {
//       mockGetClaim.mockRejectedValue(new Error('something went wrong'))

//       const res = await request(app)
//         .get('/claims/abc999')
//         .set('x-request-id', 'req-999')

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting claim: something went wrong'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Failed to get claim',
//           requestId: 'req-999',
//           metadata: expect.objectContaining({
//             duration: expect.any(String),
//             error: 'something went wrong'
//           })
//         })
//       )
//     })

//     it('handles non-Error rejections', async () => {
//       mockGetClaim.mockRejectedValue(42)

//       const res = await request(app).get('/claims/42')

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting claim: 42'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Failed to get claim',
//           metadata: expect.objectContaining({
//             error: '42'
//           })
//         })
//       )
//     })
//   })

//   describe('GET /claims/logs/:claimId', () => {
//     const mockClaimLogs = [
//       {
//         id: 'trace-001',
//         workflow_id: 'wf1',
//         claim_id: '12345',
//         title: 'Insurance Verification',
//         status: 'success',
//         started_at: '2025-07-01T12:00:00Z',
//         ended_at: '2025-07-01T12:00:05Z',
//         input_output: {
//           inputs: { patient_id: '12345' },
//           outputs: { verified: true }
//         },
//         process_data: { step: 'verification' },
//         error: '',
//         elapsed_time: 5
//       }
//     ]

//     it('returns 200 and logs info on success', async () => {
//       mockGetClaimLogs.mockResolvedValue(mockClaimLogs)

//       const res = await request(app)
//         .get('/claims/logs/12345')
//         .set('x-request-id', 'req-logs-123')
//         .set('x-user-id', 'user-logs-456')

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(mockClaimLogs)

//       expect(mockGetClaimLogs).toHaveBeenCalledWith(
//         '12345',
//         'req-logs-123',
//         'user-logs-456'
//       )

//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Claim logs retrieved successfully',
//           requestId: 'req-logs-123',
//           userId: 'user-logs-456',
//           metadata: expect.objectContaining({
//             claimId: '12345',
//             logsCount: 1,
//             duration: expect.any(String)
//           })
//         })
//       )
//     })

//     it('returns empty array when no logs found', async () => {
//       mockGetClaimLogs.mockResolvedValue([])

//       const res = await request(app)
//         .get('/claims/logs/67890')
//         .set('x-request-id', 'req-no-logs')

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual([])

//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Claim logs retrieved successfully',
//           metadata: expect.objectContaining({
//             claimId: '67890',
//             logsCount: 0
//           })
//         })
//       )
//     })

//     it('returns 400 for validation errors', async () => {
//       const validationError = new Error(
//         'Invalid claimId: must be a non-empty numeric string'
//       )
//       ;(validationError as any).statusCode = 400
//       mockGetClaimLogs.mockRejectedValue(validationError)

//       const res = await request(app)
//         .get('/claims/logs/invalid-claim')
//         .set('x-request-id', 'req-invalid')

//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({
//         error:
//           'Error while getting claim logs: Invalid claimId: must be a non-empty numeric string'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Failed to get claim logs',
//           requestId: 'req-invalid',
//           metadata: expect.objectContaining({
//             claimId: 'invalid-claim',
//             duration: expect.any(String),
//             error: 'Invalid claimId: must be a non-empty numeric string'
//           })
//         })
//       )
//     })

//     it('returns 500 for server errors', async () => {
//       mockGetClaimLogs.mockRejectedValue(
//         new Error('Database connection failed')
//       )

//       const res = await request(app)
//         .get('/claims/logs/12345')
//         .set('x-request-id', 'req-server-error')

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting claim logs: Database connection failed'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Failed to get claim logs',
//           requestId: 'req-server-error',
//           metadata: expect.objectContaining({
//             claimId: '12345',
//             duration: expect.any(String),
//             error: 'Database connection failed'
//           })
//         })
//       )
//     })

//     it('handles non-Error rejections', async () => {
//       mockGetClaimLogs.mockRejectedValue('unexpected error type')

//       const res = await request(app).get('/claims/logs/99999')

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting claim logs: unexpected error type'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Failed to get claim logs',
//           metadata: expect.objectContaining({
//             error: 'unexpected error type'
//           })
//         })
//       )
//     })

//     it('works without userId header', async () => {
//       mockGetClaimLogs.mockResolvedValue(mockClaimLogs)

//       const res = await request(app)
//         .get('/claims/logs/54321')
//         .set('x-request-id', 'req-no-user')

//       expect(res.status).toBe(200)
//       expect(mockGetClaimLogs).toHaveBeenCalledWith(
//         '54321',
//         'req-no-user',
//         undefined
//       )
//     })

//     it('uses default requestId when header missing', async () => {
//       mockGetClaimLogs.mockResolvedValue(mockClaimLogs)

//       const res = await request(app).get('/claims/logs/11111')

//       expect(res.status).toBe(200)
//       expect(mockGetClaimLogs).toHaveBeenCalledWith(
//         '11111',
//         'unknown',
//         undefined
//       )
//     })

//     it('accepts valid numeric claimIds', async () => {
//       const validClaimIds = ['123', '999999', '0', '12345']

//       for (const claimId of validClaimIds) {
//         mockGetClaimLogs.mockResolvedValue([])

//         const res = await request(app)
//           .get(`/claims/logs/${claimId}`)
//           .set('x-request-id', 'req-valid')

//         expect(res.status).toBe(200)
//         expect(mockGetClaimLogs).toHaveBeenCalledWith(
//           claimId,
//           'req-valid',
//           undefined
//         )
//       }
//     })

//     it('respects error.statusCode property', async () => {
//       const customError = new Error('Custom error with status code')
//       ;(customError as any).statusCode = 404
//       mockGetClaimLogs.mockRejectedValue(customError)

//       const res = await request(app)
//         .get('/claims/logs/12345')
//         .set('x-request-id', 'req-custom-status')

//       expect(res.status).toBe(404)
//       expect(res.body).toEqual({
//         error: 'Error while getting claim logs: Custom error with status code'
//       })
//     })
//   })

//   describe('GET /claims/:id/edi/download', () => {
//     const mockGetClaimEDIBuffer = jest.fn()

//     beforeEach(() => {
//       jest.clearAllMocks()
//       ClaimController.prototype.getClaimEDIBuffer = mockGetClaimEDIBuffer
//     })

//     const app = express()
//     app.use('/claims', claimsRouter)

//     it('returns EDI file on success', async () => {
//       mockGetClaimEDIBuffer.mockResolvedValue({
//         filename: 'Claim123.edi',
//         content: Buffer.from('EDI-CONTENT-HERE'),
//         mimeType: 'application/edi-x12'
//       })

//       const res = await request(app)
//         .get('/claims/123/edi/download')
//         .set('x-request-id', 'req-123')
//         .set('x-user-id', 'user-456')

//       expect(res.status).toBe(200)
//       expect(res.text).toBe('EDI-CONTENT-HERE')
//       expect(res.headers['content-type']).toBe('application/edi-x12')
//       expect(res.headers['content-disposition']).toBe(
//         'attachment; filename="Claim123.edi"'
//       )

//       expect(mockGetClaimEDIBuffer).toHaveBeenCalledWith(
//         '123',
//         'req-123',
//         'user-456'
//       )
//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'EDI file successfully sent',
//           requestId: 'req-123',
//           userId: 'user-456',
//           metadata: expect.objectContaining({ duration: expect.any(String) })
//         })
//       )
//     })

//     it('handles Error instance rejections', async () => {
//       mockGetClaimEDIBuffer.mockRejectedValue(new Error('boom'))

//       const res = await request(app)
//         .get('/claims/456/edi/download')
//         .set('x-request-id', 'req-456')

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting EDI file for claim: boom'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Failed to get EDI file for claim',
//           requestId: 'req-456',
//           metadata: expect.objectContaining({
//             duration: expect.any(String),
//             statusCode: 500,
//             error: 'boom'
//           })
//         })
//       )
//     })

//     it('handles non-Error rejections', async () => {
//       mockGetClaimEDIBuffer.mockRejectedValue('string error')

//       const res = await request(app).get('/claims/789/edi/download')

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting EDI file for claim: string error'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           requestId: 'unknown',
//           metadata: expect.objectContaining({
//             error: 'string error',
//             statusCode: 500
//           })
//         })
//       )
//     })

//     it('respects error.statusCode if present', async () => {
//       const err = new Error('Not found')
//       ;(err as any).statusCode = 404
//       mockGetClaimEDIBuffer.mockRejectedValue(err)

//       const res = await request(app)
//         .get('/claims/404/edi/download')
//         .set('x-request-id', 'req-404')

//       expect(res.status).toBe(404)
//       expect(res.body).toEqual({
//         error: 'Error while getting EDI file for claim: Not found'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           requestId: 'req-404',
//           metadata: expect.objectContaining({
//             statusCode: 404,
//             error: 'Not found'
//           })
//         })
//       )
//     })

//     it('handles missing headers (x-request-id, x-user-id)', async () => {
//       mockGetClaimEDIBuffer.mockResolvedValue({
//         filename: 'Claim999.edi',
//         content: Buffer.from('CONTENT'),
//         mimeType: 'application/edi-x12'
//       })

//       const res = await request(app).get('/claims/999/edi/download')

//       expect(res.status).toBe(200)
//       expect(mockGetClaimEDIBuffer).toHaveBeenCalledWith(
//         '999',
//         'unknown',
//         undefined
//       )
//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           requestId: 'unknown',
//           userId: undefined
//         })
//       )
//     })

//     it('falls back to 500 if error.statusCode is 0 (falsy)', async () => {
//       const err = new Error('Bad gateway')
//       ;(err as any).statusCode = 0

//       mockGetClaimEDIBuffer.mockRejectedValue(err)

//       const res = await request(app).get('/claims/bad/edi/download')

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting EDI file for claim: Bad gateway'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           metadata: expect.objectContaining({
//             statusCode: 500
//           })
//         })
//       )
//     })

//     it('uses 500 when error.statusCode is null (falsy)', async () => {
//       const err = new Error('Something broke')
//       ;(err as any).statusCode = null // defined, but falsy

//       mockGetClaimEDIBuffer.mockRejectedValue(err)

//       const res = await request(app).get('/claims/null-code/edi/download')

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting EDI file for claim: Something broke'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           metadata: expect.objectContaining({
//             statusCode: 500,
//             error: 'Something broke'
//           })
//         })
//       )
//     })
//   })

//   describe('POST /claims/feedback', () => {
//     const mockLogFeedback = jest.fn()
//     const headers = {
//       'x-request-id': 'test-request-id',
//       'x-user-id': 'test-user-id'
//     }

//     beforeEach(() => {
//       ClaimController.prototype.logFeedback = mockLogFeedback
//     })

//     it('successfully logs positive feedback', async () => {
//       const feedbackData = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'up'
//       }

//       mockLogFeedback.mockResolvedValue(undefined)

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set(headers)
//         .send(feedbackData)

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual({
//         message: 'Feedback logged successfully'
//       })
//       expect(mockLogFeedback).toHaveBeenCalledWith(
//         feedbackData,
//         'test-user-id',
//         'test-request-id'
//       )
//       expect(logger.error).not.toHaveBeenCalled()
//     })

//     it('successfully logs negative feedback with comment', async () => {
//       const feedbackData = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'down',
//         comment: 'The recommendation was not accurate'
//       }

//       mockLogFeedback.mockResolvedValue(undefined)

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set(headers)
//         .send(feedbackData)

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual({
//         message: 'Feedback logged successfully'
//       })
//       expect(mockLogFeedback).toHaveBeenCalledWith(
//         feedbackData,
//         'test-user-id',
//         'test-request-id'
//       )
//     })

//     it('returns 400 when comment is required for down feedback but missing', async () => {
//       const feedbackData = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'down'
//         // missing comment
//       }

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set(headers)
//         .send(feedbackData)

//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({
//         success: false,
//         error:
//           'Validation failed: comment: Comment is required when feedbackType is "down"'
//       })
//       expect(mockLogFeedback).not.toHaveBeenCalled()
//     })

//     it('returns 400 when comment is empty string for down feedback', async () => {
//       const feedbackData = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'down',
//         comment: '   ' // whitespace only
//       }

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set(headers)
//         .send(feedbackData)

//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({
//         success: false,
//         error:
//           'Validation failed: comment: Comment is required when feedbackType is "down"'
//       })
//       expect(mockLogFeedback).not.toHaveBeenCalled()
//     })

//     it('returns 400 for missing orgID', async () => {
//       const feedbackData = {
//         claimId: 'claim-456',
//         feedbackType: 'up'
//       }

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set(headers)
//         .send(feedbackData)

//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({
//         success: false,
//         error:
//           'Validation failed: orgID: Invalid input: expected string, received undefined'
//       })
//       expect(mockLogFeedback).not.toHaveBeenCalled()
//     })

//     it('returns 400 for missing claimId', async () => {
//       const feedbackData = {
//         orgID: 'org-123',
//         feedbackType: 'up'
//       }

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set(headers)
//         .send(feedbackData)

//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({
//         success: false,
//         error:
//           'Validation failed: claimId: Invalid input: expected string, received undefined'
//       })
//       expect(mockLogFeedback).not.toHaveBeenCalled()
//     })

//     it('returns 400 for invalid feedbackType', async () => {
//       const feedbackData = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'invalid'
//       }

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set(headers)
//         .send(feedbackData)

//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({
//         success: false,
//         error:
//           'Validation failed: feedbackType: Invalid option: expected one of "up"|"down"'
//       })
//       expect(mockLogFeedback).not.toHaveBeenCalled()
//     })

//     it('returns 400 for empty orgID', async () => {
//       const feedbackData = {
//         orgID: '',
//         claimId: 'claim-456',
//         feedbackType: 'up'
//       }

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set(headers)
//         .send(feedbackData)

//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({
//         success: false,
//         error: 'Validation failed: orgID: Organization ID is required'
//       })
//       expect(mockLogFeedback).not.toHaveBeenCalled()
//     })

//     it('returns 400 for empty claimId', async () => {
//       const feedbackData = {
//         orgID: 'org-123',
//         claimId: '',
//         feedbackType: 'up'
//       }

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set(headers)
//         .send(feedbackData)

//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({
//         success: false,
//         error: 'Validation failed: claimId: Claim ID is required'
//       })
//       expect(mockLogFeedback).not.toHaveBeenCalled()
//     })

//     it('returns 500 when controller throws error', async () => {
//       const feedbackData = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'up'
//       }

//       const error = new Error('Database connection failed')
//       mockLogFeedback.mockRejectedValue(error)

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set(headers)
//         .send(feedbackData)

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while logging feedback: Database connection failed'
//       })
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Failed to log feedback',
//         requestId: 'test-request-id',
//         userId: 'test-user-id',
//         metadata: {
//           duration: expect.stringMatching(/^\d+\.\d{2}ms$/),
//           error: 'Database connection failed'
//         }
//       })
//     })

//     it('returns 500 when controller throws non-Error', async () => {
//       const feedbackData = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'up'
//       }

//       const error = { code: 'DB_ERROR', message: 'Connection timeout' }
//       mockLogFeedback.mockRejectedValue(error)

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set(headers)
//         .send(feedbackData)

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while logging feedback: [object Object]'
//       })
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Failed to log feedback',
//         requestId: 'test-request-id',
//         userId: 'test-user-id',
//         metadata: {
//           duration: expect.stringMatching(/^\d+\.\d{2}ms$/),
//           error: '[object Object]'
//         }
//       })
//     })

//     it('handles missing headers gracefully', async () => {
//       const feedbackData = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'up'
//       }

//       mockLogFeedback.mockResolvedValue(undefined)

//       const res = await request(app).post('/claims/feedback').send(feedbackData)

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual({
//         message: 'Feedback logged successfully'
//       })
//       expect(mockLogFeedback).toHaveBeenCalledWith(
//         feedbackData,
//         '', // empty userId when header missing
//         'unknown' // default requestId
//       )
//     })

//     it('handles missing x-user-id header', async () => {
//       const feedbackData = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'up'
//       }

//       mockLogFeedback.mockResolvedValue(undefined)

//       const res = await request(app)
//         .post('/claims/feedback')
//         .set({ 'x-request-id': 'test-request-id' })
//         .send(feedbackData)

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual({
//         message: 'Feedback logged successfully'
//       })
//       expect(mockLogFeedback).toHaveBeenCalledWith(
//         feedbackData,
//         '', // empty userId when header missing
//         'test-request-id'
//       )
//     })
//   })

//   describe('POST /claims/filter-options', () => {
//     const validRequestBody = {
//       field: 'patientName',
//       search: 'john',
//       organizationIds: ['org1', 'org2'],
//       limit: 10
//     }

//     const mockResponseData = {
//       field: 'patientName',
//       options: ['John Doe', 'John Smith', 'Johnny Wilson']
//     }

//     it('returns 200 and calls controller with correct parameters on success', async () => {
//       mockGetFilterOptions.mockResolvedValue(mockResponseData)

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .set('x-request-id', 'req-123')
//         .set('x-user-id', 'user-456')
//         .send(validRequestBody)

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(mockResponseData)

//       expect(mockGetFilterOptions).toHaveBeenCalledWith(
//         {
//           field: 'patientName',
//           search: 'john',
//           limit: 10
//         },
//         ['org1', 'org2'],
//         'req-123',
//         'user-456'
//       )

//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Claim filters retrieved successfully',
//           requestId: 'req-123',
//           userId: 'user-456',
//           metadata: expect.objectContaining({
//             duration: expect.any(String)
//           })
//         })
//       )
//     })

//     it('works without organizationIds in request body', async () => {
//       const requestWithoutOrgIds = {
//         field: 'payer',
//         search: 'medicare'
//       }

//       mockGetFilterOptions.mockResolvedValue({
//         field: 'payer',
//         options: ['Medicare', 'Medicare Advantage']
//       })

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .set('x-request-id', 'req-456')
//         .send(requestWithoutOrgIds)

//       expect(res.status).toBe(200)
//       expect(mockGetFilterOptions).toHaveBeenCalledWith(
//         {
//           field: 'payer',
//           search: 'medicare',
//           limit: 250 // Default limit is applied by Zod schema
//         },
//         undefined,
//         'req-456',
//         undefined
//       )
//     })

//     it('works without search parameter (optional)', async () => {
//       const requestWithoutSearch = {
//         field: 'claimStatus',
//         organizationIds: ['org1']
//       }

//       mockGetFilterOptions.mockResolvedValue({
//         field: 'claimStatus',
//         options: ['submitted', 'approved', 'denied']
//       })

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .set('x-request-id', 'req-789')
//         .send(requestWithoutSearch)

//       expect(res.status).toBe(200)
//       expect(mockGetFilterOptions).toHaveBeenCalledWith(
//         {
//           field: 'claimStatus',
//           limit: 250 // Default limit is applied by Zod schema
//         },
//         ['org1'],
//         'req-789',
//         undefined
//       )
//     })

//     it('uses default limit when not provided', async () => {
//       const requestWithoutLimit = {
//         field: 'patientId',
//         search: '123'
//       }

//       mockGetFilterOptions.mockResolvedValue({
//         field: 'patientId',
//         options: ['123456', '123789']
//       })

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .send(requestWithoutLimit)

//       expect(res.status).toBe(200)
//       expect(mockGetFilterOptions).toHaveBeenCalledWith(
//         {
//           field: 'patientId',
//           search: '123',
//           limit: 250 // Default limit is applied by Zod schema
//         },
//         undefined,
//         'unknown',
//         undefined
//       )
//     })

//     it('accepts all valid field types', async () => {
//       const validFields = [
//         'patientName',
//         'payer',
//         'claimStatus',
//         'patientId',
//         'id',
//         'encounterId'
//       ]

//       for (const field of validFields) {
//         jest.clearAllMocks()

//         const requestBody = { field, search: 'test' }
//         mockGetFilterOptions.mockResolvedValue({
//           field,
//           options: [`${field}-option1`, `${field}-option2`]
//         })

//         const res = await request(app)
//           .post('/claims/filter-options')
//           .send(requestBody)

//         expect(res.status).toBe(200)
//         expect(mockGetFilterOptions).toHaveBeenCalledWith(
//           {
//             field,
//             search: 'test',
//             limit: 250 // Default limit is applied by Zod schema
//           },
//           undefined,
//           'unknown',
//           undefined
//         )
//       }
//     })

//     it('returns 400 for invalid field type', async () => {
//       const invalidFieldBody = {
//         field: 'invalidField',
//         search: 'test'
//       }

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .send(invalidFieldBody)

//       expect(res.status).toBe(400)
//       expect(res.body.success).toBe(false)
//       expect(res.body.error).toContain('Validation failed')
//       expect(mockGetFilterOptions).not.toHaveBeenCalled()
//     })

//     it('returns 400 for missing required field', async () => {
//       const missingFieldBody = {
//         search: 'test'
//       }

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .send(missingFieldBody)

//       expect(res.status).toBe(400)
//       expect(res.body.success).toBe(false)
//       expect(res.body.error).toContain('Validation failed')
//       expect(mockGetFilterOptions).not.toHaveBeenCalled()
//     })

//     it('returns 400 for search string too long', async () => {
//       const longSearchBody = {
//         field: 'patientName',
//         search: 'a'.repeat(101) // 101 characters, exceeds 100 limit
//       }

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .send(longSearchBody)

//       expect(res.status).toBe(400)
//       expect(res.body.success).toBe(false)
//       expect(res.body.error).toContain('Search term too long')
//       expect(mockGetFilterOptions).not.toHaveBeenCalled()
//     })

//     it('returns 400 for invalid limit value', async () => {
//       const invalidLimitBody = {
//         field: 'patientName',
//         search: 'test',
//         limit: 0 // Invalid - must be positive
//       }

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .send(invalidLimitBody)

//       expect(res.status).toBe(400)
//       expect(res.body.success).toBe(false)
//       expect(res.body.error).toContain('Validation failed')
//       expect(mockGetFilterOptions).not.toHaveBeenCalled()
//     })

//     it('returns 400 for limit exceeding maximum', async () => {
//       const exceedingLimitBody = {
//         field: 'patientName',
//         search: 'test',
//         limit: 501 // Exceeds 500 maximum
//       }

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .send(exceedingLimitBody)

//       expect(res.status).toBe(400)
//       expect(res.body.success).toBe(false)
//       expect(res.body.error).toContain('Validation failed')
//       expect(mockGetFilterOptions).not.toHaveBeenCalled()
//     })

//     it('returns 400 for invalid organizationIds format', async () => {
//       const invalidOrgIdsBody = {
//         field: 'patientName',
//         search: 'test',
//         organizationIds: 'not-an-array' // Should be array
//       }

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .send(invalidOrgIdsBody)

//       expect(res.status).toBe(400)
//       expect(res.body.success).toBe(false)
//       expect(res.body.error).toContain('Validation failed')
//       expect(mockGetFilterOptions).not.toHaveBeenCalled()
//     })

//     it('handles controller Error instances and logs error', async () => {
//       const error = new Error('Controller failed')
//       mockGetFilterOptions.mockRejectedValue(error)

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .set('x-request-id', 'req-error')
//         .set('x-user-id', 'user-error')
//         .send(validRequestBody)

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting filter options: Controller failed'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Failed to get filter options',
//           requestId: 'req-error',
//           userId: 'user-error',
//           metadata: expect.objectContaining({
//             duration: expect.any(String),
//             error: 'Controller failed'
//           })
//         })
//       )
//     })

//     it('handles controller non-Error rejections', async () => {
//       mockGetFilterOptions.mockRejectedValue('String error')

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .set('x-request-id', 'req-string-error')
//         .send(validRequestBody)

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while getting filter options: String error'
//       })

//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Failed to get filter options',
//           requestId: 'req-string-error',
//           metadata: expect.objectContaining({
//             error: 'String error'
//           })
//         })
//       )
//     })

//     it('handles missing headers gracefully', async () => {
//       mockGetFilterOptions.mockResolvedValue(mockResponseData)

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .send(validRequestBody)

//       expect(res.status).toBe(200)
//       expect(mockGetFilterOptions).toHaveBeenCalledWith(
//         {
//           field: 'patientName',
//           search: 'john',
//           limit: 10
//         },
//         ['org1', 'org2'],
//         'unknown', // default requestId
//         undefined // undefined userId
//       )
//     })

//     it('returns empty options array when controller returns empty array', async () => {
//       const emptyResponseData = {
//         field: 'patientName',
//         options: []
//       }

//       mockGetFilterOptions.mockResolvedValue(emptyResponseData)

//       const res = await request(app)
//         .post('/claims/filter-options')
//         .send(validRequestBody)

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(emptyResponseData)
//     })
//   })
// })
