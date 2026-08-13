// // Mock the DataService and sendGrid before importing OnboardingManager
// jest.mock('../../services/DataService')
// jest.mock('../../lib/sendGrid', () => ({
//   sendInviteEmail: jest.fn(),
//   sendOnboardingEmail: jest.fn()
// }))

// // Mock uuid
// jest.mock('uuid', () => ({ v4: jest.fn(() => 'jti-123') }))

// // Mock jsonwebtoken
// jest.mock('jsonwebtoken', () => ({
//   sign: jest.fn(() => 'jwt-token-abc'),
//   verify: jest.fn()
// }))

// // Mock config
// jest.mock('@/src/config', () => ({
//   appConfig: {
//     session: { secret: 'test-secret' },
//     appBaseUrl: 'https://api.example.com',
//     clientWebappRedirectUrl: 'https://client.example.com'
//   }
// }))

// import jwt from 'jsonwebtoken'
// import { v4 as uuidv4 } from 'uuid'
// import type { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
// import { sendInviteEmail, sendOnboardingEmail } from '../../lib/sendGrid'
// import { OnboardingManager } from '../../managers/OnboardingManager'
// import { DataService } from '../../services/DataService'

// const mockedDataService = DataService as jest.MockedClass<typeof DataService>
// const mockedSendInviteEmail = sendInviteEmail as jest.MockedFunction<
//   typeof sendInviteEmail
// >
// const mockedSendOnboardingEmail = sendOnboardingEmail as jest.MockedFunction<
//   typeof sendOnboardingEmail
// >
// const mockedJwt = jwt as unknown as jest.Mocked<typeof jwt>
// const mockedUuid = uuidv4 as unknown as jest.MockedFunction<typeof uuidv4>

// describe('OnboardingManager', () => {
//   let manager: OnboardingManager
//   let mockGetDocument: jest.Mock
//   let mockCreateUpdateDocument: jest.Mock
//   const requestId = 'test-request-id'
//   const userId = 'test-user-id'
//   const documentId = 'onboarding-steps'

//   // Shared mock data
//   const mockStepsDocument = {
//     completed: false,
//     steps: [
//       { step: 'magiclink', completed: true },
//       { step: 'security_settings', completed: false },
//       { step: 'create_organization', completed: false }
//     ]
//   } satisfies OnboardingDomain.OnboardingWizard

//   const mockDataServiceResponse = {
//     properties: mockStepsDocument
//   }

//   beforeEach(() => {
//     jest.clearAllMocks()

//     // Setup mock DataService instance
//     mockGetDocument = jest.fn()
//     mockCreateUpdateDocument = jest.fn()
//     mockedDataService.mockImplementation(
//       () =>
//         ({
//           getDocument: mockGetDocument,
//           create_update_Document: mockCreateUpdateDocument
//         }) as any
//     )

//     manager = new OnboardingManager()
//   })

//   describe('getOnboardingSteps', () => {
//     it('should successfully retrieve onboarding steps', async () => {
//       mockGetDocument.mockResolvedValue(mockDataServiceResponse)

//       const result = await manager.getOnboardingSteps(userId, requestId)

//       expect(mockGetDocument).toHaveBeenCalledWith(
//         'onboarding_steps',
//         documentId,
//         requestId,
//         userId
//       )

//       expect(result).toEqual(mockStepsDocument)
//     })

//     it('should handle document not found errors', async () => {
//       const notFoundError = new Error('Document not found')
//       mockGetDocument.mockRejectedValue(notFoundError)

//       await expect(
//         manager.getOnboardingSteps(userId, requestId)
//       ).rejects.toThrow('Document not found')
//     })

//     it('should handle response with no properties', async () => {
//       const responseWithoutProperties = {}
//       mockGetDocument.mockResolvedValue(responseWithoutProperties)

//       await expect(
//         manager.getOnboardingSteps(userId, requestId)
//       ).rejects.toThrow('Onboarding steps document not found')
//     })

