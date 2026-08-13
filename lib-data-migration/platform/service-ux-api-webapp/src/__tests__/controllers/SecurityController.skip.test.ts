// import axios from 'axios'
// import {
//   getSecurityConfig,
//   updateSecurityConfig
// } from '../../controllers/SecurityController'
// import { logger } from '../../lib/logger'
// import { SecurityManager } from '../../managers/SecurityManager'
// import { accessControl } from '../../services/AccessControlService'
// import { DataService } from '../../services/DataService'
// import type { SecuritySettingsResponse } from '../../types/security'
// 
// jest.mock('../../lib/routes-helper-functions', () => ({
//   validateSecurityConfig: jest.fn(config => config)
// }))
// 
// // Helper to generate a realistic SecuritySettingsResponse
// const createFakeSettings = (): SecuritySettingsResponse => {
//   const timestamp = new Date().toISOString()
//   return {
//     domainSettings: {
//       active: true,
//       domains: [
//         {
//           domain: 'example.com',
//           description: 'Test domain',
//           createdAt: timestamp
//         }
//       ]
//     },
//     ipSettings: {
//       active: false,
//       ips: [{ ip: '127.0.0.1', description: 'Localhost', createdAt: timestamp }]
//     }
//   }
// }
// 
// describe('SecurityController', () => {
//   const reqId = 'testRequestId'
//   const userId = 'testUserId'
// 
//   beforeEach(() => {
//     jest.restoreAllMocks()
//   })
// 
//   describe('getSecurityConfig', () => {
//     it('returns config when SecurityManager.getSecurityConfig succeeds', async () => {
//       const fakeConfig = createFakeSettings()
//       jest
//         .spyOn(SecurityManager.prototype, 'getSecurityConfig')
//         .mockResolvedValueOnce(fakeConfig)
// 
//       await expect(getSecurityConfig(reqId, userId)).resolves.toEqual(
//         fakeConfig
//       )
//       expect(SecurityManager.prototype.getSecurityConfig).toHaveBeenCalledWith(
//         reqId,
//         userId
//       )
//     })
// 
//     it('logs and throws when SecurityManager.getSecurityConfig throws Error', async () => {
//       const error = new Error('failure')
//       jest
//         .spyOn(SecurityManager.prototype, 'getSecurityConfig')
//         .mockRejectedValueOnce(error)
//       jest.spyOn(logger, 'error').mockImplementation(() => {})
// 
//       await expect(getSecurityConfig(reqId, userId)).rejects.toThrow('failure')
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting security config',
//         requestId: reqId,
//         userId: userId,
//         error: 'failure'
//       })
//     })
// 
//     it('logs and throws when SecurityManager.getSecurityConfig throws non-Error', async () => {
//       const reason = 'string failure'
//       jest
//         .spyOn(SecurityManager.prototype, 'getSecurityConfig')
//         .mockRejectedValueOnce(reason)
//       jest.spyOn(logger, 'error').mockImplementation(() => {})
// 
//       await expect(getSecurityConfig(reqId, userId)).rejects.toThrow(
//         'string failure'
//       )
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting security config',
//         requestId: reqId,
//         userId: userId,
//         error: 'string failure'
//       })
//     })
// 
//     it('handles undefined userId', async () => {
//       const fakeConfig = createFakeSettings()
//       jest
//         .spyOn(SecurityManager.prototype, 'getSecurityConfig')
//         .mockResolvedValueOnce(fakeConfig)
// 
//       await expect(getSecurityConfig(reqId, undefined)).resolves.toEqual(
//         fakeConfig
//       )
//       expect(SecurityManager.prototype.getSecurityConfig).toHaveBeenCalledWith(
//         reqId,
//         undefined
//       )
//     })
//   })
// 
//   describe('updateSecurityConfig', () => {
//     it('returns message when SecurityManager.updateSecurityConfig succeeds', async () => {
//       const fakeConfig = createFakeSettings()
//       jest
//         .spyOn(SecurityManager.prototype, 'updateSecurityConfig')
//         .mockResolvedValueOnce('update successful')
// 
//       await expect(
//         updateSecurityConfig(fakeConfig, reqId, userId)
//       ).resolves.toEqual({
//         success: true,
//         message: 'Security settings updated successfully'
//       })
//       expect(
//         SecurityManager.prototype.updateSecurityConfig
//       ).toHaveBeenCalledWith(fakeConfig, reqId, userId)
//     })
// 
//     it('logs and throws when SecurityManager.updateSecurityConfig throws Error', async () => {
//       const fakeConfig = createFakeSettings()
//       const error = new Error('update failed')
//       jest
//         .spyOn(SecurityManager.prototype, 'updateSecurityConfig')
//         .mockRejectedValueOnce(error)
//       jest.spyOn(logger, 'error').mockImplementation(() => {})
// 
//       await expect(
//         updateSecurityConfig(fakeConfig, reqId, userId)
//       ).rejects.toThrow('update failed')
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error updating security config',
//         requestId: reqId,
//         userId: userId,
//         error: 'update failed'
//       })
//     })
// 
//     it('logs and throws when SecurityManager.updateSecurityConfig throws non-Error', async () => {
//       const fakeConfig = createFakeSettings()
//       const reason = 404
//       jest
//         .spyOn(SecurityManager.prototype, 'updateSecurityConfig')
//         .mockRejectedValueOnce(reason)
//       jest.spyOn(logger, 'error').mockImplementation(() => {})
// 
//       await expect(
//         updateSecurityConfig(fakeConfig, reqId, userId)
//       ).rejects.toThrow('404')
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error updating security config',
//         requestId: reqId,
//         userId: userId,
//         error: '404'
//       })
//     })
// 
//     it('handles undefined userId', async () => {
//       const fakeConfig = createFakeSettings()
//       jest
//         .spyOn(SecurityManager.prototype, 'updateSecurityConfig')
//         .mockResolvedValueOnce('update successful')
// 
//       await expect(
//         updateSecurityConfig(fakeConfig, reqId, undefined)
//       ).resolves.toEqual({
//         success: true,
//         message: 'Security settings updated successfully'
//       })
//       expect(
//         SecurityManager.prototype.updateSecurityConfig
//       ).toHaveBeenCalledWith(fakeConfig, reqId, undefined)
//     })
//   })
// })
// 
// // Tests for SecurityManager implementation
// describe('SecurityManager', () => {
//   const reqId = 'req123'
//   const userId = 'user456'
//   let manager: SecurityManager
// 
//   beforeEach(() => {
//     jest.restoreAllMocks()
//     jest.spyOn(logger, 'error').mockImplementation(() => {})
//     jest.spyOn(DataService.prototype, 'getDocument')
//     jest.spyOn(DataService.prototype, 'create_update_Document')
//     jest
//       .spyOn(accessControl, 'refreshConfig')
//       .mockImplementation(async () => {})
//     manager = new SecurityManager()
//   })
// 
//   describe('getSecurityConfig', () => {
//     it('should return settings when dataService.getDocument succeeds', async () => {
//       const fakeSettings = createFakeSettings()
//       ;(DataService.prototype.getDocument as jest.Mock).mockResolvedValueOnce(
//         fakeSettings
//       )
// 
//       await expect(manager.getSecurityConfig(reqId, userId)).resolves.toEqual(
//         fakeSettings
//       )
//       expect(DataService.prototype.getDocument).toHaveBeenCalledWith(
//         'security_settings',
//         'configuration',
//         reqId,
//         userId
//       )
//     })
// 
//     it('should log and throw when dataService.getDocument fails', async () => {
//       const error = new Error('db failure')
//       ;(DataService.prototype.getDocument as jest.Mock).mockRejectedValueOnce(
//         error
//       )
// 
//       await expect(manager.getSecurityConfig(reqId, userId)).rejects.toThrow(
//         'db failure'
//       )
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting security config',
//         requestId: reqId,
//         userId: userId,
//         error: 'db failure'
//       })
//     })
//   })
// 
//   describe('updateSecurityConfig', () => {
//     it('should return result and call refreshConfig when create_update_Document succeeds', async () => {
//       const fakeResult = { success: true }
//       const fakeSettings = createFakeSettings()
//       ;(
//         DataService.prototype.create_update_Document as jest.Mock
//       ).mockResolvedValueOnce(fakeResult)
// 
//       await expect(
//         manager.updateSecurityConfig(fakeSettings, reqId, userId)
//       ).resolves.toEqual(fakeResult)
//       expect(DataService.prototype.create_update_Document).toHaveBeenCalledWith(
//         'security_settings',
//         'configuration',
//         fakeSettings,
//         reqId,
//         userId
//       )
//       expect(accessControl.refreshConfig).toHaveBeenCalled()
//     })
// 
//     it('should log and throw when create_update_Document fails', async () => {
//       const error = new Error('update error')
//       const fakeSettings = createFakeSettings()
//       ;(
//         DataService.prototype.create_update_Document as jest.Mock
//       ).mockRejectedValueOnce(error)
// 
//       await expect(
//         manager.updateSecurityConfig(fakeSettings, reqId, userId)
//       ).rejects.toThrow('update error')
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error updating security config',
//         requestId: reqId,
//         userId: userId,
//         error: 'update error'
//       })
//     })
//   })
// })
