// import jwt from 'jsonwebtoken'
// 
// // Define SESSION_SECRET as a constant for consistent testing
// const TEST_SESSION_SECRET = 'abcdefg5656'
// const TEST_BASE_URL = 'http://localhost'
// const TEST_PORT = '3000'
// 
// // Mock AppBaseUrl in appConfig for the test
// jest.mock('../../config', () => {
//   return {
//     appConfig: {
//       appBaseUrl: TEST_BASE_URL,
//       port: TEST_PORT,
//       session: {
//         secret: TEST_SESSION_SECRET
//       }
//     }
//   }
// })
// 
// import { logger } from '../../lib/logger'
// import { sendMagicLinkEmail } from '../../lib/sendGrid'
// import type { AuthHelperService } from '../../services/AuthHelperService'
// import { MagicLinkService } from '../../services/MagicLinkService'
// import type { UserService } from '../../services/UserService'
// 
// // Mock dependencies
// jest.mock('jsonwebtoken', () => ({
//   sign: jest.fn().mockReturnValue('mock-token'),
//   verify: jest.fn()
// }))
// jest.mock('uuid', () => ({
//   v4: jest.fn().mockReturnValue('mock-uuid')
// }))
// // Mock logger module with explicit implementation to avoid open handles
// jest.mock('../../lib/logger', () => ({
//   logger: {
//     info: jest.fn(),
//     error: jest.fn(),
//     warn: jest.fn(),
//     debug: jest.fn(),
//     trace: jest.fn(),
//     fatal: jest.fn()
//   }
// }))
// jest.mock('../../services/AuthHelperService')
// jest.mock('../../services/UserService')
// jest.mock('../../services/AccessControlService', () => ({
//   accessControl: {
//     isEmailDomainAllowed: jest.fn().mockReturnValue(true),
//     isIpAllowed: jest.fn().mockReturnValue(true)
//   }
// }))
// 
// import type { UserDomain } from '@/library-common-resources/validators/domains/User'
// import { accessControl } from '../../services/AccessControlService'
// 
// jest.mock('../../lib/routes-helper-functions', () => {
//   const original = jest.requireActual('../../lib/routes-helper-functions')
//   return {
//     ...original,
//     updateLastLogin: jest.fn(),
//     updateAuthTypes: jest.fn()
//   }
// })
// 
// // Mock sendMagicLinkEmail as a function
// jest.mock('../../lib/sendGrid', () => ({
//   sendMagicLinkEmail: jest.fn().mockResolvedValue({})
// }))
// 
// const sendMagicLinkEmailMocked = sendMagicLinkEmail as jest.Mock
// 
// describe('MagicLinkService', () => {
//   let service: MagicLinkService
//   let authHelperMock: jest.Mocked<AuthHelperService>
//   let userServiceMock: jest.Mocked<UserService>
// 
//   // Handle any potential open handles at the end of all tests
//   afterAll(done => {
//     setTimeout(done, 100)
//   })
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//     // default whitelist allowed
//     ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValue(true)
// 
//     authHelperMock = {
//       getConfig: jest.fn(),
//       isSignupAllowed: jest.fn().mockResolvedValue(true),
//       isActivateNewAllowed: jest.fn().mockResolvedValue(true),
//       updateConfig: jest.fn(),
//       getRoles: jest.fn()
//     } as any
// 
//     userServiceMock = {
//       find: jest.fn(),
//       create_update: jest.fn()
//     } as any
// 
//     service = MagicLinkService.getInstance()
//     ;(service as any).authHelper = authHelperMock
//     ;(service as any).userService = userServiceMock
// 
//     // clear the new in-memory maps
//     ;(service as any).store = new Map()
//     ;(service as any).codeToJti = new Map()
//   })
// 
//   describe('getInstance', () => {
//     it('should return a singleton instance', () => {
//       const i1 = MagicLinkService.getInstance()
//       const i2 = MagicLinkService.getInstance()
//       expect(i1).toBe(i2)
//     })
//   })
// 
//   describe('sendMagicLink', () => {
//     it('returns Forbidden when email domain not allowed', async () => {
//       ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValueOnce(
//         false
//       )
//       const res = await service.sendMagicLink(
//         'blocked@x.com',
//         'r1',
//         '127.0.0.1'
//       )
//       expect(res).toEqual({
//         success: false,
//         message: 'Forbidden (email domain)'
//       })
//       expect(logger.warn).toHaveBeenCalledWith({
//         message: 'Forbidden (email domain)',
//         requestId: 'r1',
//         metadata: { email: 'blocked@x.com' }
//       })
//       expect(sendMagicLinkEmailMocked).not.toHaveBeenCalled()
//     })
// 
//     it('should send a magic link successfully with a one-time code', async () => {
//       const mockConfig = {
//         link_expiry_time: 600,
//         email_subject: 'Test Subject'
//       }
// 
//       authHelperMock.getConfig.mockResolvedValueOnce(mockConfig)
// 
//       let capturedCode = ''
//       sendMagicLinkEmailMocked.mockImplementationOnce(
//         (_email, _link, _subj, code, _exp) => {
//           capturedCode = code
//           return Promise.resolve()
//         }
//       )
// 
//       const result = await service.sendMagicLink(
//         'user@example.com',
//         'req-123',
//         '127.0.0.1'
//       )
// 
//       expect(result).toEqual({
//         success: true,
//         message: 'Magic link sent to user@example.com'
//       })
//       expect(authHelperMock.getConfig).toHaveBeenCalledWith('email', 'req-123')
//       expect(jwt.sign).toHaveBeenCalledWith(
//         { email: 'user@example.com', jti: 'mock-uuid', type: 'magic-link' },
//         TEST_SESSION_SECRET,
//         { expiresIn: 600 }
//       )
//       expect(sendMagicLinkEmail).toHaveBeenCalledWith(
//         'user@example.com',
//         `${TEST_BASE_URL}/auth/verify-magic-link?token=mock-token`,
//         'Test Subject',
//         capturedCode,
//         '10 minutes'
//       )
//       expect(capturedCode).toHaveLength(6)
// 
//       // now our single store + reverse map should each have one entry
//       expect((service as any).store.size).toBe(1)
//       expect((service as any).codeToJti.size).toBe(1)
// 
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Magic link sent to user@example.com',
//         requestId: 'req-123'
//       })
//     })
// 
//     it('should use default values when config properties are missing', async () => {
//       authHelperMock.getConfig.mockResolvedValueOnce({})
// 
//       await service.sendMagicLink('user@example.com', 'req-123', '127.0.0.1')
// 
//       expect(jwt.sign).toHaveBeenCalledWith(
//         expect.any(Object),
//         TEST_SESSION_SECRET,
//         { expiresIn: 300 }
//       )
//       expect(sendMagicLinkEmail).toHaveBeenCalledWith(
//         'user@example.com',
//         expect.any(String),
//         'Login Link',
//         expect.any(String),
//         '5 minutes'
//       )
//     })
// 
//     it('should format different expiry times correctly', async () => {
//       // 125s → "2 minutes 5 seconds"
//       authHelperMock.getConfig.mockResolvedValueOnce({
//         link_expiry_time: 125,
//         email_subject: 'Test Subject'
//       })
//       let cap = ''
//       sendMagicLinkEmailMocked.mockImplementationOnce(
//         (_, __, ___, ____, exp) => {
//           cap = exp
//           return Promise.resolve()
//         }
//       )
//       await service.sendMagicLink('user@example.com', 'req-123', '127.0.0.1')
//       expect(cap).toBe('2 minutes 5 seconds')
// 
//       // 120s → "2 minutes"
//       authHelperMock.getConfig.mockResolvedValueOnce({
//         link_expiry_time: 120,
//         email_subject: 'Test Subject'
//       })
//       sendMagicLinkEmailMocked.mockImplementationOnce(
//         (_, __, ___, ____, exp) => {
//           cap = exp
//           return Promise.resolve()
//         }
//       )
//       await service.sendMagicLink('user@example.com', 'req-123', '127.0.0.1')
//       expect(cap).toBe('2 minutes')
// 
//       // 45s → "45 seconds"
//       authHelperMock.getConfig.mockResolvedValueOnce({
//         link_expiry_time: 45,
//         email_subject: 'Test Subject'
//       })
//       sendMagicLinkEmailMocked.mockImplementationOnce(
//         (_, __, ___, ____, exp) => {
//           cap = exp
//           return Promise.resolve()
//         }
//       )
//       await service.sendMagicLink('user@example.com', 'req-123', '127.0.0.1')
//       expect(cap).toBe('45 seconds')
//     })
// 
//     it('should format hour-based expiry time correctly', async () => {
//       // Test with hours > 0 to cover line 94
//       authHelperMock.getConfig.mockResolvedValueOnce({
//         link_expiry_time: 3700, // 1 hour + 1 minute + 40 seconds
//         email_subject: 'Test Subject'
//       })
//       let cap = ''
//       sendMagicLinkEmailMocked.mockImplementationOnce(
//         (_, __, ___, ____, exp) => {
//           cap = exp
//           return Promise.resolve()
//         }
//       )
//       await service.sendMagicLink('user@example.com', 'req-123', '127.0.0.1')
//       expect(cap).toBe('1 hours 1 minutes 40 seconds')
//     })
// 
//     it('should handle errors gracefully from getConfig', async () => {
//       authHelperMock.getConfig.mockRejectedValueOnce(new Error('Config error'))
//       const result = await service.sendMagicLink(
//         'user@example.com',
//         'req-123',
//         '127.0.0.1'
//       )
//       expect(result).toEqual({
//         success: false,
//         message: 'Failed to send magic link'
//       })
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Failed to send magic link',
//         requestId: 'req-123',
//         metadata: { error: 'Config error', email: 'user@example.com' }
//       })
//     })
// 
//     it('should handle error when sending the email fails', async () => {
//       authHelperMock.getConfig.mockResolvedValueOnce({
//         link_expiry_time: 600,
//         email_subject: 'Test Subject'
//       })
//       sendMagicLinkEmailMocked.mockRejectedValueOnce(
//         new Error('Email sending failed')
//       )
// 
//       const result = await service.sendMagicLink(
//         'user@example.com',
//         'req-456',
//         '127.0.0.1'
//       )
//       expect(result).toEqual({
//         success: false,
//         message: 'Failed to send magic link'
//       })
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Failed to send magic link',
//         requestId: 'req-456',
//         metadata: { error: 'Email sending failed', email: 'user@example.com' }
//       })
//     })
// 
//     it('should handle non-Error objects in error handling for sending email', async () => {
//       authHelperMock.getConfig.mockResolvedValueOnce({
//         link_expiry_time: 600,
//         email_subject: 'Test Subject'
//       })
//       // Reject with a non-Error object to cover line 123
//       sendMagicLinkEmailMocked.mockRejectedValueOnce('String error message')
// 
//       const result = await service.sendMagicLink(
//         'user@example.com',
//         'req-456',
//         '127.0.0.1'
//       )
//       expect(result).toEqual({
//         success: false,
//         message: 'Failed to send magic link'
//       })
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Failed to send magic link',
//         requestId: 'req-456',
//         metadata: { error: 'String error message', email: 'user@example.com' }
//       })
//     })
// 
//     it('allows admin to bypass domain restriction', async () => {
//       ;(accessControl.isEmailDomainAllowed as jest.Mock).mockReturnValueOnce(
//         false
//       )
// 
//       // Pretend the user exists and is an admin
//       userServiceMock.find.mockResolvedValueOnce({
//         user: {
//           name: 'Admin',
//           email: 'admin@x.com',
//           active: true,
//           createdAt: new Date().toISOString(),
//           authTypes: ['MAGICLINK'],
//           roles: ['role_admin'],
//           groups: [],
//           lastSignIn: new Date().toISOString()
//         }
//       })
// 
//       authHelperMock.getConfig.mockResolvedValueOnce({
//         link_expiry_time: 300,
//         email_subject: 'Login Link'
//       })
// 
//       sendMagicLinkEmailMocked.mockResolvedValueOnce(undefined)
// 
//       const result = await service.sendMagicLink(
//         'admin@x.com',
//         'req-789',
//         '127.0.0.1'
//       )
// 
//       expect(result.success).toBe(true)
//       expect(sendMagicLinkEmailMocked).toHaveBeenCalled()
//     })
// 
//     it('should return Forbidden when IP is not allowed and user is not admin', async () => {
//       ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
//       userServiceMock.find.mockResolvedValueOnce({
//         user: {
//           email: 'user@example.com',
//           name: 'Test User',
//           roles: ['role_viewer'],
//           active: true,
//           createdAt: new Date().toISOString(),
//           authTypes: ['MICROSOFT'],
//           groups: [],
//           lastSignIn: new Date().toISOString()
//         }
//       })
// 
//       const result = await service.sendMagicLink(
//         'user@example.com',
//         'req-1',
//         '8.8.8.8'
//       )
// 
//       expect(result).toEqual({
//         success: false,
//         message: 'Forbidden (IP Address)'
//       })
//       expect(logger.warn).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Forbidden (IP Address)',
//           metadata: {
//             email: 'user@example.com',
//             roles: ['role_viewer']
//           }
//         })
//       )
//     })
// 
//     it('should allow if user is admin even when IP is not allowed', async () => {
//       ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
// 
//       userServiceMock.find.mockResolvedValueOnce({
//         user: {
//           email: 'admin@example.com',
//           name: 'Admin User',
//           roles: ['role_admin'],
//           active: true,
//           createdAt: new Date().toISOString(),
//           authTypes: ['MICROSOFT'],
//           groups: [],
//           lastSignIn: new Date().toISOString()
//         }
//       })
// 
//       authHelperMock.getConfig.mockResolvedValue({ link_expiry_time: 300 })
//       sendMagicLinkEmailMocked.mockResolvedValue(undefined)
// 
//       const result = await service.sendMagicLink(
//         'admin@example.com',
//         'req-2',
//         '8.8.8.8'
//       )
// 
//       expect(result.success).toBe(true)
//     })
// 
//     it('should allow if IP is allowed and user is admin', async () => {
//       ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(true)
//       userServiceMock.find.mockResolvedValueOnce({
//         user: {
//           email: 'user@example.com',
//           name: 'Test User',
//           roles: ['role_viewer'],
//           active: true,
//           createdAt: new Date().toISOString(),
//           authTypes: ['MICROSOFT'],
//           groups: [],
//           lastSignIn: new Date().toISOString()
//         }
//       })
// 
//       authHelperMock.getConfig.mockResolvedValue({ link_expiry_time: 300 })
//       sendMagicLinkEmailMocked.mockResolvedValue(undefined)
// 
//       const result = await service.sendMagicLink(
//         'admin@example.com',
//         'req-4',
//         '1.2.3.4'
//       )
// 
//       expect(result.success).toBe(true)
//     })
// 
//     it('should return Forbidden if user not found and IP is not allowed', async () => {
//       ;(accessControl.isIpAllowed as jest.Mock).mockReturnValue(false)
//       userServiceMock.find.mockResolvedValueOnce(null)
// 
//       const result = await service.sendMagicLink(
//         'new@example.com',
//         'req-5',
//         '10.0.0.1'
//       )
// 
//       expect(result).toEqual({
//         success: false,
//         message: 'Forbidden (IP Address)'
//       })
//     })
//   })
// 
//   describe('verifyCode', () => {
//     it('should return email for valid, unexpired code and remove it', () => {
//       const code = '123456'
//       const now = Date.now()
//       jest.spyOn(Date, 'now').mockReturnValue(now)
// 
//       // seed both maps
//       const jti = 'jti-123'
//       ;(service as any).codeToJti.set(code, jti)
//       ;(service as any).store.set(jti, {
//         email: 'user@example.com',
//         code,
//         expiresAt: now + 5000
//       })
// 
//       const result = service.verifyCode(code)
//       expect(result).toEqual({ email: 'user@example.com', expired: false })
// 
//       // both entries must be deleted
//       expect((service as any).store.has(jti)).toBe(false)
//       expect((service as any).codeToJti.has(code)).toBe(false)
//     })
// 
//     it('should return expired=true for expired code and remove it', () => {
//       const code = '000000'
//       const now = Date.now()
//       jest.spyOn(Date, 'now').mockReturnValue(now)
// 
//       const jti = 'jti-000'
//       ;(service as any).codeToJti.set(code, jti)
//       ;(service as any).store.set(jti, {
//         email: 'a@b.com',
//         code,
//         expiresAt: now - 1000
//       })
// 
//       expect(service.verifyCode(code)).toEqual({
//         email: 'a@b.com',
//         expired: true
//       })
//       expect((service as any).store.has(jti)).toBe(false)
//       expect((service as any).codeToJti.has(code)).toBe(false)
//     })
// 
//     it('should return null for non-existent code', () => {
//       expect(service.verifyCode('999999')).toBeNull()
//     })
// 
//     it('should return null for empty code', () => {
//       expect(service.verifyCode('')).toBeNull()
//     })
// 
//     it('should return null when code exists but jti record is missing', () => {
//       // Set up a code in codeToJti but no corresponding record in store
//       const code = '654321'
//       const jti = 'test-jti'
//       ;(service as any).codeToJti.set(code, jti)
//       // Deliberately not setting up the corresponding store entry
// 
//       // This should hit line 145 where it checks if rec exists
//       expect(service.verifyCode(code)).toBeNull()
// 
//       // Clean up
//       ;(service as any).codeToJti.delete(code)
//     })
//   })
// 
//   describe('verifyToken', () => {
//     beforeEach(() => {
//       jest.clearAllMocks()
//       // seed the store (and reverse map, though not required for token)
//       const jti = 'user-id-123'
//       ;(service as any).store.set(jti, {
//         email: 'user@example.com',
//         code: '654321',
//         expiresAt: Date.now() + 10000
//       })
//       ;(service as any).codeToJti.set('654321', jti)
//     })
// 
//     it('should verify a valid token and then remove it (one-time use)', () => {
//       ;(jwt.verify as jest.Mock).mockReturnValue({
//         email: 'user@example.com',
//         jti: 'user-id-123',
//         type: 'magic-link'
//       })
// 
//       const result = service.verifyToken('valid-token')
//       expect(jwt.verify).toHaveBeenCalledWith(
//         'valid-token',
//         TEST_SESSION_SECRET
//       )
//       expect(result).toEqual({ email: 'user@example.com' })
// 
//       // jti entry must be gone
//       expect((service as any).store.has('user-id-123')).toBe(false)
// 
//       // second call fails
//       const second = service.verifyToken('valid-token')
//       expect(second).toBeNull()
//     })
// 
//     it('should return null if the token type is wrong (and not delete)', () => {
//       ;(jwt.verify as jest.Mock).mockReturnValue({
//         email: 'user@example.com',
//         jti: 'user-id-123',
//         type: 'not-magic-link'
//       })
// 
//       const res = service.verifyToken('wrong-type-token')
//       expect(res).toBeNull()
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Invalid token type',
//         metadata: { type: 'not-magic-link' }
//       })
//       expect((service as any).store.has('user-id-123')).toBe(true)
//     })
// 
//     it('should return null for expired/used tokens (no jti in store)', () => {
//       ;(service as any).store.delete('user-id-123')
//       ;(jwt.verify as jest.Mock).mockReturnValue({
//         email: 'user@example.com',
//         jti: 'user-id-123',
//         type: 'magic-link'
//       })
// 
//       const res = service.verifyToken('expired-token')
//       expect(res).toBeNull()
//       expect(logger.warn).toHaveBeenCalledWith({
//         message: 'Magic link already used or expired',
//         metadata: { jti: 'user-id-123' }
//       })
//     })
// 
//     it('should return null and log on jwt.verify throw (Error)', () => {
//       ;(jwt.verify as jest.Mock).mockImplementation(() => {
//         throw new Error('Token expired')
//       })
// 
//       const res = service.verifyToken('expired-token')
//       expect(res).toBeNull()
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Failed to verify magic link token',
//         metadata: { error: 'Token expired' }
//       })
//     })
// 
//     it('should return null and log on jwt.verify throw (non-Error)', () => {
//       ;(jwt.verify as jest.Mock).mockImplementation(() => {
//         throw 'Bad token'
//       })
// 
//       const res = service.verifyToken('malformed-token')
//       expect(res).toBeNull()
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Failed to verify magic link token',
//         metadata: { error: 'Bad token' }
//       })
//     })
// 
//     it('should return null if called with an empty string', () => {
//       ;(jwt.verify as jest.Mock).mockImplementation(() => {
//         throw new Error('jwt malformed')
//       })
// 
//       const res = service.verifyToken('')
//       expect(res).toBeNull()
//       expect(logger.error).toHaveBeenCalled()
//     })
//   })
// 
//   describe('createUserFromEmail', () => {
//     it('should return existing user info when user exists', async () => {
//       const existingUser: UserDomain.UserGetResponse = {
//         user: {
//           email: 'existing@example.com',
//           name: 'Existing User',
//           active: true,
//           roles: [],
//           groups: [],
//           createdAt: new Date().toISOString(),
//           lastSignIn: new Date().toISOString(),
//           authTypes: ['MAGICLINK']
//         }
//       }
//       userServiceMock.find.mockResolvedValueOnce(existingUser)
// 
//       const result = await service.createUserFromEmail(
//         'existing@example.com',
//         'req-456'
//       )
// 
//       expect(result).toEqual({
//         status: 'success',
//         email: 'existing@example.com'
//       })
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'User already exists for email: existing@example.com',
//         requestId: 'req-456'
//       })
//     })
// 
//     it('should create a new user when user does not exist', async () => {
//       userServiceMock.find.mockResolvedValueOnce(null)
//       authHelperMock.getConfig.mockResolvedValueOnce({
//         default_role_id: 'test_role'
//       })
//       userServiceMock.create_update.mockResolvedValueOnce({})
// 
//       const result = await service.createUserFromEmail(
//         'new@example.com',
//         'req-789'
//       )
// 
//       expect(result).toEqual({
//         status: 'success',
//         email: 'new@example.com'
//       })
//     })
// 
//     it('creates new user with config', async () => {
//       userServiceMock.find.mockResolvedValueOnce(null)
//       authHelperMock.isSignupAllowed.mockResolvedValueOnce(true)
//       authHelperMock.isActivateNewAllowed.mockResolvedValueOnce(true)
//       authHelperMock.getConfig.mockResolvedValueOnce({
//         default_role_id: 'r'
//       })
//       const r = await service.createUserFromEmail('n@n.com', 'rid')
//       expect(r).toEqual({ status: 'success', email: 'n@n.com' })
//       expect(userServiceMock.create_update).toHaveBeenCalledWith(
//         expect.objectContaining({
//           user: expect.objectContaining({
//             roles: ['r']
//           })
//         }),
//         'rid'
//       )
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Created new user for email: n@n.com',
//         requestId: 'rid',
//         metadata: { userName: 'n', defaultRole: 'r' }
//       })
//     })
// 
//     it('should disable activation when not allowed', async () => {
//       userServiceMock.find.mockResolvedValueOnce(null)
//       authHelperMock.isSignupAllowed.mockResolvedValueOnce(true)
//       authHelperMock.isActivateNewAllowed.mockResolvedValueOnce(false)
//       authHelperMock.getConfig.mockResolvedValueOnce({
//         default_role_id: 'role_contributor'
//       })
// 
//       const result = await service.createUserFromEmail(
//         'inactive@example.com',
//         'rid'
//       )
// 
//       expect(logger.info).toHaveBeenCalledWith({
//         message:
//           'Account activation is currently disabled. Please contact your administrator.',
//         requestId: 'rid'
//       })
// 
//       expect(userServiceMock.create_update).toHaveBeenCalledWith(
//         expect.objectContaining({
//           user: expect.objectContaining({ active: false })
//         }),
//         'rid'
//       )
// 
//       expect(result).toEqual({
//         status: 'success',
//         email: 'inactive@example.com'
//       })
//     })
// 
//     it('should use default role values when config is missing properties', async () => {
//       userServiceMock.find.mockResolvedValueOnce(null)
//       authHelperMock.getConfig.mockResolvedValueOnce({})
//       userServiceMock.create_update.mockResolvedValueOnce({})
// 
//       await service.createUserFromEmail('new@example.com', 'req-789')
//       expect(userServiceMock.create_update).toHaveBeenCalledWith(
//         expect.objectContaining({
//           user: expect.objectContaining({
//             roles: ['role_contributor']
//           })
//         }),
//         'req-789'
//       )
//     })
// 
//     it('should handle errors gracefully', async () => {
//       userServiceMock.find.mockRejectedValueOnce(new Error('Database error'))
//       const result = await service.createUserFromEmail(
//         'user@example.com',
//         'req-999'
//       )
//       expect(result).toEqual({
//         status: 'failure',
//         error: 'Database error'
//       })
//     })
// 
//     it('should use default requestId when not provided', async () => {
//       const userResponse: UserDomain.UserGetResponse = {
//         user: {
//           email: 'user@example.com',
//           name: 'User Name',
//           active: true,
//           roles: [],
//           groups: [],
//           createdAt: new Date().toISOString(),
//           lastSignIn: new Date().toISOString(),
//           authTypes: ['MAGICLINK']
//         }
//       }
//       userServiceMock.find.mockResolvedValueOnce(userResponse)
// 
//       const result = await service.createUserFromEmail('user@example.com')
//       expect(result).toEqual({
//         status: 'success',
//         email: 'user@example.com'
//       })
//     })
// 
//     it('should handle error in AuthHelperService.getConfig', async () => {
//       userServiceMock.find.mockResolvedValueOnce(null)
//       authHelperMock.getConfig.mockRejectedValueOnce(
//         new Error('Config retrieval failed')
//       )
//       const result = await service.createUserFromEmail(
//         'error@example.com',
//         'req-error'
//       )
//       expect(result).toEqual({
//         status: 'failure',
//         error: 'Config retrieval failed'
//       })
//     })
// 
//     it('should handle error in UserService.create_update', async () => {
//       userServiceMock.find.mockResolvedValueOnce(null)
//       authHelperMock.getConfig.mockResolvedValueOnce({
//         default_role_id: 'default_role'
//       })
//       userServiceMock.create_update.mockRejectedValueOnce(
//         new Error('User creation failed')
//       )
//       const result = await service.createUserFromEmail(
//         'create-error@example.com',
//         'req-create'
//       )
//       expect(result).toEqual({
//         status: 'failure',
//         error: 'User creation failed'
//       })
//     })
// 
//     it('should handle non-Error object in error handling', async () => {
//       userServiceMock.find.mockRejectedValueOnce('Database connection failed')
//       const result = await service.createUserFromEmail(
//         'string-error@example.com',
//         'req-string'
//       )
//       expect(result).toEqual({
//         status: 'failure',
//         error: 'Database connection failed'
//       })
//     })
// 
//     it('should gracefully handle empty email', async () => {
//       const result = await service.createUserFromEmail('', 'req-empty')
//       expect(result).toEqual({
//         status: 'failure',
//         error: "Cannot read properties of undefined (reading 'default_role_id')"
//       })
//     })
// 
//     it('should throw error if signup is not allowed', async () => {
//       userServiceMock.find.mockResolvedValueOnce(null)
//       authHelperMock.isSignupAllowed = jest.fn().mockResolvedValueOnce(false)
// 
//       await expect(
//         service.createUserFromEmail('blocked@example.com', 'req-blocked')
//       ).resolves.toEqual({
//         status: 'failure',
//         error: 'email_signup_disabled'
//       })
// 
//       expect(authHelperMock.isSignupAllowed).toHaveBeenCalledWith(
//         'email',
//         'req-blocked'
//       )
//       expect(logger.warn).toHaveBeenCalledWith({
//         message:
//           'Signup not allowed for email auth but new user attempted to sign in: blocked@example.com',
//         requestId: 'req-blocked'
//       })
//     })
//   })
// })