//     it('should handle invalid document structure', async () => {
//       const invalidResponse = {
//         properties: {
//           invalidField: 'invalid-data'
//         }
//       }
//       mockGetDocument.mockResolvedValue(invalidResponse)

//       await expect(
//         manager.getOnboardingSteps(userId, requestId)
//       ).rejects.toThrow()
//     })

//     it('should handle DataService connection errors', async () => {
//       const serviceError = new Error('Connection failed')
//       mockGetDocument.mockRejectedValue(serviceError)

//       await expect(
//         manager.getOnboardingSteps(userId, requestId)
//       ).rejects.toThrow('Connection failed')
//     })

//     it('should handle undefined userId', async () => {
//       mockGetDocument.mockResolvedValue(mockDataServiceResponse)

//       const result = await manager.getOnboardingSteps(undefined, requestId)

//       expect(mockGetDocument).toHaveBeenCalledWith(
//         'onboarding_steps',
//         documentId,
//         requestId,
//         undefined
//       )

//       expect(result).toEqual(mockStepsDocument)
//     })

//     it('should handle optional requestId', async () => {
//       mockGetDocument.mockResolvedValue(mockDataServiceResponse)

//       const result = await manager.getOnboardingSteps(userId)

//       expect(mockGetDocument).toHaveBeenCalledWith(
//         'onboarding_steps',
//         documentId,
//         undefined,
//         userId
//       )

//       expect(result).toEqual(mockStepsDocument)
//     })
//   })

//   describe('saveOnboardingSteps', () => {
//     const mockRequestData = {
//       completed: true,
//       steps: [
//         { step: 'magiclink', completed: true },
//         { step: 'security_settings', completed: true },
//         { step: 'create_organization', completed: false }
//       ]
//     } satisfies OnboardingDomain.OnboardingWizardUpdateRequest

//     it('should successfully save onboarding steps', async () => {
//       // Mock both the create_update_Document call and the subsequent getOnboardingSteps call
//       mockCreateUpdateDocument.mockResolvedValue({})
//       mockGetDocument.mockResolvedValue(mockDataServiceResponse)

//       const result = await manager.saveOnboardingSteps(
//         userId,
//         mockRequestData,
//         requestId
//       )

//       expect(mockCreateUpdateDocument).toHaveBeenCalledWith(
//         'onboarding_steps',
//         documentId,
//         mockRequestData,
//         requestId,
//         userId
//       )

//       expect(mockGetDocument).toHaveBeenCalledWith(
//         'onboarding_steps',
//         documentId,
//         requestId,
//         userId
//       )

//       expect(result).toEqual(mockStepsDocument)
//     })

//     it('should handle DataService create_update_Document errors', async () => {
//       const serviceError = new Error('Failed to save document')
//       mockCreateUpdateDocument.mockRejectedValue(serviceError)

//       await expect(
//         manager.saveOnboardingSteps(userId, mockRequestData, requestId)
//       ).rejects.toThrow('Failed to save document')
//     })

//     it('should handle empty steps array', async () => {
//       const emptyRequestData = {
//         completed: false,
//         steps: []
//       } satisfies OnboardingDomain.OnboardingWizardUpdateRequest

//       const emptyResponseData = {
//         properties: emptyRequestData
//       }

//       mockCreateUpdateDocument.mockResolvedValue({})
//       mockGetDocument.mockResolvedValue(emptyResponseData)

//       const result = await manager.saveOnboardingSteps(
//         userId,
//         emptyRequestData,
//         requestId
//       )

//       expect(result).toEqual(emptyRequestData)
//     })

//     it('should handle undefined userId', async () => {
//       mockCreateUpdateDocument.mockResolvedValue({})
//       mockGetDocument.mockResolvedValue(mockDataServiceResponse)

//       const result = await manager.saveOnboardingSteps(
//         undefined,
//         mockRequestData,
//         requestId
//       )

