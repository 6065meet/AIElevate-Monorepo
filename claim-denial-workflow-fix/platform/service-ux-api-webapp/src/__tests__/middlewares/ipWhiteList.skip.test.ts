// import type { NextFunction, Request, Response } from 'express'
// import { appConfig } from '../../config'
// import { ipWhitelist } from '../../middlewares/ipWhiteList'
// import { accessControl } from '../../services/AccessControlService'
// 
// jest.mock('../../services/AccessControlService', () => ({
//   accessControl: {
//     isIpAllowed: jest.fn()
//   }
// }))
// 
// describe('ipWhitelist middleware', () => {
//   let req: Partial<Request>
//   let res: Partial<Response>
//   let next: NextFunction
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//     res = {
//       status: jest.fn().mockReturnThis(),
//       json: jest.fn()
//     }
//     next = jest.fn()
//     // default to non-local
//     appConfig.nodeEnv = 'prod'
//   })
// 
//   it('calls next() when isIpAllowed returns true', () => {
//     req = { ip: '1.2.3.4' }
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(true)
// 
//     ipWhitelist(req as Request, res as Response, next)
// 
//     expect(accessControl.isIpAllowed).toHaveBeenCalledWith('1.2.3.4')
//     expect(next).toHaveBeenCalled()
//     expect(res.status).not.toHaveBeenCalled()
//   })
// 
//   it('returns 403 JSON when isIpAllowed returns false', () => {
//     req = { ip: '1.2.3.4' }
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
// 
//     ipWhitelist(req as Request, res as Response, next)
// 
//     expect(accessControl.isIpAllowed).toHaveBeenCalledWith('1.2.3.4')
//     expect(res.status).toHaveBeenCalledWith(403)
//     expect(res.json).toHaveBeenCalledWith({ error: 'Forbidden (IP)' })
//     expect(next).not.toHaveBeenCalled()
//   })
// 
//   it('maps "::1" to "127.0.0.1" in local environment before checking', () => {
//     appConfig.nodeEnv = 'local'
//     req = { ip: '::1' }
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(true)
// 
//     ipWhitelist(req as Request, res as Response, next)
// 
//     expect(accessControl.isIpAllowed).toHaveBeenCalledWith('127.0.0.1')
//     expect(next).toHaveBeenCalled()
//   })
// 
//   it('does not map "::1" when not in local environment', () => {
//     appConfig.nodeEnv = 'prod'
//     req = { ip: '::1' }
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(true)
// 
//     ipWhitelist(req as Request, res as Response, next)
// 
//     expect(accessControl.isIpAllowed).toHaveBeenCalledWith('::1')
//     expect(next).toHaveBeenCalled()
//   })
// 
//   it('treats missing req.ip as empty string and handles via isIpAllowed', () => {
//     req = { ip: undefined }
//     ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
// 
//     ipWhitelist(req as Request, res as Response, next)
// 
//     expect(accessControl.isIpAllowed).toHaveBeenCalledWith('')
//     expect(res.status).toHaveBeenCalledWith(403)
//     expect(res.json).toHaveBeenCalledWith({ error: 'Forbidden (IP)' })
//   })
// })
