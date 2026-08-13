// // Mock the OnboardingManager before importing OnboardingController
// jest.mock('../../managers/OnboardingManager')

// import type { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
// import { OnboardingController } from '../../controllers/OnboardingController'
// import { OnboardingManager } from '../../managers/OnboardingManager'

// const mockedOnboardingManager = OnboardingManager as jest.MockedClass<
//   typeof OnboardingManager
// >

// describe('OnboardingController', () => {
//   let controller: OnboardingController
//   let mockGetOnboardingSteps: jest.Mock
//   let mockSaveOnboardingSteps: jest.Mock
//   let mockInviteUsers: jest.Mock
//   let mockMagicLinkGrantAccess: jest.Mock
//   let mockMagicLinkVerify: jest.Mock
//   let mockMagicLinkRevoke: jest.Mock
//   const requestId = 'test-request-id'
//   const userId = 'test-user-id'

//   beforeEach(() => {
//     jest.clearAllMocks()

//     // Setup mock OnboardingManager instance
//     mockGetOnboardingSteps = jest.fn()
//     mockSaveOnboardingSteps = jest.fn()
//     mockInviteUsers = jest.fn()
//     mockMagicLinkGrantAccess = jest.fn()
//     mockMagicLinkVerify = jest.fn()
//     mockMagicLinkRevoke = jest.fn()
//     mockedOnboardingManager.mockImplementation(
//       () =>
//         ({
//           getOnboardingSteps: mockGetOnboardingSteps,
//           saveOnboardingSteps: mockSaveOnboardingSteps,
//           inviteUsers: mockInviteUsers,
//           magicLinkGrantAccess: mockMagicLinkGrantAccess,
//           magicLinkVerify: mockMagicLinkVerify,
//           magicLinkRevoke: mockMagicLinkRevoke
//         }) as any
//     )

//     controller = new OnboardingController()
//   })

//   describe('getOnboardingSteps', () => {
//     const mockResponse = {
//       completed: false,
//       steps: [
//         { step: 'magiclink', completed: true },
//         { step: 'security_settings', completed: false },
//         { step: 'create_organization', completed: false }
//       ]
//     } satisfies OnboardingDomain.OnboardingWizardGetResponse

//     it('should call manager and return the result', async () => {
//       mockGetOnboardingSteps.mockResolvedValue(mockResponse)

//       const result = await controller.getOnboardingSteps(userId, requestId)

//       expect(mockGetOnboardingSteps).toHaveBeenCalledWith(userId, requestId)
//       expect(result).toEqual(mockResponse)
//     })

//     it('should handle undefined userId', async () => {
//       mockGetOnboardingSteps.mockResolvedValue(mockResponse)

//       const result = await controller.getOnboardingSteps(undefined, requestId)

//       expect(mockGetOnboardingSteps).toHaveBeenCalledWith(undefined, requestId)
//       expect(result).toEqual(mockResponse)
//     })

//     it('should propagate manager errors', async () => {
//       const error = new Error('Manager error')
//       mockGetOnboardingSteps.mockRejectedValue(error)

//       await expect(
//         controller.getOnboardingSteps(userId, requestId)
//       ).rejects.toThrow('Manager error')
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

//     const mockResponse = {
//       completed: true,
//       steps: [
//         { step: 'magiclink', completed: true },
//         { step: 'security_settings', completed: true },
//         { step: 'create_organization', completed: false }
//       ]
//     } satisfies OnboardingDomain.OnboardingWizardUpdateResponse

//     it('should call manager and return the result with requestId', async () => {
//       mockSaveOnboardingSteps.mockResolvedValue(mockResponse)

//       const result = await controller.saveOnboardingSteps(
//         userId,
//         mockRequestData,
//         requestId
//       )

//       expect(mockSaveOnboardingSteps).toHaveBeenCalledWith(
//         userId,
//         mockRequestData,
//         requestId
//       )
//       expect(result).toEqual(mockResponse)
//     })

//     it('should call manager with undefined requestId', async () => {
//       mockSaveOnboardingSteps.mockResolvedValue(mockResponse)