//       expect(mockCreateUpdateDocument).toHaveBeenCalledWith(
//         'onboarding_steps',
//         documentId,
//         mockRequestData,
//         requestId,
//         undefined
//       )

//       expect(mockGetDocument).toHaveBeenCalledWith(
//         'onboarding_steps',
//         documentId,
//         requestId,
//         undefined
//       )

//       expect(result).toEqual(mockStepsDocument)
//     })

//     it('should handle non-Error exceptions', async () => {
//       mockCreateUpdateDocument.mockRejectedValue('String error')

//       await expect(
//         manager.saveOnboardingSteps(userId, mockRequestData, requestId)
//       ).rejects.toBe('String error')
//     })

//     it('should handle optional requestId', async () => {
//       mockCreateUpdateDocument.mockResolvedValue({})
//       mockGetDocument.mockResolvedValue(mockDataServiceResponse)

//       const result = await manager.saveOnboardingSteps(userId, mockRequestData)

//       expect(mockCreateUpdateDocument).toHaveBeenCalledWith(
//         'onboarding_steps',
//         documentId,
//         mockRequestData,
//         undefined,
//         userId
//       )

//       expect(mockGetDocument).toHaveBeenCalledWith(
//         'onboarding_steps',
//         documentId,
//         undefined,
//         userId
//       )

//       expect(result).toEqual(mockStepsDocument)
//     })
//   })

//   describe('isOnboardingCompleted', () => {
//     it('returns false when completed flag is false', async () => {
//       mockGetDocument.mockResolvedValue({
//         properties: { ...mockStepsDocument, completed: false }
//       })
//       const result = await manager.isOnboardingCompleted(userId, requestId)
//       expect(result).toBe(false)
//     })

//     it('returns true when completed flag is true', async () => {
//       mockGetDocument.mockResolvedValue({
//         properties: { ...mockStepsDocument, completed: true }
//       })
//       const result = await manager.isOnboardingCompleted(userId, requestId)
//       expect(result).toBe(true)
//     })
//   })

//   describe('inviteUsers', () => {
//     const mockInviteRequest = {
//       emails: ['user1@example.com', 'user2@example.com'],
//       subject: 'Welcome to our platform',
//       message: 'You have been invited to join our team'
//     } satisfies OnboardingDomain.InviteUsersRequest

//     const mockInviteResponse = {
//       success: true,
//       message: 'Successfully sent invitations to 2 user(s)'
//     } satisfies OnboardingDomain.InviteUsersResponse

//     it('should successfully send invite emails and return success response', async () => {
//       // Mock successful email sending
//       mockedSendInviteEmail.mockResolvedValue(undefined)

//       // Call the function
//       const result = await manager.inviteUsers(
//         userId,
//         mockInviteRequest,
//         requestId
//       )

//       // Verify sendInviteEmail was called with correct parameters
//       expect(mockedSendInviteEmail).toHaveBeenCalledWith(
//         mockInviteRequest.emails,
//         mockInviteRequest.subject,
//         mockInviteRequest.message
//       )

//       // Verify response
//       expect(result).toEqual(mockInviteResponse)
//     })

//     it('should handle sendInviteEmail errors and rethrow them', async () => {
//       // Setup
//       const sendGridError = new Error('SendGrid API Error')
//       mockedSendInviteEmail.mockRejectedValue(sendGridError)

//       // Call the function and expect it to throw
//       await expect(
//         manager.inviteUsers(userId, mockInviteRequest, requestId)
//       ).rejects.toThrow('SendGrid API Error')

//       // Verify sendInviteEmail was called
//       expect(mockedSendInviteEmail).toHaveBeenCalledWith(
//         mockInviteRequest.emails,
//         mockInviteRequest.subject,
//         mockInviteRequest.message
//       )
//     })

//     it('should work with single email in array', async () => {
//       // Setup
//       const singleEmailRequest = {
//         emails: ['single@example.com'],
//         subject: 'Single invitation',
//         message: 'You are invited'
//       } satisfies OnboardingDomain.InviteUsersRequest

