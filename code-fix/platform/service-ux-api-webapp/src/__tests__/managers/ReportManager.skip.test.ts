// import { logger } from '../../lib/logger'
// import { ReportManager } from '../../managers/ReportManager'
// import { DataService } from '../../services/DataService'
// import type {
//   CreateReportConfigRequest,
//   ReportConfig,
//   UpdateReportConfigRequest
// } from '../../types/reports'
// 
// jest.mock('../../services/DataService')
// 
// const MockedDataService = DataService as jest.MockedClass<typeof DataService>
// 
// describe('ReportManager', () => {
//   let manager: ReportManager
//   let dataServiceMock: jest.Mocked<DataService>
// 
//   const sampleCreateInput: CreateReportConfigRequest = {
//     report_name: 'Weekly Financial Summary',
//     url: 'https://files.local/weekly.pdf',
//     recipients: ['finance@example.com', 'ops@example.com'],
//     frequency: 'weekly',
//     day_of_week: 'Monday',
//     time: '08:00',
//     time_zone: 'America/New_York',
//     retention_days: 30
//   }
// 
//   beforeEach(() => {
//     dataServiceMock = {
//       create_update_Document: jest.fn(),
//       getDocument: jest.fn(),
//       getDocuments: jest.fn(),
//       createDocument: jest.fn(),
//       deleteDocument: jest.fn(),
//       searchDocuments: jest.fn(),
//       bulkPutDocuments: jest.fn(),
//       bulkDeleteDocuments: jest.fn()
//     } as unknown as jest.Mocked<DataService>
// 
//     manager = new ReportManager(dataServiceMock)
//     jest.spyOn(logger, 'error').mockImplementation(() => {})
//     jest.spyOn(logger, 'debug').mockImplementation(() => {})
//   })
// 
//   const generatedId = 'report-12345'
// 
//   it('creates a report config with all expected fields', async () => {
//     dataServiceMock.create_update_Document.mockResolvedValue({})
// 
//     const result = await manager.createReportConfig(sampleCreateInput)
// 
//     expect(result.report_id).toEqual(expect.stringContaining('report-'))
//     expect(result.created_at).toEqual(expect.any(String))
//     expect(result.updated_at).toEqual(expect.any(String))
//     expect(result.report_url).toContain('token=')
//     expect(dataServiceMock.create_update_Document).toHaveBeenCalled()
//   })
// 
//   it('retrieves a report config by ID', async () => {
//     const mockReport: ReportConfig = {
//       ...sampleCreateInput,
//       report_id: generatedId,
//       created_at: new Date().toISOString(),
//       updated_at: new Date().toISOString(),
//       report_url: 'https://reports.local/view/id?token=securetoken123',
//       secret_token: 'securetoken'
//     }
// 
//     dataServiceMock.getDocument.mockResolvedValue({ properties: mockReport })
// 
//     const result = await manager.getReportConfig(generatedId)
// 
//     expect(result).toEqual(mockReport)
//     expect(dataServiceMock.getDocument).toHaveBeenCalledWith(
//       'report_configs',
//       generatedId,
//       undefined,
//       undefined
//     )
//   })
// 
//   it('returns null when retrieving a non-existent report config', async () => {
//     dataServiceMock.getDocument.mockRejectedValue({ response: { status: 404 } })
// 
//     const result = await manager.getReportConfig('invalid-id')
//     expect(result).toBeNull()
//   })
// 
//   it('returns all report configs', async () => {
//     const report1: ReportConfig = {
//       ...sampleCreateInput,
//       report_id: '1',
//       created_at: new Date().toISOString(),
//       updated_at: new Date().toISOString(),
//       report_url: 'https://reports.local/view/1?token=securetoken123',
//       secret_token: 'securetoken'
//     }
// 
//     const report2: ReportConfig = {
//       ...sampleCreateInput,
//       report_name: 'Quarterly',
//       report_id: '2',
//       created_at: new Date().toISOString(),
//       updated_at: new Date().toISOString(),
//       report_url: 'https://reports.local/view/2?token=securetoken123',
//       secret_token: 'securetoken'
//     }
// 
//     dataServiceMock.getDocuments.mockResolvedValue({
//       docs: [report1, report2]
//     })
// 
//     const results = await manager.getAllReportConfigs()
// 
//     expect(results).toEqual([report1, report2])
//   })
// 
//   it('handles null document response in getReportConfig', async () => {
//     dataServiceMock.getDocument.mockResolvedValue(null)
// 
//     const result = await manager.getReportConfig('some-id')
//     expect(result).toBeNull()
//   })
// 
//   it('logs debug information when fetching report config', async () => {
//     const mockReport: ReportConfig = {
//       ...sampleCreateInput,
//       report_id: generatedId,
//       created_at: new Date().toISOString(),
//       updated_at: new Date().toISOString(),
//       report_url: 'https://reports.local/view/id?token=securetoken123',
//       secret_token: 'securetoken'
//     }
// 
//     dataServiceMock.getDocument.mockResolvedValue(mockReport)
//     const loggerSpy = jest.spyOn(logger, 'debug')
// 
//     await manager.getReportConfig(generatedId)
// 
//     expect(loggerSpy).toHaveBeenCalledWith({
//       message: 'Attempting to fetch report config',
//       requestId: undefined,
//       userId: undefined,
//       metadata: {
//         reportId: generatedId,
//         index: 'report_configs'
//       }
//     })
//   })
// 
//   it('logs errors when report config operations fail', async () => {
//     const error = new Error('Database connection failed')
//     dataServiceMock.getDocument.mockRejectedValue(error)
//     const loggerSpy = jest.spyOn(logger, 'error')
// 
//     await expect(manager.getReportConfig(generatedId)).rejects.toThrow(error)
// 
//     expect(loggerSpy).toHaveBeenCalledWith({
//       message: 'Error while getting report config',
//       requestId: undefined,
//       userId: undefined,
//       metadata: {
//         reportId: generatedId,
//         error: error.message
//       }
//     })
//   })
// 
//   it('returns empty array when getAllReportConfigs response has no docs', async () => {
//     dataServiceMock.getDocuments.mockResolvedValue({})
//     const results = await manager.getAllReportConfigs()
//     expect(results).toEqual([])
//   })
// 
//   it('updates an existing report config', async () => {
//     const created: ReportConfig = {
//       ...sampleCreateInput,
//       report_id: generatedId,
//       created_at: new Date().toISOString(),
//       updated_at: new Date().toISOString(),
//       report_url: 'https://reports.local/view/id?token=securetoken123',
//       secret_token: 'securetoken'
//     }
// 
//     dataServiceMock.getDocument.mockResolvedValue({ properties: created })
//     dataServiceMock.create_update_Document.mockResolvedValue({})
// 
//     const updates: UpdateReportConfigRequest = {
//       report_name: 'Updated Report',
//       time: '09:00'
//     }
// 
//     const result = await manager.updateReportConfig(generatedId, updates)
// 
//     expect(result?.report_name).toBe('Updated Report')
//     expect(dataServiceMock.create_update_Document).toHaveBeenCalled()
//   })
// 
//   it('returns null when updating non-existent report config', async () => {
//     dataServiceMock.getDocument.mockRejectedValue({ response: { status: 404 } })
// 
//     const result = await manager.updateReportConfig('not-found', {
//       report_name: 'X'
//     })
// 
//     expect(result).toBeNull()
//   })
// 
//   it('deletes an existing report config', async () => {
//     dataServiceMock.deleteDocument.mockResolvedValue({})
// 
//     const result = await manager.deleteReportConfig(generatedId)
// 
//     expect(result).toBe(true)
//   })
// 
//   it('returns false when deleting non-existent config', async () => {
//     dataServiceMock.deleteDocument.mockRejectedValue({
//       response: { status: 404 }
//     })
// 
//     const result = await manager.deleteReportConfig('not-there')
// 
//     expect(result).toBe(false)
//   })
// 
//   it('updates updated_at even with no actual field changes', async () => {
//     const oldTimestamp = '2025-01-01T00:00:00.000Z'
//     const newTimestamp = '2025-01-02T00:00:00.000Z'
// 
//     const created: ReportConfig = {
//       ...sampleCreateInput,
//       report_id: generatedId,
//       created_at: oldTimestamp,
//       updated_at: oldTimestamp,
//       report_url: 'https://reports.local/view/id?token=securetoken123',
//       secret_token: 'securetoken'
//     }
// 
//     dataServiceMock.getDocument.mockResolvedValue({ properties: created })
//     dataServiceMock.create_update_Document.mockImplementation(
//       (_index, _id, body) => {
//         // Simulate the service storing the updated doc
//         return Promise.resolve(body)
//       }
//     )
// 
//     // Temporarily mock Date to control `updated_at`
//     const realDateNow = Date.prototype.toISOString
//     Date.prototype.toISOString = jest.fn(() => newTimestamp)
// 
//     const result = await manager.updateReportConfig(generatedId, {})
// 
//     expect(result?.updated_at).toBe(newTimestamp)
//     expect(result?.updated_at).not.toBe(oldTimestamp)
// 
//     // Restore original Date
//     Date.prototype.toISOString = realDateNow
//   })
// 
//   it('returns empty array when no configs exist', async () => {
//     dataServiceMock.getDocuments.mockResolvedValue({ hits: { hits: [] } })
// 
//     const result = await manager.getAllReportConfigs()
// 
//     expect(result).toEqual([])
//   })
// 
//   it('throws when getReportConfig encounters an unexpected error', async () => {
//     const unexpectedError = new Error('Elasticsearch down')
//     dataServiceMock.getDocument.mockRejectedValue(unexpectedError)
// 
//     await expect(manager.getReportConfig('any-id')).rejects.toThrow(
//       'Elasticsearch down'
//     )
//   })
// 
//   it('throws when deleteReportConfig encounters an unexpected error', async () => {
//     const unexpectedError = new Error('Network failure')
//     dataServiceMock.deleteDocument.mockRejectedValue(unexpectedError)
// 
//     await expect(manager.deleteReportConfig('any-id')).rejects.toThrow(
//       'Network failure'
//     )
//   })
// 
//   it('logs errors when creating report config fails', async () => {
//     const error = new Error('Creation failed')
//     dataServiceMock.create_update_Document.mockRejectedValue(error)
//     const loggerSpy = jest.spyOn(logger, 'error')
// 
//     await expect(manager.createReportConfig(sampleCreateInput)).rejects.toThrow(
//       error
//     )
// 
//     expect(loggerSpy).toHaveBeenCalledWith({
//       message: 'Error while creating report config',
//       requestId: undefined,
//       userId: undefined,
//       metadata: {
//         input: sampleCreateInput,
//         error: 'Creation failed'
//       }
//     })
//   })
// 
//   it('logs errors when getting all report configs fails', async () => {
//     const error = new Error('Failed to fetch configs')
//     dataServiceMock.getDocuments.mockRejectedValue(error)
//     const loggerSpy = jest.spyOn(logger, 'error')
// 
//     await expect(manager.getAllReportConfigs()).rejects.toThrow(error)
// 
//     expect(loggerSpy).toHaveBeenCalledWith({
//       message: 'Error while getting all report configs',
//       requestId: undefined,
//       userId: undefined,
//       metadata: {
//         error: 'Failed to fetch configs'
//       }
//     })
//   })
// 
//   it('logs errors when update report config fails', async () => {
//     const error = new Error('Update failed')
//     dataServiceMock.getDocument.mockResolvedValue({
//       properties: {
//         ...sampleCreateInput,
//         report_id: generatedId,
//         created_at: new Date().toISOString(),
//         updated_at: new Date().toISOString(),
//         report_url: 'https://reports.local/view/id?token=securetoken123'
//       }
//     })
//     dataServiceMock.create_update_Document.mockRejectedValue(error)
//     const loggerSpy = jest.spyOn(logger, 'error')
// 
//     await expect(
//       manager.updateReportConfig(generatedId, { report_name: 'New Name' })
//     ).rejects.toThrow(error)
// 
//     expect(loggerSpy).toHaveBeenCalledWith({
//       message: 'Error while updating report config',
//       requestId: undefined,
//       userId: undefined,
//       metadata: {
//         reportId: generatedId,
//         updates: { report_name: 'New Name' },
//         error: 'Update failed'
//       }
//     })
//   })
// 
//   it('logs debug message when document is not found', async () => {
//     dataServiceMock.getDocument.mockResolvedValue(null)
//     const loggerSpy = jest.spyOn(logger, 'debug')
// 
//     await manager.getReportConfig(generatedId)
// 
//     expect(loggerSpy).toHaveBeenCalledWith({
//       message: 'No document found',
//       requestId: undefined,
//       userId: undefined,
//       metadata: {
//         reportId: generatedId,
//         index: 'report_configs'
//       }
//     })
//   })
// 
//   afterEach(() => {
//     jest.clearAllMocks()
//   })
// })