//       const result = await controller.saveOnboardingSteps(
//         userId,
//         mockRequestData,
//         undefined
//       )

//       expect(mockSaveOnboardingSteps).toHaveBeenCalledWith(
//         userId,
//         mockRequestData,
//         undefined
//       )
//       expect(result).toEqual(mockResponse)
//     })

//     it('should handle undefined userId', async () => {
//       mockSaveOnboardingSteps.mockResolvedValue(mockResponse)

//       const result = await controller.saveOnboardingSteps(
//         undefined,
//         mockRequestData,
//         requestId
//       )

//       expect(mockSaveOnboardingSteps).toHaveBeenCalledWith(
//         undefined,
//         mockRequestData,
//         requestId
//       )
//       expect(result).toEqual(mockResponse)
//     })

//     it('should propagate manager errors', async () => {
//       const error = new Error('Manager error')
//       mockSaveOnboardingSteps.mockRejectedValue(error)

//       await expect(
//         controller.saveOnboardingSteps(userId, mockRequestData, requestId)
//       ).rejects.toThrow('Manager error')
//     })
//   })

//   describe('inviteUsers', () => {
//     const mockRequestData = {
//       emails: ['user1@example.com', 'user2@example.com'],
//       subject: 'Welcome to our platform',
//       message: 'You have been invited to join our team'
//     } satisfies OnboardingDomain.InviteUsersRequest

//     const mockResponse = {
//       success: true,
//       message: 'Invitations sent successfully'
//     } satisfies OnboardingDomain.InviteUsersResponse

//     it('should call manager and return the result', async () => {
//       mockInviteUsers.mockResolvedValue(mockResponse)

//       const result = await controller.inviteUsers(
//         userId,
//         mockRequestData,
//         requestId
//       )

//       expect(mockInviteUsers).toHaveBeenCalledWith(
//         userId,
//         mockRequestData,
//         requestId
//       )
//       expect(result).toEqual(mockResponse)
//     })

//     it('should work without requestId', async () => {
//       mockInviteUsers.mockResolvedValue(mockResponse)

//       const result = await controller.inviteUsers(userId, mockRequestData)

//       expect(mockInviteUsers).toHaveBeenCalledWith(
//         userId,
//         mockRequestData,
//         undefined
//       )
//       expect(result).toEqual(mockResponse)
//     })

//     it('should propagate manager errors', async () => {
//       const error = new Error('Manager error')
//       mockInviteUsers.mockRejectedValue(error)

//       await expect(
//         controller.inviteUsers(userId, mockRequestData, requestId)
//       ).rejects.toThrow('Manager error')

//       expect(mockInviteUsers).toHaveBeenCalledWith(
//         userId,
//         mockRequestData,
//         requestId
//       )
//     })

//     it('should handle single email invitation', async () => {
//       const singleEmailRequest = {
//         emails: ['single@example.com'],
//         subject: 'Single invitation',
//         message: 'You are invited'
//       } satisfies OnboardingDomain.InviteUsersRequest

//       mockInviteUsers.mockResolvedValue(mockResponse)

//       const result = await controller.inviteUsers(
//         userId,
//         singleEmailRequest,
//         requestId
//       )

//       expect(mockInviteUsers).toHaveBeenCalledWith(
//         userId,
//         singleEmailRequest,
//         requestId
//       )
//       expect(result).toEqual(mockResponse)
//     })
//   })

//   describe('magicLinkGrantAccess', () => {
//     const requestBody: OnboardingDomain.MagicLinkRequest = {
//       email: 'user@example.com'
//     }
//     const responseBody: OnboardingDomain.OnboardingMagicLinkResponse = {
//       success: true,
//       message: 'Onboarding magic link sent successfully'
//     }

//     it('should call manager and return result with requestId', async () => {
//       mockMagicLinkGrantAccess.mockResolvedValue(responseBody)

//       const result = await controller.magicLinkGrantAccess(
//         requestBody,
//         requestId
//       )