//       mockedSendInviteEmail.mockResolvedValue(undefined)

//       // Call the function
//       const result = await manager.inviteUsers(
//         userId,
//         singleEmailRequest,
//         requestId
//       )

//       // Verify sendInviteEmail was called correctly
//       expect(mockedSendInviteEmail).toHaveBeenCalledWith(
//         ['single@example.com'],
//         'Single invitation',
//         'You are invited'
//       )

//       // Verify response
//       expect(result).toEqual({
//         success: true,
//         message: 'Successfully sent invitations to 1 user(s)'
//       })
//     })

//     it('should work without requestId parameter', async () => {
//       // Mock successful email sending
//       mockedSendInviteEmail.mockResolvedValue(undefined)

//       // Call the function without requestId
//       const result = await manager.inviteUsers(userId, mockInviteRequest)

//       // Verify sendInviteEmail was called
//       expect(mockedSendInviteEmail).toHaveBeenCalledWith(
//         mockInviteRequest.emails,
//         mockInviteRequest.subject,
//         mockInviteRequest.message
//       )

//       // Verify response
//       expect(result).toEqual(mockInviteResponse)
//     })
//   })

//   describe('Class initialization and constants', () => {
//     it('should initialize without throwing errors', () => {
//       expect(() => new OnboardingManager()).not.toThrow()
//     })

//     it('should initialize DataService in constructor', () => {
//       const newManager = new OnboardingManager()
//       expect(newManager).toBeInstanceOf(OnboardingManager)
//       expect(DataService).toHaveBeenCalledTimes(2) // Once in beforeEach, once here
//     })
//   })

//   describe('magicLinkGrantAccess', () => {
//     const email = 'user@example.com'

//     beforeEach(() => {
//       mockedJwt.sign.mockClear()
//       mockedSendOnboardingEmail.mockClear()
//       mockedUuid.mockClear()
//     })

//     it('should generate token, store it, send email and return success response', async () => {
//       const storeToken = jest.fn()
//       ;(manager as any).magicLinkService = {
//         storeToken,
//         getToken: jest.fn(),
//         deleteToken: jest.fn(),
//         getUserService: jest.fn()
//       }
//       // Force onboarding not completed
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)

//       const result = await manager.magicLinkGrantAccess({ email }, 'req-1')

//       expect(mockedJwt.sign).toHaveBeenCalledWith(
//         expect.objectContaining({ email, type: 'onboarding-magic-link' }),
//         'test-secret',
//         expect.objectContaining({ expiresIn: expect.any(Number) })
//       )
//       expect(storeToken).toHaveBeenCalledWith(
//         'jti-123',
//         email,
//         expect.any(Number)
//       )
//       expect(mockedSendOnboardingEmail).toHaveBeenCalledWith(
//         email,
//         expect.stringContaining(
//           'https://api.example.com/onboarding/magic-link/verify?token='
//         ),
//         expect.any(String)
//       )
//       expect(result).toEqual({
//         success: true,
//         message: 'Onboarding magic link sent successfully'
//       })
//     })

//     it('should propagate email sending errors', async () => {
//       mockedSendOnboardingEmail.mockRejectedValueOnce(new Error('Email fail'))
//       ;(manager as any).magicLinkService = {
//         storeToken: jest.fn(),
//         getToken: jest.fn(),
//         deleteToken: jest.fn(),
//         getUserService: jest.fn()
//       }
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)

//       await expect(
//         manager.magicLinkGrantAccess({ email }, 'req-2')
//       ).rejects.toThrow('Email fail')
//     })

//     it('should work without requestId (undefined)', async () => {
//       const storeToken = jest.fn()
//       ;(manager as any).magicLinkService = {
//         storeToken,
//         getToken: jest.fn(),
//         deleteToken: jest.fn(),
//         getUserService: jest.fn()
//       }
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       await manager.magicLinkGrantAccess({ email })
//       expect(storeToken).toHaveBeenCalled()
//     })

