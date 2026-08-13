// import { ZodError } from 'zod'
// import type { Schemas } from '@/library-common-resources/schemas'
// import { testsFixtures } from '@/library-common-resources/testing/fixtures'
// import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
// import { ClaimController } from '../../controllers/ClaimController'
// import { logger } from '../../lib/logger'
// 
// describe('ClaimController', () => {
//   let controller: ClaimController
//   let mockManager: Partial<Record<string, jest.Mock>>
//   const requestId = 'req-1'
//   const userId = 'user-1'
//   let logErrorSpy: jest.SpyInstance
// 
//   beforeEach(() => {
//     mockManager = {
//       getClaims: jest.fn(),
//       getClaim: jest.fn(),
//       getClaimLogs: jest.fn(),
//       getTraceDetails: jest.fn(),
//       getClaimEDIBuffer: jest.fn(),
//       logFeedback: jest.fn(),
//       getFilterOptions: jest.fn()
//     }
//     controller = new ClaimController(mockManager as any)
//     logErrorSpy = jest.spyOn(logger, 'error').mockImplementation(() => {})
//   })
// 
//   afterEach(() => {
//     jest.resetAllMocks()
//   })
// 
//   describe('constructor', () => {
//     it('initializes with default ClaimManager when no parameter provided', () => {
//       const defaultController = new ClaimController()
//       expect(defaultController).toBeInstanceOf(ClaimController)
//     })
// 
//     it('initializes with provided ClaimManager', () => {
//       const customController = new ClaimController(mockManager as any)
//       expect(customController).toBeInstanceOf(ClaimController)
//     })
//   })
// 
//   describe('getClaims', () => {
//     const validBody: ClaimDomain.ClaimListRequest = {
//       organizationIds: ['orgA'],
//       pageSize: 50
//     }
//     const fakeResponse: ClaimDomain.ClaimListResponse = {
//       totals: { count: 1 },
//       docs: [testsFixtures.claim.dataset.summary[0]]
//     }
// 
//     it('parses body and returns results from manager', async () => {
//       mockManager.getClaims?.mockResolvedValue(fakeResponse)
// 
//       const result = await controller.getClaims(
//         validBody as any,
//         requestId,
//         userId
//       )
// 
//       expect(result).toBe(fakeResponse)
//       expect(mockManager.getClaims).toHaveBeenCalledWith(
//         validBody,
//         requestId,
//         userId
//       )
//     })
// 
//     it('logs and rethrows on validation error', async () => {
//       const invalidBody = { pageSize: 'invalid' } // pageSize should be number, not string
//       await expect(
//         controller.getClaims(invalidBody as any, requestId, userId)
//       ).rejects.toThrow(ZodError)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error retrieving claims',
//         requestId,
//         userId,
//         error: expect.any(String)
//       })
//     })
// 
//     it('logs and rethrows when manager throws Error instance', async () => {
//       const error = new Error('manager fail')
//       mockManager.getClaims?.mockRejectedValue(error)
//       await expect(
//         controller.getClaims(validBody as any, requestId, userId)
//       ).rejects.toThrow(error)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error retrieving claims',
//         requestId,
//         userId,
//         error: error.message
//       })
//     })
// 
//     it('logs and rethrows when manager throws non-Error', async () => {
//       const errVal = 'oops'
//       mockManager.getClaims?.mockRejectedValue(errVal)
//       await expect(
//         controller.getClaims(validBody as any, requestId, userId)
//       ).rejects.toEqual(errVal)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error retrieving claims',
//         requestId,
//         userId,
//         error: String(errVal)
//       })
//     })
//   })
// 
//   describe('getClaim', () => {
//     const claimId = 'claim-1'
//     const fakeClaim: Schemas.Claim = {
//       id: '1',
//       updated_at: '2025-01-01T00:00:00Z',
//       encounter: {
//         id: 'enc-1',
//         checkin: '2025-01-01T08:00:00',
//         checkout: '2025-01-01T12:00:00'
//       },
//       organization_id: 'org-1',
//       summary: 'Test summary',
//       patient: {
//         id: 'pat-1',
//         firstname: 'Jane',
//         lastname: 'Doe'
//       },
//       provider: {
//         firstname: 'John',
//         lastname: 'Smith',
//         npi: '1234567890'
//       },
//       payer: {
//         id: 'payer-1',
//         name: 'BlueCross'
//       },
//       status: 'complete',
//       services: [],
//       created_at: '2025-01-01T00:00:00Z'
//     }
// 
//     it('returns result from manager', async () => {
//       mockManager.getClaim?.mockResolvedValue(fakeClaim)
// 
//       const result = await controller.getClaim(claimId, requestId, userId)
// 
//       expect(result).toBe(fakeClaim)
//       expect(mockManager.getClaim).toHaveBeenCalledWith(
//         claimId,
//         requestId,
//         userId
//       )
//     })
// 
//     it('logs and rethrows when manager throws Error instance', async () => {
//       const error = new Error('getClaim error')
//       mockManager.getClaim?.mockRejectedValue(error)
// 
//       await expect(
//         controller.getClaim(claimId, requestId, userId)
//       ).rejects.toThrow(error)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: `Error retrieving claim: ${claimId}`,
//         requestId,
//         userId,
//         error: error.message
//       })
//     })
// 
//     it('logs and rethrows when manager throws non-Error', async () => {
//       const errVal = 123
//       mockManager.getClaim?.mockRejectedValue(errVal)
// 
//       await expect(
//         controller.getClaim(claimId, requestId, undefined)
//       ).rejects.toEqual(errVal)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: `Error retrieving claim: ${claimId}`,
//         requestId,
//         userId: undefined,
//         error: String(errVal)
//       })
//     })
//   })
// 
//   describe('getClaimLogs', () => {
//     const claimId = '12345'
//     // Mock data that would pass claimLogEvent.parse() validation
//     const mockValidatedData = [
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
//       } satisfies ClaimDomain.ClaimLogEvent
//     ]
// 
//     it('returns validated result from manager for valid numeric claimId', async () => {
//       mockManager.getClaimLogs?.mockResolvedValue(mockValidatedData as any)
// 
//       const result = await controller.getClaimLogs(claimId, requestId, userId)
// 
//       expect(result).toEqual(mockValidatedData) // Should return the validated data
//       expect(mockManager.getClaimLogs).toHaveBeenCalledWith(
//         claimId,
//         requestId,
//         userId
//       )
//     })
// 
//     it('trims whitespace from numeric claimId', async () => {
//       const claimIdWithWhitespace = '  12345  '
//       mockManager.getClaimLogs?.mockResolvedValue(mockValidatedData as any)
// 
//       const result = await controller.getClaimLogs(
//         claimIdWithWhitespace,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(mockValidatedData)
//       expect(mockManager.getClaimLogs).toHaveBeenCalledWith(
//         '12345',
//         requestId,
//         userId
//       )
//     })
// 
//     it('works with undefined userId', async () => {
//       mockManager.getClaimLogs?.mockResolvedValue(mockValidatedData as any)
// 
//       const result = await controller.getClaimLogs(
//         claimId,
//         requestId,
//         undefined
//       )
// 
//       expect(result).toEqual(mockValidatedData)
//       expect(mockManager.getClaimLogs).toHaveBeenCalledWith(
//         claimId,
//         requestId,
//         undefined
//       )
//     })
// 
//     it('throws error for empty claimId', async () => {
//       await expect(
//         controller.getClaimLogs('', requestId, userId)
//       ).rejects.toThrow('Invalid claimId: must be a non-empty numeric string')
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error retrieving claim logs: ',
//         requestId,
//         userId,
//         error: 'Invalid claimId: must be a non-empty numeric string'
//       })
//     })
// 
//     it('throws error for whitespace-only claimId', async () => {
//       await expect(
//         controller.getClaimLogs('   ', requestId, userId)
//       ).rejects.toThrow('Invalid claimId: must be a non-empty numeric string')
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error retrieving claim logs:    ',
//         requestId,
//         userId,
//         error: 'Invalid claimId: must be a non-empty numeric string'
//       })
//     })
// 
//     it('throws error for null claimId', async () => {
//       await expect(
//         controller.getClaimLogs(null as any, requestId, userId)
//       ).rejects.toThrow('Invalid claimId: must be a non-empty numeric string')
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error retrieving claim logs: null',
//         requestId,
//         userId,
//         error: 'Invalid claimId: must be a non-empty numeric string'
//       })
//     })
// 
//     it('throws error for non-string claimId', async () => {
//       await expect(
//         controller.getClaimLogs(123 as any, requestId, userId)
//       ).rejects.toThrow('Invalid claimId: must be a non-empty numeric string')
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error retrieving claim logs: 123',
//         requestId,
//         userId,
//         error: 'Invalid claimId: must be a non-empty numeric string'
//       })
//     })
// 
//     it('throws error for claimId with non-numeric characters', async () => {
//       const invalidClaimIds = [
//         'claim123', // letters
//         'claim@123', // @ symbol
//         'claim#123', // # symbol
//         'claim 123', // space
//         'claim$123', // $ symbol
//         'claim.123', // dot
//         'claim/123', // forward slash
//         'claim\\123', // backslash
//         'claim%123', // percent
//         '123-456', // hyphen
//         '123_456', // underscore
//         'abc', // letters only
//         '12.34' // decimal
//       ]
// 
//       for (const invalidId of invalidClaimIds) {
//         await expect(
//           controller.getClaimLogs(invalidId, requestId, userId)
//         ).rejects.toThrow('Invalid claimId: must be a non-empty numeric string')
// 
//         expect(logErrorSpy).toHaveBeenCalledWith({
//           message: `Error retrieving claim logs: ${invalidId}`,
//           requestId,
//           userId,
//           error: 'Invalid claimId: must be a non-empty numeric string'
//         })
//       }
//     })
// 
//     it('accepts valid numeric claimIds', async () => {
//       const validClaimIds = ['123', '12345', '999999999', '0', '1000000']
// 
//       mockManager.getClaimLogs?.mockResolvedValue([])
// 
//       for (const validId of validClaimIds) {
//         const result = await controller.getClaimLogs(validId, requestId, userId)
//         expect(result).toEqual([])
//         expect(mockManager.getClaimLogs).toHaveBeenCalledWith(
//           validId,
//           requestId,
//           userId
//         )
//       }
//     })
// 
//     it('logs and rethrows when manager throws Error instance', async () => {
//       const error = new Error('Manager failed')
//       mockManager.getClaimLogs?.mockRejectedValue(error)
// 
//       await expect(
//         controller.getClaimLogs(claimId, requestId, userId)
//       ).rejects.toThrow(error)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: `Error retrieving claim logs: ${claimId}`,
//         requestId,
//         userId,
//         error: error.message
//       })
//     })
// 
//     it('logs and rethrows when manager throws non-Error', async () => {
//       const errVal = 'String error'
//       mockManager.getClaimLogs?.mockRejectedValue(errVal)
// 
//       await expect(
//         controller.getClaimLogs(claimId, requestId, userId)
//       ).rejects.toBe(errVal)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: `Error retrieving claim logs: ${claimId}`,
//         requestId,
//         userId,
//         error: String(errVal)
//       })
//     })
// 
//     it('validates each returned activity with Zod schema', async () => {
//       const validActivity = {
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
// 
//       mockManager.getClaimLogs?.mockResolvedValue([validActivity] as any)
// 
//       const result = await controller.getClaimLogs(claimId, requestId, userId)
// 
//       expect(result).toEqual([validActivity])
//       expect(result).toHaveLength(1)
//     })
// 
//     it('throws validation error when returned data has invalid structure', async () => {
//       const invalidActivity = {
//         id: 'trace-001',
//         // Missing required fields like workflow_id, claim_id, etc.
//         status: 'success'
//       }
// 
//       mockManager.getClaimLogs?.mockResolvedValue([invalidActivity] as any)
// 
//       await expect(
//         controller.getClaimLogs(claimId, requestId, userId)
//       ).rejects.toThrow() // Zod validation error
// 
//       expect(logErrorSpy).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: `Error retrieving claim logs: ${claimId}`,
//           requestId,
//           userId,
//           error: expect.any(String)
//         })
//       )
//     })
// 
//     it('handles empty array from manager correctly', async () => {
//       mockManager.getClaimLogs?.mockResolvedValue([] as any)
// 
//       const result = await controller.getClaimLogs(claimId, requestId, userId)
// 
//       expect(result).toEqual([])
//       expect(result).toHaveLength(0)
//     })
// 
//     it('validates multiple activities from manager', async () => {
//       const multipleActivities = [
//         {
//           id: 'trace-001',
//           workflow_id: 'wf1',
//           claim_id: '12345',
//           title: 'Insurance Verification',
//           status: 'success',
//           started_at: '2025-07-01T12:00:00Z',
//           ended_at: '2025-07-01T12:00:05Z',
//           input_output: {
//             inputs: { patient_id: '12345' },
//             outputs: { verified: true }
//           },
//           process_data: { step: 'verification' },
//           error: '',
//           elapsed_time: 5
//         },
//         {
//           id: 'trace-002',
//           workflow_id: 'wf2',
//           claim_id: '12345',
//           title: 'Payment Processing',
//           status: 'running',
//           started_at: '2025-07-01T12:01:00Z',
//           ended_at: '2025-07-01T12:01:10Z',
//           input_output: {
//             inputs: { amount: '1000' },
//             outputs: { processed: false }
//           },
//           process_data: { step: 'payment' },
//           error: '',
//           elapsed_time: 10
//         }
//       ] satisfies ClaimDomain.ClaimLogEvent[]
// 
//       mockManager.getClaimLogs?.mockResolvedValue(multipleActivities as any)
// 
//       const result = await controller.getClaimLogs(claimId, requestId, userId)
// 
//       expect(result).toEqual(multipleActivities)
//       expect(result).toHaveLength(2)
//     })
//   })
// 
//   describe('getClaimEDIBuffer', () => {
//     const claimId = 'abc123'
//     const requestId = 'req-789'
//     const userId = 'user-xyz'
//     const mockManager = {
//       getClaimEDIBuffer: jest.fn()
//     }
// 
//     let controller: ClaimController
//     let loggerSpy: jest.SpyInstance
// 
//     beforeEach(() => {
//       controller = new ClaimController(mockManager as any)
//       loggerSpy = jest.spyOn(logger, 'error').mockImplementation(() => {})
//       jest.clearAllMocks()
//     })
// 
//     it('returns result from claimManager', async () => {
//       const fakeResult = {
//         filename: 'Claim_abc123.edi',
//         content: Buffer.from('EDI-CONTENT'),
//         mimeType: 'application/edi-x12'
//       }
// 
//       mockManager.getClaimEDIBuffer.mockResolvedValue(fakeResult)
// 
//       const result = await controller.getClaimEDIBuffer(
//         claimId,
//         requestId,
//         userId
//       )
// 
//       expect(result).toBe(fakeResult)
//       expect(mockManager.getClaimEDIBuffer).toHaveBeenCalledWith(
//         claimId,
//         requestId,
//         userId
//       )
//       expect(loggerSpy).not.toHaveBeenCalled()
//     })
// 
//     it('logs and rethrows Error instance', async () => {
//       const error = new Error('manager failed')
//       mockManager.getClaimEDIBuffer.mockRejectedValue(error)
// 
//       await expect(
//         controller.getClaimEDIBuffer(claimId, requestId, userId)
//       ).rejects.toThrow(error)
// 
//       expect(loggerSpy).toHaveBeenCalledWith({
//         message: `Error retrieving edi data for claim: ${claimId}`,
//         requestId,
//         userId,
//         error: 'manager failed'
//       })
//     })
// 
//     it('logs and rethrows non-Error rejection', async () => {
//       const errorValue = 1234
//       mockManager.getClaimEDIBuffer.mockRejectedValue(errorValue)
// 
//       await expect(
//         controller.getClaimEDIBuffer(claimId, requestId, userId)
//       ).rejects.toEqual(errorValue)
// 
//       expect(loggerSpy).toHaveBeenCalledWith({
//         message: `Error retrieving edi data for claim: ${claimId}`,
//         requestId,
//         userId,
//         error: '1234'
//       })
//     })
//   })
// 
//   describe('logFeedback', () => {
//     const feedbackRequest = {
//       orgID: 'org-123',
//       claimId: 'claim-456',
//       feedbackType: 'up' as const,
//       comment: 'Great recommendation!'
//     }
// 
//     it('successfully logs feedback', async () => {
//       mockManager.logFeedback?.mockResolvedValue(undefined)
// 
//       await expect(
//         controller.logFeedback(feedbackRequest, userId, requestId)
//       ).resolves.toBeUndefined()
// 
//       expect(mockManager.logFeedback).toHaveBeenCalledWith(
//         feedbackRequest,
//         userId,
//         requestId
//       )
//       expect(logErrorSpy).not.toHaveBeenCalled()
//     })
// 
//     it('logs and rethrows Error instance', async () => {
//       const error = new Error('feedback logging failed')
//       mockManager.logFeedback?.mockRejectedValue(error)
// 
//       await expect(
//         controller.logFeedback(feedbackRequest, userId, requestId)
//       ).rejects.toThrow(error)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error logging customer feedback',
//         requestId,
//         userId,
//         error: 'feedback logging failed'
//       })
//     })
// 
//     it('logs and rethrows non-Error rejection', async () => {
//       const errorValue = { code: 500, message: 'Internal error' }
//       mockManager.logFeedback?.mockRejectedValue(errorValue)
// 
//       await expect(
//         controller.logFeedback(feedbackRequest, userId, requestId)
//       ).rejects.toEqual(errorValue)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error logging customer feedback',
//         requestId,
//         userId,
//         error: '[object Object]'
//       })
//     })
// 
//     it('handles feedback without comment', async () => {
//       const feedbackWithoutComment = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'up' as const
//       }
//       mockManager.logFeedback?.mockResolvedValue(undefined)
// 
//       await expect(
//         controller.logFeedback(feedbackWithoutComment, userId, requestId)
//       ).resolves.toBeUndefined()
// 
//       expect(mockManager.logFeedback).toHaveBeenCalledWith(
//         feedbackWithoutComment,
//         userId,
//         requestId
//       )
//       expect(logErrorSpy).not.toHaveBeenCalled()
//     })
//   })
// 
//   describe('getFilterOptions', () => {
//     const validRequest: ClaimDomain.ClaimFilterOptionsRequest = {
//       field: 'payer',
//       search: 'test',
//       limit: 25
//     }
//     const organizationIds = ['org1', 'org2']
// 
//     // Mock the validateOrgId function
//     const mockValidateOrgId = jest.fn()
//     beforeEach(() => {
//       // Mock the validateOrgId import
//       const routesHelper = require('../../lib/routes-helper-functions')
//       routesHelper.validateOrgId = mockValidateOrgId
//       mockValidateOrgId.mockResolvedValue(['validated-org1', 'validated-org2'])
//     })
// 
//     afterEach(() => {
//       mockValidateOrgId.mockReset()
//     })
// 
//     it('returns filter options from manager when request is successful', async () => {
//       const mockOptions = ['Option 1', 'Option 2', 'Option 3']
//       mockManager.getFilterOptions?.mockResolvedValue(mockOptions)
// 
//       const result = await controller.getFilterOptions(
//         validRequest,
//         organizationIds,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual({
//         field: 'payer',
//         options: mockOptions
//       })
//       expect(mockValidateOrgId).toHaveBeenCalledWith(organizationIds)
//       expect(mockManager.getFilterOptions).toHaveBeenCalledWith(
//         validRequest,
//         ['validated-org1', 'validated-org2'],
//         requestId,
//         userId
//       )
//       expect(logErrorSpy).not.toHaveBeenCalled()
//     })
// 
//     it('works without organization IDs', async () => {
//       const mockOptions = ['All Options']
//       mockManager.getFilterOptions?.mockResolvedValue(mockOptions)
// 
//       const result = await controller.getFilterOptions(
//         validRequest,
//         undefined,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual({
//         field: 'payer',
//         options: mockOptions
//       })
//       expect(mockValidateOrgId).not.toHaveBeenCalled()
//       expect(mockManager.getFilterOptions).toHaveBeenCalledWith(
//         validRequest,
//         undefined,
//         requestId,
//         userId
//       )
//     })
// 
//     it('works with empty organization IDs array', async () => {
//       const mockOptions = ['Empty Org Options']
//       mockManager.getFilterOptions?.mockResolvedValue(mockOptions)
// 
//       const result = await controller.getFilterOptions(
//         validRequest,
//         [],
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual({
//         field: 'payer',
//         options: mockOptions
//       })
//       expect(mockValidateOrgId).not.toHaveBeenCalled()
//       expect(mockManager.getFilterOptions).toHaveBeenCalledWith(
//         validRequest,
//         undefined,
//         requestId,
//         userId
//       )
//     })
// 
//     it('handles different field types correctly', async () => {
//       const patientNameRequest: ClaimDomain.ClaimFilterOptionsRequest = {
//         field: 'patientName',
//         search: 'john',
//         limit: 30
//       }
//       const mockPatientNames = ['John Doe', 'Johnny Smith']
//       mockManager.getFilterOptions?.mockResolvedValue(mockPatientNames)
// 
//       const result = await controller.getFilterOptions(
//         patientNameRequest,
//         organizationIds,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual({
//         field: 'patientName',
//         options: mockPatientNames
//       })
//       expect(mockManager.getFilterOptions).toHaveBeenCalledWith(
//         patientNameRequest,
//         ['validated-org1', 'validated-org2'],
//         requestId,
//         userId
//       )
//     })
// 
//     it('works with requests without search parameter', async () => {
//       const requestWithoutSearch: ClaimDomain.ClaimFilterOptionsRequest = {
//         field: 'claimStatus',
//         limit: 50
//       }
//       const mockStatuses = ['Active', 'Submitted', 'Processed']
//       mockManager.getFilterOptions?.mockResolvedValue(mockStatuses)
// 
//       const result = await controller.getFilterOptions(
//         requestWithoutSearch,
//         organizationIds,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual({
//         field: 'claimStatus',
//         options: mockStatuses
//       })
//     })
// 
//     it('works with requests without limit parameter (uses default)', async () => {
//       const requestWithoutLimit: ClaimDomain.ClaimFilterOptionsRequest = {
//         field: 'payer',
//         search: 'aetna'
//       }
//       const mockPayers = ['Aetna', 'Aetna Better Health']
//       mockManager.getFilterOptions?.mockResolvedValue(mockPayers)
// 
//       const result = await controller.getFilterOptions(
//         requestWithoutLimit,
//         organizationIds,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual({
//         field: 'payer',
//         options: mockPayers
//       })
//     })
// 
//     it('logs and rethrows when manager throws Error instance', async () => {
//       const error = new Error('Elasticsearch connection failed')
//       mockManager.getFilterOptions?.mockRejectedValue(error)
// 
//       await expect(
//         controller.getFilterOptions(
//           validRequest,
//           organizationIds,
//           requestId,
//           userId
//         )
//       ).rejects.toThrow(error)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error getting filter options',
//         requestId,
//         userId,
//         error: error.message
//       })
//     })
// 
//     it('logs and rethrows when manager throws non-Error', async () => {
//       const errorValue = 'Database connection timeout'
//       mockManager.getFilterOptions?.mockRejectedValue(errorValue)
// 
//       await expect(
//         controller.getFilterOptions(
//           validRequest,
//           organizationIds,
//           requestId,
//           userId
//         )
//       ).rejects.toEqual(errorValue)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error getting filter options',
//         requestId,
//         userId,
//         error: errorValue
//       })
//     })
// 
//     it('logs and rethrows when validateOrgId throws error', async () => {
//       const validationError = new Error('Invalid organization ID')
//       mockValidateOrgId.mockRejectedValue(validationError)
// 
//       await expect(
//         controller.getFilterOptions(
//           validRequest,
//           organizationIds,
//           requestId,
//           userId
//         )
//       ).rejects.toThrow(validationError)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error getting filter options',
//         requestId,
//         userId,
//         error: validationError.message
//       })
//     })
// 
//     it('handles undefined userId correctly', async () => {
//       const mockOptions = ['Option A', 'Option B']
//       mockManager.getFilterOptions?.mockResolvedValue(mockOptions)
// 
//       const result = await controller.getFilterOptions(
//         validRequest,
//         organizationIds,
//         requestId,
//         undefined
//       )
// 
//       expect(result).toEqual({
//         field: 'payer',
//         options: mockOptions
//       })
//       expect(mockManager.getFilterOptions).toHaveBeenCalledWith(
//         validRequest,
//         ['validated-org1', 'validated-org2'],
//         requestId,
//         undefined
//       )
//     })
// 
//     it('returns empty options array when manager returns empty array', async () => {
//       mockManager.getFilterOptions?.mockResolvedValue([])
// 
//       const result = await controller.getFilterOptions(
//         validRequest,
//         organizationIds,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual({
//         field: 'payer',
//         options: []
//       })
//     })
//   })
// })