//       expect(mockMagicLinkGrantAccess).toHaveBeenCalledWith(
//         requestBody,
//         requestId
//       )
//       expect(result).toEqual(responseBody)
//     })

//     it('should call manager without requestId', async () => {
//       mockMagicLinkGrantAccess.mockResolvedValue(responseBody)

//       const result = await controller.magicLinkGrantAccess(requestBody)

//       expect(mockMagicLinkGrantAccess).toHaveBeenCalledWith(
//         requestBody,
//         undefined
//       )
//       expect(result).toEqual(responseBody)
//     })

//     it('should propagate errors', async () => {
//       const error = new Error('Manager error')
//       mockMagicLinkGrantAccess.mockRejectedValue(error)

//       await expect(
//         controller.magicLinkGrantAccess(requestBody, requestId)
//       ).rejects.toThrow('Manager error')
//     })
//   })

//   describe('magicLinkVerify', () => {
//     const token = 'token-123'
//     const redirectUrl: OnboardingDomain.OnboardingMagicLinkURL =
//       'https://app.example.com/onboarding?status=success'

//     const mockReq: any = { headers: { host: 'localhost' } }

//     it('should call manager and return redirect URL with requestId', async () => {
//       mockMagicLinkVerify.mockResolvedValue(redirectUrl)

//       const result = await controller.magicLinkVerify(mockReq, token, requestId)

//       expect(mockMagicLinkVerify).toHaveBeenCalledWith(
//         mockReq,
//         token,
//         requestId
//       )
//       expect(result).toBe(redirectUrl)
//     })

//     it('should call manager without requestId', async () => {
//       mockMagicLinkVerify.mockResolvedValue(redirectUrl)

//       const result = await controller.magicLinkVerify(mockReq, token)

//       expect(mockMagicLinkVerify).toHaveBeenCalledWith(
//         mockReq,
//         token,
//         undefined
//       )
//       expect(result).toBe(redirectUrl)
//     })

//     it('should propagate errors', async () => {
//       const error = new Error('Manager error')
//       mockMagicLinkVerify.mockRejectedValue(error)

//       await expect(
//         controller.magicLinkVerify(mockReq, token, requestId)
//       ).rejects.toThrow('Manager error')
//     })
//   })

//   describe('magicLinkRevoke', () => {
//     const requestBody: OnboardingDomain.MagicLinkRequest = {
//       email: 'user@example.com'
//     }
//     const responseBody: OnboardingDomain.OnboardingMagicLinkResponse = {
//       success: true,
//       message: 'Onboarding session revoked successfully'
//     }
//     const mockReq: any = { headers: { host: 'localhost' } }

//     it('should call manager and return result with requestId', async () => {
//       mockMagicLinkRevoke.mockResolvedValue(responseBody)

//       const result = await controller.magicLinkRevoke(
//         mockReq,
//         requestBody,
//         requestId
//       )

//       expect(mockMagicLinkRevoke).toHaveBeenCalledWith(
//         mockReq,
//         requestBody,
//         requestId
//       )
//       expect(result).toEqual(responseBody)
//     })

//     it('should call manager without requestId', async () => {
//       mockMagicLinkRevoke.mockResolvedValue(responseBody)

//       const result = await controller.magicLinkRevoke(mockReq, requestBody)

//       expect(mockMagicLinkRevoke).toHaveBeenCalledWith(
//         mockReq,
//         requestBody,
//         undefined
//       )
//       expect(result).toEqual(responseBody)
//     })

//     it('should propagate errors', async () => {
//       const error = new Error('Manager error')
//       mockMagicLinkRevoke.mockRejectedValue(error)

//       await expect(
//         controller.magicLinkRevoke(mockReq, requestBody, requestId)
//       ).rejects.toThrow('Manager error')
//     })
//   })

//   describe('Constructor', () => {
//     it('should initialize with default manager', () => {
//       expect(() => new OnboardingController()).not.toThrow()
//     })

//     it('should accept injected manager', () => {
//       const mockManager = new OnboardingManager()
//       expect(() => new OnboardingController(mockManager)).not.toThrow()
//     })
//   })
// })