//     it('should throw ValidationError when onboarding already completed', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(true)
//       await expect(
//         manager.magicLinkGrantAccess({ email }, 'req-complete')
//       ).rejects.toThrow('onboarding_completed')
//     })
//   })

//   describe('magicLinkVerify', () => {
//     const email = 'verify@example.com'
//     const token = 'incoming-token'
//     const baseUrl = 'https://client.example.com'

//     let getToken: jest.Mock
//     let deleteToken: jest.Mock
//     let userService: { find: jest.Mock; create_update: jest.Mock }

//     const buildReq = () => {
//       const session: any = { cookie: {}, save: (cb: any) => cb() }
//       const req: any = {
//         login: (user: any, cb: any) => cb(),
//         session
//       }
//       return req
//     }

//     beforeEach(() => {
//       mockedJwt.verify.mockReset()
//       getToken = jest.fn()
//       deleteToken = jest.fn()
//       userService = { find: jest.fn(), create_update: jest.fn() }
//       ;(manager as any).magicLinkService = {
//         storeToken: jest.fn(),
//         getToken,
//         deleteToken,
//         getUserService: () => userService
//       }
//     })

//     it('should redirect successfully when existing user found', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-123',
//         type: 'onboarding-magic-link'
//       } as any)
//       getToken.mockReturnValue({
//         email,
//         code: '',
//         expiresAt: Date.now() + 1000
//       })
//       userService.find.mockResolvedValue({ email })

//       const req = buildReq()
//       const result = await manager.magicLinkVerify(req, token, 'req-verify')
//       expect(result).toBe(baseUrl)
//       expect(deleteToken).toHaveBeenCalledWith('jti-123')
//     })

//     it('should create new user when not existing', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-123',
//         type: 'onboarding-magic-link'
//       } as any)
//       getToken.mockReturnValue({
//         email,
//         code: '',
//         expiresAt: Date.now() + 1000
//       })
//       userService.find.mockResolvedValue(null)
//       userService.create_update.mockResolvedValue({})
//       const req = buildReq()
//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(baseUrl)
//       expect(userService.create_update).toHaveBeenCalled()
//     })

//     it('should return invalid_token for wrong token type', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-123',
//         type: 'other'
//       } as any)
//       const req = buildReq()
//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}?error=invalid_token`)
//     })

//     it('should return invalid_token when verification throws', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockImplementation(() => {
//         throw new Error('bad token')
//       })
//       const req = buildReq()
//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}?error=invalid_token`)
//     })

//     it('should return invalid_token when verification throws non-Error value', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockImplementation(() => {
//         throw 'string failure'
//       })
//       const req = buildReq()
//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}?error=invalid_token`)
//     })

//     it('should return invalid_token if token not found in store', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-123',
//         type: 'onboarding-magic-link'
//       } as any)
//       getToken.mockReturnValue(undefined)
//       const req = buildReq()
//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}`)
//     })

//     it('should return user_creation_failed on create_update failure', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-123',
//         type: 'onboarding-magic-link'
//       } as any)
//       getToken.mockReturnValue({
//         email,
//         code: '',
//         expiresAt: Date.now() + 1000
//       })
//       userService.find.mockResolvedValue(null)
//       userService.create_update.mockRejectedValue(new Error('create fail'))
//       const req = buildReq()
//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}?error=user_creation_failed`)
//     })

//     it('should return user_creation_failed when userService.find throws non-Error value', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-nonerr-find',
//         type: 'onboarding-magic-link'
//       } as any)
//       getToken.mockReturnValue({
//         email,
//         code: '',
//         expiresAt: Date.now() + 1000
//       })
//       userService.find.mockRejectedValue('weird find error')
//       const req = buildReq()
//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}?error=user_creation_failed`)
//     })

