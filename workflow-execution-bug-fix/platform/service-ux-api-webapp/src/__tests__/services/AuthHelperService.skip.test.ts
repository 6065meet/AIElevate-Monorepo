// import { ValidationError } from '@/library-common-resources/errors/exceptions'
// import { appConfig } from '../../config'
// import {
//   DEFAULT_ENTRA_CONFIG,
//   DEFAULT_MAGICLINK_CONFIG
// } from '../../constants/AuthConfigs'
// import { logger } from '../../lib/logger'
// import type { EmailConfig, MicrosoftEntraConfig } from '../../schemas/auth'
// import { accessControl } from '../../services/AccessControlService'
// import { AuthHelperService } from '../../services/AuthHelperService'
// import { DataService } from '../../services/DataService'
// 
// jest.mock('../../services/DataService')
// jest.mock('../../lib/logger')
// 
// describe('AuthHelperService', () => {
//   let service: AuthHelperService
//   let dsMock: jest.Mocked<DataService>
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//     dsMock = new (DataService as any)() as jest.Mocked<DataService>
//     service = new AuthHelperService()
//     // override the private ds instance
//     ;(service as any).ds = dsMock
//   })
// 
//   describe('getConfig – microsoft', () => {
//     it('returns existing document when getDocument succeeds', async () => {
//       const existing = { foo: 'bar' }
//       dsMock.getDocument.mockResolvedValueOnce(existing)
// 
//       const res = await service.getConfig('microsoft', 'r1', 'u1')
// 
//       expect(dsMock.getDocument).toHaveBeenCalledWith(
//         appConfig.indices.authentication,
//         'microsoft'
//       )
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Found existing microsoft document',
//         requestId: 'r1',
//         userId: 'u1'
//       })
//       expect(res).toBe(existing)
//     })
// 
//     it('creates default and re-fetches on 404', async () => {
//       const notFound = new Error('not found')
//       ;(notFound as any).status = 404
//       dsMock.getDocument.mockRejectedValueOnce(notFound)
//       dsMock.create_update_Document.mockResolvedValueOnce({ success: true })
//       dsMock.getDocument.mockResolvedValueOnce(DEFAULT_ENTRA_CONFIG)
// 
//       const res = await service.getConfig('microsoft', 'r2', 'u2')
// 
//       // first try to getDocument
//       expect(dsMock.getDocument).toHaveBeenNthCalledWith(
//         1,
//         appConfig.indices.authentication,
//         'microsoft'
//       )
//       // then create default (3‑arg call)
//       expect(dsMock.create_update_Document).toHaveBeenCalledWith(
//         appConfig.indices.authentication,
//         'microsoft',
//         DEFAULT_ENTRA_CONFIG
//       )
//       // then re-fetch
//       expect(dsMock.getDocument).toHaveBeenNthCalledWith(
//         2,
//         appConfig.indices.authentication,
//         'microsoft'
//       )
//       expect(res).toEqual(DEFAULT_ENTRA_CONFIG)
//     })
// 
//     it('throws if create_update_Document fails on missing doc', async () => {
//       const notFound = new Error('not found')
//       ;(notFound as any).status = 404
//       dsMock.getDocument.mockRejectedValueOnce(notFound)
//       const createErr = new Error('oops')
//       dsMock.create_update_Document.mockRejectedValueOnce(createErr)
// 
//       await expect(service.getConfig('microsoft', 'r3', 'u3')).rejects.toThrow(
//         /Could not initialize default microsoft config: oops/
//       )
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Failed to create default microsoft doc',
//         requestId: 'r3',
//         userId: 'u3',
//         error: createErr.message
//       })
//     })
// 
//     it('throws non‑404 errors immediately', async () => {
//       const otherErr = new Error('boom')
//       dsMock.getDocument.mockRejectedValueOnce(otherErr)
// 
//       await expect(service.getConfig('microsoft', 'r4', 'u4')).rejects.toThrow(
//         /Failed to retrieve microsoft config: boom/
//       )
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error fetching microsoft',
//         requestId: 'r4',
//         userId: 'u4',
//         error: otherErr
//       })
//     })
//   })
// 
//   describe('getConfig – email', () => {
//     it('returns existing when getDocument succeeds', async () => {
//       const existing = { ml: true }
//       dsMock.getDocument.mockResolvedValueOnce(existing)
// 
//       const res = await service.getConfig('email', 'r5', 'u5')
// 
//       expect(dsMock.getDocument).toHaveBeenCalledWith(
//         appConfig.indices.authentication,
//         'email'
//       )
//       expect(res).toBe(existing)
//     })
// 
//     it('creates default and re-fetches on 404', async () => {
//       const nf = new Error('nf')
//       ;(nf as any).status = 404
//       dsMock.getDocument.mockRejectedValueOnce(nf)
//       dsMock.create_update_Document.mockResolvedValueOnce({ ok: true })
//       dsMock.getDocument.mockResolvedValueOnce(DEFAULT_MAGICLINK_CONFIG)
// 
//       const res = await service.getConfig('email')
// 
//       expect(dsMock.create_update_Document).toHaveBeenCalledWith(
//         appConfig.indices.authentication,
//         'email',
//         DEFAULT_MAGICLINK_CONFIG
//       )
//       expect(res).toEqual(DEFAULT_MAGICLINK_CONFIG)
//     })
//   })
// 
//   describe('getConfig – invalid type', () => {
//     it('throws on unsupported type', async () => {
//       await expect(service.getConfig('foo' as any)).rejects.toThrow(
//         'Unsupported config type: foo'
//       )
//     })
//   })
// 
//   describe('updateConfig – microsoft', () => {
//     it('forwards to create_update_Document and logs', async () => {
//       const body: MicrosoftEntraConfig = {
//         name: 'Microsoft Entra',
//         description: 'Microsoft Entra ID configuration',
//         active: true,
//         type: 'oidc',
//         protocol: 'openid-connect',
//         signup_enabled: true,
//         auto_login: false,
//         activate_new_account: true,
//         sortId: 1,
//         profiles: []
//       }
//       // Mock getDocuments to return an empty array (no conflicts)
//       dsMock.getDocuments.mockResolvedValueOnce({ docs: [] })
//       dsMock.create_update_Document.mockResolvedValueOnce({ done: true })
// 
//       const res = await service.updateConfig('microsoft', body, 'r6', 'u6')
// 
//       expect(dsMock.create_update_Document).toHaveBeenCalledWith(
//         appConfig.indices.authentication,
//         'microsoft',
//         body
//       )
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Updated microsoft configuration document',
//         requestId: 'r6',
//         userId: 'u6'
//       })
//       expect(res).toEqual({ done: true })
//     })
// 
//     it('handles undefined docs in getDocuments response (covers line 140)', async () => {
//       const body: MicrosoftEntraConfig = {
//         name: 'Microsoft Entra',
//         description: 'Microsoft Entra ID configuration',
//         active: true,
//         type: 'oidc',
//         protocol: 'openid-connect',
//         signup_enabled: true,
//         auto_login: true, // Important to trigger the auto_login check
//         activate_new_account: true,
//         sortId: 1,
//         profiles: []
//       }
// 
//       // Mock getDocuments to return response without 'docs' property
//       dsMock.getDocuments.mockResolvedValueOnce({})
//       dsMock.create_update_Document.mockResolvedValueOnce({ done: true })
// 
//       const res = await service.updateConfig(
//         'microsoft',
//         body,
//         'r-docs-fallback',
//         'u-docs-fallback'
//       )
// 
//       // Should proceed without conflict since fallback is an empty array
//       expect(dsMock.create_update_Document).toHaveBeenCalledWith(
//         appConfig.indices.authentication,
//         'microsoft',
//         body
//       )
//       expect(res).toEqual({ done: true })
//     })
// 
//     it('handles documents without _source property (covers line 143)', async () => {
//       const body: MicrosoftEntraConfig = {
//         name: 'Microsoft Entra',
//         description: 'Microsoft Entra ID configuration',
//         active: true,
//         type: 'oidc',
//         protocol: 'openid-connect',
//         signup_enabled: true,
//         auto_login: true,
//         activate_new_account: true,
//         sortId: 1,
//         profiles: []
//       }
// 
//       // Mock getDocuments to return a doc without _source property
//       // auto_login=true is placed directly on the doc object
//       dsMock.getDocuments.mockResolvedValueOnce({
//         docs: [
//           {
//             _id: 'email',
//             auto_login: true // NOTE: No _source wrapper
//           }
//         ]
//       })
// 
//       // We should expect an ValidationError
//       await expect(
//         service.updateConfig('microsoft', body, 'r-no-source', 'u-no-source')
//       ).rejects.toThrow(
//         'Auto login is already turned on for another method. Please turn it off before enabling it for this method.'
//       )
//     })
// 
//     it('throws ValidationError when auto_login is true and another method has auto_login enabled', async () => {
//       const body: MicrosoftEntraConfig = {
//         name: 'Microsoft Entra',
//         description: 'Microsoft Entra ID configuration',
//         active: true,
//         type: 'oidc',
//         protocol: 'openid-connect',
//         signup_enabled: true,
//         auto_login: true, // Setting auto_login to true
//         activate_new_account: true,
//         sortId: 1,
//         profiles: []
//       }
// 
//       // Mock getDocuments to return another auth method with auto_login=true
//       dsMock.getDocuments.mockResolvedValueOnce({
//         docs: [
//           {
//             _id: 'email',
//             _source: {
//               auto_login: true
//             }
//           }
//         ]
//       })
// 
//       // We should expect an ValidationError
//       await expect(
//         service.updateConfig('microsoft', body, 'r8', 'u8')
//       ).rejects.toThrow(
//         'Auto login is already turned on for another method. Please turn it off before enabling it for this method.'
//       )
// 
//       // create_update_Document should not be called
//       expect(dsMock.create_update_Document).not.toHaveBeenCalled()
//     })
// 
//     it('succeeds when auto_login is true but no other method has auto_login enabled', async () => {
//       const body: MicrosoftEntraConfig = {
//         name: 'Microsoft Entra',
//         description: 'Microsoft Entra ID configuration',
//         active: true,
//         type: 'oidc',
//         protocol: 'openid-connect',
//         signup_enabled: true,
//         auto_login: true, // Setting auto_login to true
//         activate_new_account: true,
//         sortId: 1,
//         profiles: []
//       }
// 
//       // Mock getDocuments to return another auth method with auto_login=false
//       dsMock.getDocuments.mockResolvedValueOnce({
//         docs: [
//           {
//             _id: 'email',
//             _source: {
//               auto_login: false
//             }
//           }
//         ]
//       })
// 
//       dsMock.create_update_Document.mockResolvedValueOnce({ done: true })
// 
//       const res = await service.updateConfig('microsoft', body, 'r9', 'u9')
// 
//       expect(dsMock.create_update_Document).toHaveBeenCalledWith(
//         appConfig.indices.authentication,
//         'microsoft',
//         body
//       )
//       expect(res).toEqual({ done: true })
//     })
// 
//     it('throws create_update_Document error directly without wrapping', async () => {
//       const body: MicrosoftEntraConfig = {
//         name: 'Microsoft Entra',
//         description: 'Microsoft Entra ID configuration',
//         active: true,
//         type: 'oidc',
//         protocol: 'openid-connect',
//         signup_enabled: true,
//         auto_login: false,
//         activate_new_account: true,
//         sortId: 1,
//         profiles: []
//       }
// 
//       // Mock getDocuments to return an empty array (no conflicts)
//       dsMock.getDocuments.mockResolvedValueOnce({ docs: [] })
// 
//       // Mock create_update_Document to throw an error
//       const err = new Error('Database error')
//       dsMock.create_update_Document.mockRejectedValueOnce(err)
// 
//       await expect(
//         service.updateConfig('microsoft', body, 'r7', 'u7')
//       ).rejects.toBe(err) // Should be the exact same error
//     })
//   })
// 
//   describe('updateConfig – email', () => {
//     it('calls create_update_Document with email key', async () => {
//       const body: EmailConfig = {
//         name: 'Email',
//         description: 'Email configuration',
//         active: true,
//         type: 'email',
//         protocol: 'smtp',
//         signup_enabled: true,
//         auto_login: false,
//         activate_new_account: false,
//         sortId: 2,
//         link_expiry_time: 300,
//         email_subject: 'Login to Ailevate Revenue Recovery',
//         default_role_id: 'role_contributor'
//       }
//       // Mock getDocuments to return an empty array (no conflicts)
//       dsMock.getDocuments.mockResolvedValueOnce({ docs: [] })
//       dsMock.create_update_Document.mockResolvedValueOnce({ ok: 1 })
// 
//       const res = await service.updateConfig('email', body)
// 
//       expect(dsMock.create_update_Document).toHaveBeenCalledWith(
//         appConfig.indices.authentication,
//         'email',
//         body
//       )
//       expect(res).toEqual({ ok: 1 })
//     })
// 
//     it('throws ValidationError when auto_login is true and conflicting', async () => {
//       const body: EmailConfig = {
//         name: 'Email',
//         description: 'Email configuration',
//         active: true,
//         type: 'email',
//         protocol: 'smtp',
//         signup_enabled: true,
//         auto_login: true, // Setting auto_login to true
//         activate_new_account: false,
//         sortId: 2,
//         link_expiry_time: 300,
//         email_subject: 'Login to Ailevate Revenue Recovery',
//         default_role_id: 'role_contributor'
//       }
// 
//       // Mock getDocuments to return a microsoft method with auto_login=true
//       dsMock.getDocuments.mockResolvedValueOnce({
//         docs: [
//           {
//             _id: 'microsoft',
//             _source: {
//               auto_login: true
//             }
//           }
//         ]
//       })
// 
//       // We expect an ValidationError
//       await expect(
//         service.updateConfig('email', body, 'r-email', 'u-email')
//       ).rejects.toThrow('Auto login is already turned on for another method')
//     })
//   })
//   describe('isSignupAllowed', () => {
//     it('returns true when signup_enabled is true', async () => {
//       // Setup mock to return a config with signup_enabled set to true
//       const mockConfig = {
//         signup_enabled: true
//       }
//       jest.spyOn(service, 'getConfig').mockResolvedValueOnce(mockConfig)
// 
//       const result = await service.isSignupAllowed(
//         'microsoft',
//         'req-id',
//         'user-id'
//       )
// 
//       expect(result).toBe(true)
//       expect(service.getConfig).toHaveBeenCalledWith(
//         'microsoft',
//         'req-id',
//         'user-id'
//       )
//     })
// 
//     it('returns false when signup_enabled is false', async () => {
//       // Setup mock to return a config with signup_enabled set to false
//       const mockConfig = {
//         properties: {
//           signup_enabled: false
//         }
//       }
//       jest.spyOn(service, 'getConfig').mockResolvedValueOnce(mockConfig)
// 
//       const result = await service.isSignupAllowed(
//         'microsoft',
//         'req-id',
//         'user-id'
//       )
// 
//       expect(result).toBe(false)
//       expect(service.getConfig).toHaveBeenCalledWith(
//         'microsoft',
//         'req-id',
//         'user-id'
//       )
//     })
// 
//     it('returns false when signup_enabled is missing', async () => {
//       // Setup mock to return a config without signup_enabled property
//       const mockConfig = {
//         properties: {}
//       }
//       jest.spyOn(service, 'getConfig').mockResolvedValueOnce(mockConfig)
// 
//       const result = await service.isSignupAllowed(
//         'microsoft',
//         'req-id',
//         'user-id'
//       )
// 
//       expect(result).toBe(false)
//       expect(service.getConfig).toHaveBeenCalledWith(
//         'microsoft',
//         'req-id',
//         'user-id'
//       )
//     })
// 
//     it('returns false when properties is missing', async () => {
//       // Setup mock to return a config without properties
//       const mockConfig = {}
//       jest.spyOn(service, 'getConfig').mockResolvedValueOnce(mockConfig)
// 
//       const result = await service.isSignupAllowed(
//         'microsoft',
//         'req-id',
//         'user-id'
//       )
// 
//       expect(result).toBe(false)
//       expect(service.getConfig).toHaveBeenCalledWith(
//         'microsoft',
//         'req-id',
//         'user-id'
//       )
//     })
// 
//     it('returns false and logs error when getConfig throws an error', async () => {
//       // Setup mock to throw an error
//       const mockError = new Error('Config error')
//       jest.spyOn(service, 'getConfig').mockRejectedValueOnce(mockError)
// 
//       const result = await service.isSignupAllowed(
//         'microsoft',
//         'req-id',
//         'user-id'
//       )
// 
//       expect(result).toBe(false)
//       expect(service.getConfig).toHaveBeenCalledWith(
//         'microsoft',
//         'req-id',
//         'user-id'
//       )
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error checking signup allowance for microsoft',
//         requestId: 'req-id',
//         userId: 'user-id',
//         error: mockError
//       })
//     })
//   })
// 
//   describe('flattenProperties', () => {
//     it('should flatten properties into the root object and remove id', () => {
//       // Accessing the private method using type casting
//       const flattenProperties = (service as any).flattenProperties.bind(service)
// 
//       const input = {
//         id: '123',
//         name: 'Test Config',
//         properties: {
//           signup_enabled: true,
//           allow_guest: false,
//           redirect_url: 'https://example.com'
//         }
//       }
// 
//       const result = flattenProperties(input)
// 
//       // Check that properties from the nested object are moved to the root and id is removed
//       expect(result).toEqual({
//         name: 'Test Config',
//         signup_enabled: true,
//         allow_guest: false,
//         redirect_url: 'https://example.com',
//         properties: undefined,
//         id: undefined
//       })
//     })
// 
//     it('should remove id from object when properties is missing', () => {
//       // Accessing the private method using type casting
//       const flattenProperties = (service as any).flattenProperties.bind(service)
// 
//       const input = {
//         id: '123',
//         name: 'Test Config'
//       }
// 
//       const result = flattenProperties(input)
// 
//       // Should return the object without id
//       expect(result).toEqual({
//         name: 'Test Config'
//       })
//     })
// 
//     it('should handle null or undefined input', () => {
//       // Accessing the private method using type casting
//       const flattenProperties = (service as any).flattenProperties.bind(service)
// 
//       // Test with null
//       expect(flattenProperties(null)).toBeNull()
// 
//       // Test with undefined
//       expect(flattenProperties(undefined)).toBeUndefined()
//     })
// 
//     it('should handle empty properties object and remove id', () => {
//       // Accessing the private method using type casting
//       const flattenProperties = (service as any).flattenProperties.bind(service)
// 
//       const input = {
//         id: '123',
//         name: 'Test Config',
//         properties: {}
//       }
// 
//       const result = flattenProperties(input)
// 
//       // Should flatten but with no additional properties and id removed
//       expect(result).toEqual({
//         name: 'Test Config',
//         properties: undefined,
//         id: undefined
//       })
//     })
// 
//     it('should return original object when no id field exists', () => {
//       // Accessing the private method using type casting
//       const flattenProperties = (service as any).flattenProperties.bind(service)
// 
//       const input = {
//         name: 'Test Config',
//         signup_enabled: true
//       }
// 
//       const result = flattenProperties(input)
// 
//       // Should return the original object unchanged since no id field exists
//       expect(result).toBe(input)
//     })
//   })
// 
//   describe('isActivateNewAllowed', () => {
//     const email = 'user@example.com'
//     const reqId = 'r100'
//     const userId = 'u100'
// 
//     beforeEach(() => {
//       jest.clearAllMocks()
//     })
// 
//     it('returns false and logs info when activate_new_account is false and domain is allowed', async () => {
//       jest
//         .spyOn(service, 'getConfig')
//         .mockResolvedValueOnce({ activate_new_account: false })
//       jest
//         .spyOn(accessControl, 'isEmailDomainAllowed')
//         .mockReturnValueOnce(true)
// 
//       const result = await service.isActivateNewAllowed(
//         'email',
//         email,
//         reqId,
//         userId
//       )
// 
//       expect(accessControl.isEmailDomainAllowed).toHaveBeenCalledWith(email)
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'New user activation not allowed',
//         requestId: reqId,
//         metadata: { email }
//       })
//       expect(result).toBe(false)
//     })
// 
//     it('returns true when activate_new_account is false but domain is not allowed', async () => {
//       jest
//         .spyOn(service, 'getConfig')
//         .mockResolvedValueOnce({ activate_new_account: false })
//       jest
//         .spyOn(accessControl, 'isEmailDomainAllowed')
//         .mockReturnValueOnce(false)
// 
//       const result = await service.isActivateNewAllowed(
//         'email',
//         email,
//         reqId,
//         userId
//       )
// 
//       expect(accessControl.isEmailDomainAllowed).toHaveBeenCalledWith(email)
//       expect(logger.info).not.toHaveBeenCalled()
//       expect(result).toBe(true)
//     })
// 
//     it('returns true when activate_new_account is true (no domain check)', async () => {
//       jest
//         .spyOn(service, 'getConfig')
//         .mockResolvedValueOnce({ activate_new_account: true })
//       const spy = jest.spyOn(accessControl, 'isEmailDomainAllowed')
// 
//       const result = await service.isActivateNewAllowed(
//         'microsoft',
//         email,
//         reqId,
//         userId
//       )
// 
//       expect(spy).not.toHaveBeenCalled()
//       expect(logger.info).not.toHaveBeenCalled()
//       expect(result).toBe(true)
//     })
// 
//     it('returns true when activate_new_account is missing or undefined', async () => {
//       jest.spyOn(service, 'getConfig').mockResolvedValueOnce({})
//       const spy = jest.spyOn(accessControl, 'isEmailDomainAllowed')
// 
//       const result = await service.isActivateNewAllowed(
//         'email',
//         email,
//         reqId,
//         userId
//       )
// 
//       expect(spy).not.toHaveBeenCalled()
//       expect(logger.info).not.toHaveBeenCalled()
//       expect(result).toBe(true)
//     })
// 
//     it('returns true when authConfig is null', async () => {
//       jest.spyOn(service, 'getConfig').mockResolvedValueOnce(null as any)
//       const spy = jest.spyOn(accessControl, 'isEmailDomainAllowed')
// 
//       const result = await service.isActivateNewAllowed(
//         'email',
//         email,
//         reqId,
//         userId
//       )
// 
//       expect(spy).not.toHaveBeenCalled()
//       expect(logger.info).not.toHaveBeenCalled()
//       expect(result).toBe(true)
//     })
// 
//     it('returns true and logs error when getConfig throws', async () => {
//       const err = new Error('boom')
//       jest.spyOn(service, 'getConfig').mockRejectedValueOnce(err)
// 
//       const result = await service.isActivateNewAllowed(
//         'microsoft',
//         email,
//         reqId,
//         userId
//       )
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error checking activation allowance for microsoft',
//         requestId: reqId,
//         userId,
//         error: err
//       })
//       expect(result).toBe(true)
//     })
//   })
// 
//   describe('validateRequestKeys', () => {
//     const requestId = 'test-req-id'
//     const userId = 'test-user-id'
// 
//     beforeEach(() => {
//       jest.clearAllMocks()
//     })
// 
//     it('should pass when request body has valid email config fields', async () => {
//       const body = {
//         active: false,
//         auto_login: true,
//         name: 'Email Config'
//       }
// 
//       await expect(
//         service.validateRequestKeys(body, 'email')
//       ).resolves.not.toThrow()
//     })
// 
//     it('should pass when request body has valid microsoft config fields', async () => {
//       const body = {
//         active: true,
//         auto_login: false,
//         name: 'Microsoft Config'
//       }
// 
//       await expect(
//         service.validateRequestKeys(body, 'microsoft')
//       ).resolves.not.toThrow()
//     })
// 
//     it('should throw ValidationError when request body has invalid fields', async () => {
//       const body = {
//         active: true,
//         unexpected: 'oops'
//       }
// 
//       await expect(service.validateRequestKeys(body, 'email')).rejects.toThrow(
//         ValidationError
//       )
// 
//       await expect(service.validateRequestKeys(body, 'email')).rejects.toThrow(
//         /Validation failed/
//       )
//     })
// 
//     it('should pass with empty body', async () => {
//       const body = {}
// 
//       await expect(
//         service.validateRequestKeys(body, 'microsoft')
//       ).resolves.not.toThrow()
//     })
// 
//     it('should throw ValidationError for unknown config type', async () => {
//       const body = {
//         name: 'Unknown'
//       }
// 
//       await expect(
//         service.validateRequestKeys(body, 'unknown')
//       ).rejects.toThrow(ValidationError)
// 
//       await expect(
//         service.validateRequestKeys(body, 'unknown')
//       ).rejects.toThrow(/Unknown config type: unknown/)
//     })
//   })
// })
