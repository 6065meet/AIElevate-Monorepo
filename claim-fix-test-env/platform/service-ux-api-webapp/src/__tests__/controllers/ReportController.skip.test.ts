// import { logger } from '../../lib/logger'
// import type {
//   CreateReportConfigRequest,
//   ReportConfig,
//   UpdateReportConfigRequest
// } from '../../types/reports'
// 
// const mockReportManager = {
//   createReportConfig: jest.fn(),
//   getReportConfig: jest.fn(),
//   getAllReportConfigs: jest.fn(),
//   updateReportConfig: jest.fn(),
//   deleteReportConfig: jest.fn()
// }
// 
// jest.mock('../../managers/ReportManager', () => ({
//   ReportManager: jest.fn(() => mockReportManager)
// }))
// 
// jest.mock('../../lib/logger', () => ({
//   logger: { error: jest.fn() }
// }))
// 
// import { ReportController } from '../../controllers/ReportController'
// 
// const controller = new ReportController()
// 
// const requestId = 'req-123'
// const userId = 'user-456'
// 
// const sampleConfig: ReportConfig = {
//   report_id: 'report-1',
//   report_name: 'Sample Report',
//   url: 'https://files.local/sample.pdf',
//   recipients: ['user@example.com'],
//   frequency: 'monthly',
//   time: '09:00',
//   time_zone: 'America/New_York',
//   secret_token: 'abc123',
//   retention_days: 30,
//   created_at: new Date().toISOString(),
//   updated_at: new Date().toISOString(),
//   report_url: 'https://reports.local/view/report-1?token=abc123'
// }
// 
// const createRequest: CreateReportConfigRequest = {
//   report_name: 'Sample Report',
//   url: 'https://files.local/sample.pdf',
//   recipients: ['user@example.com'],
//   frequency: 'monthly',
//   time: '09:00',
//   time_zone: 'America/New_York',
//   retention_days: 30
// }
// 
// describe('ReportController', () => {
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   describe('create', () => {
//     it('returns created config on success', async () => {
//       mockReportManager.createReportConfig.mockResolvedValue(sampleConfig)
// 
//       const result = await controller.create(createRequest, requestId, userId)
// 
//       expect(result).toEqual(sampleConfig)
//       expect(mockReportManager.createReportConfig).toHaveBeenCalledWith(
//         createRequest
//       )
//     })
// 
//     it('logs and rethrows on error', async () => {
//       const error = new Error('create failed')
//       mockReportManager.createReportConfig.mockRejectedValueOnce(error)
// 
//       await expect(
//         controller.create(createRequest, requestId, userId)
//       ).rejects.toThrow('create failed')
// 
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Create report failed',
//           requestId,
//           userId,
//           error: 'create failed'
//         })
//       )
//     })
//   })
// 
//   describe('fetchOne', () => {
//     it('returns a report config when found', async () => {
//       mockReportManager.getReportConfig.mockResolvedValue(sampleConfig)
// 
//       const result = await controller.fetchOne('report-1', requestId, userId)
// 
//       expect(result).toEqual(sampleConfig)
//       expect(mockReportManager.getReportConfig).toHaveBeenCalledWith('report-1')
//     })
// 
//     it('logs and rethrows on error', async () => {
//       const error = new Error('fetch error')
//       mockReportManager.getReportConfig.mockRejectedValueOnce(error)
// 
//       await expect(
//         controller.fetchOne('bad-id', requestId, userId)
//       ).rejects.toThrow('fetch error')
// 
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Fetch report failed',
//           requestId,
//           userId,
//           error: 'fetch error'
//         })
//       )
//     })
//   })
// 
//   describe('fetchAll', () => {
//     it('returns all report configs', async () => {
//       mockReportManager.getAllReportConfigs.mockResolvedValue([sampleConfig])
// 
//       const result = await controller.fetchAll(requestId, userId)
// 
//       expect(result).toEqual([sampleConfig])
//       expect(mockReportManager.getAllReportConfigs).toHaveBeenCalled()
//     })
// 
//     it('logs and rethrows on error', async () => {
//       const error = new Error('fetch all error')
//       mockReportManager.getAllReportConfigs.mockRejectedValueOnce(error)
// 
//       await expect(controller.fetchAll(requestId, userId)).rejects.toThrow(
//         'fetch all error'
//       )
// 
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Fetch all reports failed',
//           requestId,
//           userId,
//           error: 'fetch all error'
//         })
//       )
//     })
//   })
// 
//   describe('update', () => {
//     const updates: UpdateReportConfigRequest = { report_name: 'Updated Name' }
// 
//     it('returns updated report on success', async () => {
//       const updated = { ...sampleConfig, ...updates }
//       mockReportManager.updateReportConfig.mockResolvedValue(updated)
// 
//       const result = await controller.update(
//         'report-1',
//         updates,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(updated)
//       expect(mockReportManager.updateReportConfig).toHaveBeenCalledWith(
//         'report-1',
//         updates
//       )
//     })
// 
//     it('logs and rethrows on error', async () => {
//       const error = new Error('update failed')
//       mockReportManager.updateReportConfig.mockRejectedValueOnce(error)
// 
//       await expect(
//         controller.update('report-1', updates, requestId, userId)
//       ).rejects.toThrow('update failed')
// 
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Update report failed',
//           requestId,
//           userId,
//           error: 'update failed'
//         })
//       )
//     })
//   })
// 
//   describe('remove', () => {
//     it('returns true on successful delete', async () => {
//       mockReportManager.deleteReportConfig.mockResolvedValue(true)
// 
//       const result = await controller.remove('report-1', requestId, userId)
// 
//       expect(result).toBe(true)
//       expect(mockReportManager.deleteReportConfig).toHaveBeenCalledWith(
//         'report-1'
//       )
//     })
// 
//     it('returns false if report was not found', async () => {
//       mockReportManager.deleteReportConfig.mockResolvedValue(false)
// 
//       const result = await controller.remove('not-found', requestId, userId)
// 
//       expect(result).toBe(false)
//     })
// 
//     it('logs and rethrows on error', async () => {
//       const error = new Error('delete failed')
//       mockReportManager.deleteReportConfig.mockRejectedValueOnce(error)
// 
//       await expect(
//         controller.remove('report-1', requestId, userId)
//       ).rejects.toThrow('delete failed')
// 
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Delete report failed',
//           requestId,
//           userId,
//           error: 'delete failed'
//         })
//       )
//     })
//   })
// })