//     it('should return login_failed when login fails with non-Error value', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-login-nonerr',
//         type: 'onboarding-magic-link'
//       } as any)
//       getToken.mockReturnValue({
//         email,
//         code: '',
//         expiresAt: Date.now() + 1000
//       })
//       userService.find.mockResolvedValue({ email })
//       const req: any = {
//         login: (_: any, cb: any) => cb('login bad'),
//         session: { cookie: {}, save: (cb: any) => cb() }
//       }
//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}?error=login_failed`)
//     })

//     it('should return login_failed when login fails with Error instance', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-login-err',
//         type: 'onboarding-magic-link'
//       } as any)
//       getToken.mockReturnValue({
//         email,
//         code: '',
//         expiresAt: Date.now() + 1000
//       })
//       userService.find.mockResolvedValue({ email })

//       const req: any = {
//         login: (_: any, cb: any) => cb(new Error('login exploded')),
//         session: { cookie: {}, save: (cb: any) => cb() }
//       }

//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}?error=login_failed`)
//     })

//     it('should return login_failed when login fails with object error (covers ternary line)', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-login-obj',
//         type: 'onboarding-magic-link'
//       } as any)
//       getToken.mockReturnValue({
//         email,
//         code: '',
//         expiresAt: Date.now() + 1000
//       })
//       userService.find.mockResolvedValue({ email })
//       const req: any = {
//         login: (_: any, cb: any) => cb({ reason: 'object failure', code: 500 }),
//         session: { cookie: {}, save: (cb: any) => cb() }
//       }
//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}?error=login_failed`)
//     })

//     it('should return login_failed when session.save fails with Error instance', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-save-err',
//         type: 'onboarding-magic-link'
//       } as any)
//       getToken.mockReturnValue({
//         email,
//         code: '',
//         expiresAt: Date.now() + 1000
//       })
//       userService.find.mockResolvedValue({ email })

//       const req: any = {
//         login: (_: any, cb: any) => cb(),
//         session: {
//           cookie: {},
//           save: (cb: any) => cb(new Error('save exploded'))
//         }
//       }

//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}?error=login_failed`)
//     })

//     it('should return login_failed when session.save fails with non-Error value', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-save-nonerr',
//         type: 'onboarding-magic-link'
//       } as any)
//       getToken.mockReturnValue({
//         email,
//         code: '',
//         expiresAt: Date.now() + 1000
//       })
//       userService.find.mockResolvedValue({ email })
//       const req: any = {
//         login: (_: any, cb: any) => cb(),
//         session: {
//           cookie: {},
//           save: (cb: any) => cb('save failed weird')
//         }
//       }
//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}?error=login_failed`)
//     })

//     it('should succeed when login has no session object (covers no-session resolve branch)', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(false)
//       mockedJwt.verify.mockReturnValue({
//         email,
//         jti: 'jti-no-session',
//         type: 'onboarding-magic-link'
//       } as any)
//       getToken.mockReturnValue({
//         email,
//         code: '',
//         expiresAt: Date.now() + 1000
//       })
//       userService.find.mockResolvedValue({ email })
//       const req: any = {
//         login: (_: any, cb: any) => cb()
//         // intentionally no session property to trigger else resolve path
//       }
//       const result = await manager.magicLinkVerify(req, token)
//       expect(result).toBe(`${baseUrl}?error=session_unavailable`)
//     })
//     it('should early redirect when onboarding already completed', async () => {
//       jest.spyOn(manager, 'isOnboardingCompleted').mockResolvedValue(true)
//       // jwt.verify should not be called in this case
//       const req: any = {
//         login: jest.fn(),
//         session: { cookie: {}, save: (cb: any) => cb() }
//       }
//       const result = await manager.magicLinkVerify(req, 'anytoken', 'req-done')
//       expect(result).toBe(
//         'https://client.example.com?error=onboarding_completed'
//       )
//       expect(mockedJwt.verify).not.toHaveBeenCalled()
//     })
//   })

//   describe('magicLinkRevoke', () => {
//     const email = 'revoke@example.com'

