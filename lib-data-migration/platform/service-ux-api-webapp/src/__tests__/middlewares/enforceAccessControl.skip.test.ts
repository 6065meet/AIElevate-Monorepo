// import type { Request, Response } from 'express'
// import { appConfig } from '../../config'
// import { logger } from '../../lib/logger'
// import { enforceAccessControl } from '../../middlewares/enforceAccessControl'
// import { accessControl } from '../../services/AccessControlService'
// 
// jest.mock('../../config', () => ({
//   appConfig: { nodeEnv: 'test' }
// }))
// jest.mock('../../lib/logger')
// jest.mock('../../services/AccessControlService', () => ({
//   accessControl: {
//     isIpAllowed: jest.fn(),
//     isEmailDomainAllowed: jest.fn()
//   }
// }))
// 
// const mockReq = (overrides = {}) =>
//   ({
//     ip: '1.2.3.4',
//     user: { user: { email: 'test@example.com', roles: [] } },
//     logout: jest.fn(cb => cb?.()),
//     session: { destroy: jest.fn(cb => cb?.()) },
//     ...overrides
//   }) as unknown as Request
// 
// const mockRes = () => {
//   const res: Partial<Response> = {}
//   res.status = jest.fn().mockReturnValue(res)
//   res.json = jest.fn().mockReturnValue(res)
//   return res as Response
// }
// 
// const mockNext = jest.fn()
// 
// describe('enforceAccessControl middleware', () => {
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   it('should call next() if req.user is missing', () => {
//     const req = mockReq({ user: undefined })
//     const res = mockRes()
//     enforceAccessControl(req, res, mockNext)
//     expect(mockNext).toHaveBeenCalled()
//   })
// 
//   it('should normalize ::1 to 127.0.0.1 in local env', () => {
//     appConfig.nodeEnv = 'local'
//     const req = mockReq({ ip: '::1' })
//     const res = mockRes()
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(true)
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(true)
// 
//     enforceAccessControl(req, res, mockNext)
//     expect(mockNext).toHaveBeenCalled()
//   })
// 
//   it('should block if IP is not allowed and user is not admin', () => {
//     appConfig.nodeEnv = 'test'
//     const req = mockReq()
//     const res = mockRes()
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(true)
// 
//     enforceAccessControl(req, res, mockNext)
// 
//     expect(logger.warn).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: expect.stringContaining('Access denied: IP Address')
//       })
//     )
//     expect(res.status).toHaveBeenCalledWith(401)
//     expect(res.json).toHaveBeenCalledWith({
//       error: expect.stringContaining('IP Address')
//     })
//   })
// 
//   it('should block if email domain is not allowed and user is not admin', () => {
//     const req = mockReq()
//     const res = mockRes()
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(true)
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(false)
// 
//     enforceAccessControl(req, res, mockNext)
// 
//     expect(logger.warn).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: expect.stringContaining('Access denied: Email Domain')
//       })
//     )
//     expect(res.status).toHaveBeenCalledWith(401)
//     expect(res.json).toHaveBeenCalledWith({
//       error: expect.stringContaining('Email Domain')
//     })
//   })
// 
//   it('should call next() if user is admin', () => {
//     const req = mockReq({
//       user: { user: { email: 'admin@example.com', roles: ['role_admin'] } }
//     })
//     const res = mockRes()
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(false)
// 
//     enforceAccessControl(req, res, mockNext)
//     expect(mockNext).toHaveBeenCalled()
//   })
// 
//   it('should fallback to session destroy if req.logout is not a function', () => {
//     const req = mockReq({ logout: undefined })
//     const res = mockRes()
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(true)
// 
//     enforceAccessControl(req, res, mockNext)
// 
//     expect(req.session?.destroy).toHaveBeenCalled()
//     expect(res.status).toHaveBeenCalledWith(401)
//     expect(res.json).toHaveBeenCalledWith({
//       error: expect.stringContaining('IP Address')
//     })
//   })
// 
//   it('should log error if logout callback returns an error', () => {
//     const logoutError = new Error('Logout failed')
//     const req = mockReq({
//       logout: jest.fn(cb => cb?.(logoutError))
//     })
//     const res = mockRes()
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(true)
// 
//     enforceAccessControl(req, res, mockNext)
// 
//     expect(logger.error).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: 'Logout error',
//         error: logoutError
//       })
//     )
//     expect(res.status).toHaveBeenCalledWith(401)
//   })
// 
//   it('should default clientIp to empty string if req.ip is falsy', () => {
//     const req = mockReq({ ip: '' })
//     const res = mockRes()
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(true)
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(true)
// 
//     enforceAccessControl(req, res, mockNext)
//     expect(mockNext).toHaveBeenCalled()
//   })
// 
//   it('should treat user with undefined roles as non-admin', () => {
//     const req = mockReq({
//       user: { user: { email: 'x@example.com', roles: undefined } }
//     })
//     const res = mockRes()
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(true)
// 
//     enforceAccessControl(req, res, mockNext)
//     expect(res.status).toHaveBeenCalledWith(401)
//   })
// 
//   it('should treat user with empty roles array as non-admin', () => {
//     const req = mockReq({
//       user: { user: { email: 'x@example.com', roles: [] } }
//     })
//     const res = mockRes()
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(true)
// 
//     enforceAccessControl(req, res, mockNext)
//     expect(res.status).toHaveBeenCalledWith(401)
//   })
// 
//   it('should use session.destroy fallback when req.logout is missing', () => {
//     const destroyMock = jest.fn(cb => cb?.())
//     const req = mockReq({
//       logout: undefined,
//       session: { destroy: destroyMock }
//     })
//     const res = mockRes()
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(true)
// 
//     enforceAccessControl(req, res, mockNext)
// 
//     expect(destroyMock).toHaveBeenCalled()
//     expect(res.status).toHaveBeenCalledWith(401)
//     expect(res.json).toHaveBeenCalledWith({
//       error: expect.stringContaining('IP Address')
//     })
//   })
// 
//   it('should not throw if both req.logout and req.session are undefined', () => {
//     const req = mockReq({ logout: undefined, session: undefined })
//     const res = mockRes()
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(true)
// 
//     expect(() => enforceAccessControl(req, res, mockNext)).not.toThrow()
//     expect(res.status).not.toHaveBeenCalled()
//     expect(res.json).not.toHaveBeenCalled()
//   })
// })
