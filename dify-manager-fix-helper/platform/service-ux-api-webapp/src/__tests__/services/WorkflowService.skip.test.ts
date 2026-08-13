// import { appConfig } from '../../config'
// import { logger } from '../../lib/logger'
// import type { ClaimAgentLogResponse } from '../../schemas/claims'
// import { WorkflowService } from '../../services/WorkflowService'
// 
// // Mock axios and logger
// jest.mock('../../lib/logger')
// 
// // Mock appConfig
// jest.mock('../../config', () => ({
//   appConfig: {
//     apiGatewayUrl: 'https://test-gateway.example.com'
//   }
// }))
// 
// describe('WorkflowService', () => {
//   let workflowService: WorkflowService
//   let logInfoSpy: jest.SpyInstance
//   let logErrorSpy: jest.SpyInstance
// 
//   beforeEach(() => {
//     // Reset all mocks
//     jest.resetAllMocks()
// 
//     // Create new service instance
//     workflowService = new WorkflowService()
// 
//     // Set up logger spies
//     logInfoSpy = jest.spyOn(logger, 'info').mockImplementation(() => {})
//     logErrorSpy = jest.spyOn(logger, 'error').mockImplementation(() => {})
//   })
// 
//   describe('getClaimActivities', () => {
//     const claimId = 'claim-123'
//     const requestId = 'req-456'
//     const userId = 'user-789'
//     const expectedUrl = `${appConfig.apiGatewayUrl}/workflow/api/v1/activities/claims/${claimId}`
// 
//     const mockClaimActivities: ClaimAgentLogResponse[] = [
//       {
//         id: 'trace-001',
//         workflow_id: 'wf1',
//         claim_id: 'claim-123',
//         title: 'Insurance Verification',
//         status: 'success',
//         started_at: '2025-07-01T12:00:00',
//         ended_at: '2025-07-01T12:00:05',
//         inputs: '{"patient_id": "12345"}',
//         outputs: '{"verified": true}',
//         process_data: '{"step": "verification"}',
//         error: '',
//         elapsed_time: 5
//       },
//       {
//         id: 'trace-002',
//         workflow_id: 'wf2',
//         claim_id: 'claim-123',
//         title: 'Prior Auth Check',
//         status: 'failed',
//         started_at: '2025-07-01T12:01:00',
//         ended_at: '2025-07-01T12:01:10',
//         inputs: '{"auth_id": "67890"}',
//         outputs: '{"authorized": false}',
//         process_data: '{"step": "prior_auth"}',
//         error: 'Authorization denied',
//         elapsed_time: 10
//       }
//     ]
// 
//     it('returns claim activities when axios request succeeds', async () => {
//       axios.get.mockResolvedValue({
//         data: mockClaimActivities,
//         status: 200
//       })
// 
//       const result = await workflowService.getClaimActivities(
//         claimId,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(mockClaimActivities)
//       expect(axios.get).toHaveBeenCalledWith(expectedUrl)
//       expect(axios.get).toHaveBeenCalledTimes(1)
//     })
// 
//     it('logs correct info messages on successful request', async () => {
//       axios.get.mockResolvedValue({
//         data: mockClaimActivities,
//         status: 200
//       })
// 
//       await workflowService.getClaimActivities(claimId, requestId, userId)
// 
//       expect(logInfoSpy).toHaveBeenCalledTimes(2)
// 
//       // First log - starting request
//       expect(logInfoSpy).toHaveBeenNthCalledWith(1, {
//         message: 'Fetching claim activities from workflow service',
//         requestId,
//         userId,
//         metadata: {
//           claimId,
//           url: expectedUrl
//         }
//       })
// 
//       // Second log - successful completion
//       expect(logInfoSpy).toHaveBeenNthCalledWith(2, {
//         message: 'Successfully retrieved claim activities',
//         requestId,
//         userId,
//         metadata: {
//           claimId,
//           activitiesCount: 2
//         }
//       })
//     })
// 
//     it('handles array response data and counts activities correctly', async () => {
//       const singleActivity = [mockClaimActivities[0]]
//       axios.get.mockResolvedValue({
//         data: singleActivity,
//         status: 200
//       })
// 
//       const result = await workflowService.getClaimActivities(
//         claimId,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(singleActivity)
//       expect(logInfoSpy).toHaveBeenNthCalledWith(2, {
//         message: 'Successfully retrieved claim activities',
//         requestId,
//         userId,
//         metadata: {
//           claimId,
//           activitiesCount: 1
//         }
//       })
//     })
// 
//     it('handles non-array response data and sets activitiesCount to 0', async () => {
//       const nonArrayResponse = { message: 'No activities found' }
//       axios.get.mockResolvedValue({
//         data: nonArrayResponse,
//         status: 200
//       })
// 
//       const result = await workflowService.getClaimActivities(
//         claimId,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(nonArrayResponse)
//       expect(logInfoSpy).toHaveBeenNthCalledWith(2, {
//         message: 'Successfully retrieved claim activities',
//         requestId,
//         userId,
//         metadata: {
//           claimId,
//           activitiesCount: 0
//         }
//       })
//     })
// 
//     it('handles empty array response', async () => {
//       axios.get.mockResolvedValue({
//         data: [],
//         status: 200
//       })
// 
//       const result = await workflowService.getClaimActivities(
//         claimId,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual([])
//       expect(logInfoSpy).toHaveBeenNthCalledWith(
//         2,
//         expect.objectContaining({
//           metadata: expect.objectContaining({
//             activitiesCount: 0
//           })
//         })
//       )
//     })
// 
//     it('works with optional parameters undefined', async () => {
//       axios.get.mockResolvedValue({
//         data: mockClaimActivities,
//         status: 200
//       })
// 
//       const result = await workflowService.getClaimActivities(claimId)
// 
//       expect(result).toEqual(mockClaimActivities)
//       expect(logInfoSpy).toHaveBeenNthCalledWith(1, {
//         message: 'Fetching claim activities from workflow service',
//         requestId: 'unknown',
//         userId: 'unknown',
//         metadata: {
//           claimId,
//           url: expectedUrl
//         }
//       })
//     })
// 
//     it('works with only requestId provided', async () => {
//       axios.get.mockResolvedValue({
//         data: mockClaimActivities,
//         status: 200
//       })
// 
//       const result = await workflowService.getClaimActivities(
//         claimId,
//         requestId
//       )
// 
//       expect(result).toEqual(mockClaimActivities)
//       expect(logInfoSpy).toHaveBeenNthCalledWith(1, {
//         message: 'Fetching claim activities from workflow service',
//         requestId,
//         userId: 'unknown',
//         metadata: {
//           claimId,
//           url: expectedUrl
//         }
//       })
//     })
// 
//     it.skip('logs error and throws enhanced error when axios throws Error instance', async () => {
//       const axiosError = new Error('Network timeout')
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         workflowService.getClaimActivities(claimId, requestId, userId)
//       ).rejects.toThrow('Network timeout')
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting claim activities',
//         requestId,
//         userId,
//         metadata: {
//           claimId,
//           error: 'Network timeout',
//           url: expectedUrl
//         }
//       })
//     })
// 
//     it.skip('logs error and throws enhanced error when axios throws non-Error', async () => {
//       const nonError = 'String error'
//       axios.get.mockRejectedValue(nonError)
// 
//       await expect(
//         workflowService.getClaimActivities(claimId, requestId, userId)
//       ).rejects.toBe(nonError)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting claim activities',
//         requestId,
//         userId,
//         metadata: {
//           claimId,
//           error: 'Unknown error',
//           url: expectedUrl
//         }
//       })
//     })
// 
//     it.skip('enhances error with API response detail when available', async () => {
//       const axiosError = {
//         message: 'Request failed',
//         response: {
//           data: {
//             detail: { code: 'INVALID_CLAIM', message: 'Claim not found' }
//           }
//         }
//       }
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         workflowService.getClaimActivities(claimId, requestId, userId)
//       ).rejects.toHaveProperty(
//         'message',
//         JSON.stringify(axiosError.response.data.detail)
//       )
// 
//       expect(logErrorSpy).toHaveBeenCalled()
//     })
// 
//     it.skip('handles error without response data detail', async () => {
//       const axiosError = {
//         message: 'Request failed',
//         response: {
//           data: { message: 'Some other error format' }
//         }
//       }
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         workflowService.getClaimActivities(claimId, requestId, userId)
//       ).rejects.toHaveProperty('message', 'Request failed')
//     })
// 
//     it.skip('uses default values for undefined requestId and userId in error logging', async () => {
//       const axiosError = new Error('Test error')
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(workflowService.getClaimActivities(claimId)).rejects.toThrow(
//         'Test error'
//       )
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting claim activities',
//         requestId: 'unknown',
//         userId: 'unknown',
//         metadata: {
//           claimId,
//           error: 'Test error',
//           url: expectedUrl
//         }
//       })
//     })
//   })
// 
//   describe('getTraceDetails', () => {
//     const traceId = 'trace-001'
//     const requestId = 'req-456'
//     const userId = 'user-789'
//     const expectedUrl = `${appConfig.apiGatewayUrl}/workflow/api/v1/activities/details/${traceId}`
// 
//     const mockTraceDetails = {
//       id: 'trace-001',
//       activity_name: 'Insurance Verification',
//       status: 'completed',
//       execution_details: {
//         started_at: '2025-07-01T12:00:00Z',
//         ended_at: '2025-07-01T12:00:05Z',
//         duration_ms: 5000
//       },
//       parameters: {
//         patient_id: '12345',
//         insurance_provider: 'Aetna'
//       },
//       results: {
//         verified: true,
//         policy_active: true
//       }
//     }
// 
//     it('returns trace details when axios request succeeds', async () => {
//       axios.get.mockResolvedValue({
//         data: mockTraceDetails,
//         status: 200
//       })
// 
//       const result = await workflowService.getTraceDetails(
//         traceId,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(mockTraceDetails)
//       expect(axios.get).toHaveBeenCalledWith(expectedUrl)
//       expect(axios.get).toHaveBeenCalledTimes(1)
//     })
// 
//     it.skip('logs correct info messages on successful request', async () => {
//       axios.get.mockResolvedValue({
//         data: mockTraceDetails,
//         status: 200
//       })
// 
//       await workflowService.getTraceDetails(traceId, requestId, userId)
// 
//       expect(logInfoSpy).toHaveBeenCalledTimes(2)
// 
//       // First log - starting request
//       expect(logInfoSpy).toHaveBeenNthCalledWith(1, {
//         message: 'Gateway call starting to get trace details',
//         requestId,
//         userId,
//         metadata: {
//           traceId,
//           url: expectedUrl
//         }
//       })
// 
//       // Second log - successful completion
//       expect(logInfoSpy).toHaveBeenNthCalledWith(2, {
//         message: 'Gateway call successful for trace details',
//         requestId,
//         userId,
//         metadata: {
//           traceId,
//           url: expectedUrl,
//           status: 200
//         }
//       })
//     })
// 
//     it('returns empty object when response data is empty object', async () => {
//       axios.get.mockResolvedValue({
//         data: {},
//         status: 200
//       })
// 
//       const result = await workflowService.getTraceDetails(
//         traceId,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual({})
//     })
// 
//     it('returns null when response data is null', async () => {
//       axios.get.mockResolvedValue({
//         data: null,
//         status: 200
//       })
// 
//       const result = await workflowService.getTraceDetails(
//         traceId,
//         requestId,
//         userId
//       )
// 
//       expect(result).toBeNull()
//     })
// 
//     it('handles complex nested trace details structure', async () => {
//       const complexTraceDetails = {
//         id: traceId,
//         activity_name: 'Complex Processing',
//         nested: {
//           deep: {
//             structure: {
//               with: ['arrays', 'and', 'objects']
//             }
//           }
//         },
//         array_field: [1, 2, 3, { nested: 'object' }],
//         boolean_field: true,
//         null_field: null
//       }
// 
//       axios.get.mockResolvedValue({
//         data: complexTraceDetails,
//         status: 200
//       })
// 
//       const result = await workflowService.getTraceDetails(
//         traceId,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(complexTraceDetails)
//     })
// 
//     it('works with optional parameters undefined', async () => {
//       axios.get.mockResolvedValue({
//         data: mockTraceDetails,
//         status: 200
//       })
// 
//       const result = await workflowService.getTraceDetails(traceId)
// 
//       expect(result).toEqual(mockTraceDetails)
//       expect(logInfoSpy).toHaveBeenNthCalledWith(1, {
//         message: 'Gateway call starting to get trace details',
//         requestId: 'unknown',
//         userId: 'unknown',
//         metadata: {
//           traceId,
//           url: expectedUrl
//         }
//       })
//     })
// 
//     it('works with only requestId provided', async () => {
//       axios.get.mockResolvedValue({
//         data: mockTraceDetails,
//         status: 200
//       })
// 
//       const result = await workflowService.getTraceDetails(traceId, requestId)
// 
//       expect(result).toEqual(mockTraceDetails)
//       expect(logInfoSpy).toHaveBeenNthCalledWith(1, {
//         message: 'Gateway call starting to get trace details',
//         requestId,
//         userId: 'unknown',
//         metadata: {
//           traceId,
//           url: expectedUrl
//         }
//       })
//     })
// 
//     it('logs error and throws enhanced error when axios throws Error instance', async () => {
//       const axiosError = new Error('Workflow service unavailable')
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         workflowService.getTraceDetails(traceId, requestId, userId)
//       ).rejects.toThrow('Workflow service unavailable')
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting trace details',
//         requestId,
//         userId,
//         metadata: {
//           traceId,
//           error: 'Workflow service unavailable',
//           url: expectedUrl
//         }
//       })
//     })
// 
//     it('logs error and throws enhanced error when axios throws non-Error', async () => {
//       const nonError = 'Network timeout'
//       axios.get.mockRejectedValue(nonError)
// 
//       await expect(
//         workflowService.getTraceDetails(traceId, requestId, userId)
//       ).rejects.toBe(nonError)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting trace details',
//         requestId,
//         userId,
//         metadata: {
//           traceId,
//           error: 'Unknown error',
//           url: expectedUrl
//         }
//       })
//     })
// 
//     it('enhances error with API response detail when available', async () => {
//       const axiosError = {
//         message: 'Request failed',
//         response: {
//           data: {
//             detail: { code: 'TRACE_NOT_FOUND', message: 'Trace does not exist' }
//           }
//         }
//       }
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         workflowService.getTraceDetails(traceId, requestId, userId)
//       ).rejects.toHaveProperty(
//         'message',
//         JSON.stringify(axiosError.response.data.detail)
//       )
// 
//       expect(logErrorSpy).toHaveBeenCalled()
//     })
// 
//     it('handles error without response data detail', async () => {
//       const axiosError = {
//         message: 'Request failed',
//         response: {
//           data: { error: 'Some other error format' }
//         }
//       }
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         workflowService.getTraceDetails(traceId, requestId, userId)
//       ).rejects.toHaveProperty('message', 'Request failed')
//     })
// 
//     it('uses default values for undefined requestId and userId in error logging', async () => {
//       const axiosError = new Error('Test error')
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(workflowService.getTraceDetails(traceId)).rejects.toThrow(
//         'Test error'
//       )
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting trace details',
//         requestId: 'unknown',
//         userId: 'unknown',
//         metadata: {
//           traceId,
//           error: 'Test error',
//           url: expectedUrl
//         }
//       })
//     })
// 
//     it('includes status in success log metadata', async () => {
//       axios.get.mockResolvedValue({
//         data: mockTraceDetails,
//         status: 201
//       })
// 
//       await workflowService.getTraceDetails(traceId, requestId, userId)
// 
//       expect(logInfoSpy).toHaveBeenNthCalledWith(2, {
//         message: 'Gateway call successful for trace details',
//         requestId,
//         userId,
//         metadata: {
//           traceId,
//           url: expectedUrl,
//           status: 201
//         }
//       })
//     })
//   })
// 
//   describe('enhanceError (private method)', () => {
//     it('enhances error message with response detail when available', async () => {
//       const axiosError = {
//         message: 'Original error',
//         response: {
//           data: {
//             detail: { code: 'TEST_ERROR', message: 'Enhanced error detail' }
//           }
//         }
//       }
//       axios.get.mockRejectedValue(axiosError)
// 
//       try {
//         await workflowService.getClaimActivities('test-claim')
//       } catch (error: any) {
//         expect(error.message).toBe(
//           JSON.stringify(axiosError.response.data.detail)
//         )
//       }
//     })
// 
//     it('does not modify error when response.data.detail is undefined', async () => {
//       const axiosError = {
//         message: 'Original error',
//         response: {
//           data: { message: 'No detail field' }
//         }
//       }
//       axios.get.mockRejectedValue(axiosError)
// 
//       try {
//         await workflowService.getClaimActivities('test-claim')
//       } catch (error: any) {
//         expect(error.message).toBe('Original error')
//       }
//     })
// 
//     it('does not modify error when response is undefined', async () => {
//       const axiosError = {
//         message: 'Original error'
//       }
//       axios.get.mockRejectedValue(axiosError)
// 
//       try {
//         await workflowService.getClaimActivities('test-claim')
//       } catch (error: any) {
//         expect(error.message).toBe('Original error')
//       }
//     })
// 
//     it('does not modify error when response.data is undefined', async () => {
//       const axiosError = {
//         message: 'Original error',
//         response: {}
//       }
//       axios.get.mockRejectedValue(axiosError)
// 
//       try {
//         await workflowService.getClaimActivities('test-claim')
//       } catch (error: any) {
//         expect(error.message).toBe('Original error')
//       }
//     })
// 
//     it('handles complex detail objects in error enhancement', async () => {
//       const complexDetail = {
//         code: 'COMPLEX_ERROR',
//         message: 'Complex error occurred',
//         metadata: {
//           timestamp: '2025-07-28T12:00:00Z',
//           context: { claimId: 'claim-123', step: 'validation' }
//         }
//       }
//       const axiosError = {
//         message: 'Original error',
//         response: {
//           data: {
//             detail: complexDetail
//           }
//         }
//       }
//       axios.get.mockRejectedValue(axiosError)
// 
//       try {
//         await workflowService.getTraceDetails('test-trace')
//       } catch (error: any) {
//         expect(error.message).toBe(JSON.stringify(complexDetail))
//       }
//     })
//   })
// 
//   describe('URL construction', () => {
//     it('constructs correct URL for getClaimActivities', async () => {
//       axios.get.mockResolvedValue({ data: [], status: 200 })
// 
//       await workflowService.getClaimActivities('test-claim-123')
// 
//       expect(axios.get).toHaveBeenCalledWith(
//         `${appConfig.apiGatewayUrl}/workflow/api/v1/activities/claims/test-claim-123`
//       )
//     })
// 
//     it('constructs correct URL for getTraceDetails', async () => {
//       axios.get.mockResolvedValue({ data: {}, status: 200 })
// 
//       await workflowService.getTraceDetails('test-trace-456')
// 
//       expect(axios.get).toHaveBeenCalledWith(
//         `${appConfig.apiGatewayUrl}/workflow/api/v1/activities/details/test-trace-456`
//       )
//     })
//   })
// })