//     it('should revoke active onboarding session when authenticated user matches', async () => {
//       const logout = jest.fn(cb => cb())
//       const destroy = jest.fn(cb => cb?.())
//       const req: any = {
//         isAuthenticated: () => true,
//         user: { user: { email } },
//         session: { isOnboardingSession: true, destroy },
//         logout
//       }
//       const result = await manager.magicLinkRevoke(req, { email }, 'req-revoke')
//       expect(result).toEqual({
//         success: true,
//         message: 'Onboarding session revoked successfully'
//       })
//       expect(logout).toHaveBeenCalled()
//       expect(destroy).toHaveBeenCalled()
//     })

//     it('should reject if logout callback errors', async () => {
//       const logout = jest.fn(cb => cb(new Error('logout error')))
//       const req: any = {
//         isAuthenticated: () => true,
//         user: { user: { email } },
//         session: { isOnboardingSession: true },
//         logout
//       }
//       await expect(manager.magicLinkRevoke(req, { email })).rejects.toThrow(
//         'logout error'
//       )
//     })

//     it('should reject when logout callback provides non-Error value', async () => {
//       const logout = jest.fn(cb => cb('non-error logout'))
//       const req: any = {
//         isAuthenticated: () => true,
//         user: { user: { email } },
//         session: { isOnboardingSession: true },
//         logout
//       }
//       await expect(manager.magicLinkRevoke(req, { email })).rejects.toBe(
//         'non-error logout'
//       )
//       expect(logout).toHaveBeenCalled()
//     })

//     it('should throw NotFoundError when no active session', async () => {
//       const req: any = {
//         isAuthenticated: () => false,
//         user: { user: { email } },
//         session: {}
//       }
//       await expect(manager.magicLinkRevoke(req, { email })).rejects.toThrow(
//         'No active onboarding session found for user'
//       )
//     })

//     it('should return success when authenticated but session not flagged (no logout)', async () => {
//       const logout = jest.fn(cb => cb())
//       const req: any = {
//         isAuthenticated: () => true,
//         user: { user: { email } },
//         session: {
//           /* isOnboardingSession absent */
//         },
//         logout
//       }
//       const result = await manager.magicLinkRevoke(req, { email })
//       expect(result.success).toBe(true)
//       // logout not called because no isOnboardingSession flag
//       expect(logout).not.toHaveBeenCalled()
//     })

//     it('should throw NotFoundError when authenticated user email mismatches', async () => {
//       const req: any = {
//         isAuthenticated: () => true,
//         user: { user: { email: 'different@example.com' } },
//         session: { isOnboardingSession: true },
//         logout: jest.fn(cb => cb())
//       }
//       await expect(manager.magicLinkRevoke(req, { email })).rejects.toThrow(
//         'No active onboarding session found for user'
//       )
//     })

//     it('should reject when session destroy fails', async () => {
//       const logout = jest.fn(cb => cb())
//       const destroyError = new Error('destroy failed')
//       const destroy = jest.fn(cb => cb(destroyError))
//       const req: any = {
//         isAuthenticated: () => true,
//         user: { user: { email } },
//         session: { isOnboardingSession: true, destroy },
//         logout
//       }
//       await expect(manager.magicLinkRevoke(req, { email })).rejects.toThrow(
//         'destroy failed'
//       )
//       expect(logout).toHaveBeenCalled()
//       expect(destroy).toHaveBeenCalled()
//     })

//     it('should reject when session destroy fails with non-Error value', async () => {
//       const logout = jest.fn(cb => cb())
//       const destroy = jest.fn(cb => cb('destroy non-error'))
//       const req: any = {
//         isAuthenticated: () => true,
//         user: { user: { email: 'revoke@example.com' } },
//         session: { isOnboardingSession: true, destroy },
//         logout
//       }
//       await expect(
//         manager.magicLinkRevoke(req, { email: 'revoke@example.com' })
//       ).rejects.toBe('destroy non-error')
//       expect(logout).toHaveBeenCalled()
//       expect(destroy).toHaveBeenCalled()
//     })
//   })
// })
