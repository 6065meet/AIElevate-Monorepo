// import {
//   NotFoundError,
//   ValidationError
// } from '@/library-common-resources/errors/exceptions'
// import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
// import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
// import { logger } from '../../lib/logger'
// import {
//   extractAndValidateUrl,
//   findMissingOrganizationIds,
//   formatUptime,
//   kpiOrganizationIdsValidation,
//   updateAuthTypes,
//   updateLastLogin,
//   validateBoolean,
//   validateCreateOrganization,
//   validateDate,
//   validateDateRange,
//   validateDocIds,
//   validateExistingConnectionId,
//   validateOrganizationUpdate,
//   validateOrgId,
//   validateSecurityConfig,
//   validateTestConnectionData,
//   validateUpdateDocuments
// } from '../../lib/routes-helper-functions'
// import { DataService } from '../../services/DataService'
// import { OrganizationService } from '../../services/OrganizationService'
// import { UserService } from '../../services/UserService'
// import type { SecuritySettingsResponse } from '../../types/security'
// 
// describe('validateOrgId', () => {
//   afterEach(() => {
//     jest.restoreAllMocks()
//   })
// 
//   it('should return array of strings when input is array', async () => {
//     await expect(validateOrgId(['a', 'b', 3])).resolves.toEqual(['a', 'b', '3'])
//   })
// 
//   it('should throw error for non-array, non-falsy input', async () => {
//     await expect(validateOrgId('a,b,c' as unknown)).rejects.toThrow(
//       'org_ids must be an array'
//     )
//     await expect(validateOrgId(123 as unknown)).rejects.toThrow(
//       'org_ids must be an array'
//     )
//   })
// 
//   it('should call service and return orgIds when input is falsy', async () => {
//     const fakeDocs = { docs: [{ id: 'one' }, { id: 'two' }] }
//     const spy = jest
//       .spyOn(OrganizationService.prototype, 'getOrganizationList')
//       .mockResolvedValueOnce(fakeDocs as any)
// 
//     const result = await validateOrgId(undefined)
//     expect(spy).toHaveBeenCalledWith()
//     expect(result).toEqual(['one', 'two'])
//   })
// 
//   it('should call service and return orgIds when input is an empty array', async () => {
//     const fakeDocs = { docs: [{ id: 'three' }, { id: 'four' }] }
//     const spy = jest
//       .spyOn(OrganizationService.prototype, 'getOrganizationList')
//       .mockResolvedValueOnce(fakeDocs as any)
// 
//     const result = await validateOrgId([])
//     expect(spy).toHaveBeenCalledWith()
//     expect(result).toEqual(['three', 'four'])
//   })
// })
// 
// describe('organization existence helpers', () => {
//   let searchSpy: jest.SpyInstance
// 
//   beforeEach(() => {
//     jest.restoreAllMocks()
//     searchSpy = jest.spyOn(DataService.prototype, 'searchDocuments')
//   })
// 
//   afterEach(() => {
//     jest.restoreAllMocks()
//   })
// 
//   describe('findMissingOrganizationIds', () => {
//     it('returns empty array and does not search when input empty', async () => {
//       const result = await findMissingOrganizationIds([])
//       expect(result).toEqual([])
//       expect(searchSpy).not.toHaveBeenCalled()
//     })
// 
//     it('returns missing ids when some not found', async () => {
//       searchSpy.mockResolvedValueOnce({
//         hits: { hits: [{ _id: 'org1' }, { _id: 'org2' }] }
//       })
//       const result = await findMissingOrganizationIds(['org1', 'org2', 'org3'])
//       expect(searchSpy).toHaveBeenCalledTimes(1)
//       expect(result).toEqual(['org3'])
//     })
// 
//     it('de-dupes for search size but preserves behavior', async () => {
//       searchSpy.mockResolvedValueOnce({ hits: { hits: [{ _id: 'org1' }] } })
//       const result = await findMissingOrganizationIds(['org1', 'org1'])
//       expect(searchSpy).toHaveBeenCalledWith(
//         expect.any(String),
//         expect.objectContaining({ size: 1 })
//       )
//       expect(result).toEqual([])
//     })
//   })
// 
//   describe('kpiOrganizationIdsValidation', () => {
//     it('returns provided ids when all exist', async () => {
//       searchSpy.mockResolvedValueOnce({
//         hits: { hits: [{ _id: 'a' }, { _id: 'b' }] }
//       })
//       const result = await kpiOrganizationIdsValidation(['a', 'b'])
//       expect(result).toEqual(['a', 'b'])
//     })
// 
//     it('throws NotFoundError when any id missing', async () => {
//       searchSpy.mockResolvedValueOnce({ hits: { hits: [{ _id: 'a' }] } })
//       await expect(
//         kpiOrganizationIdsValidation(['a', 'c'])
//       ).rejects.toBeInstanceOf(NotFoundError)
//     })
// 
//     it('preserves duplicates in returned validated list while searching unique set', async () => {
//       searchSpy.mockResolvedValueOnce({ hits: { hits: [{ _id: 'dup' }] } })
//       const result = await kpiOrganizationIdsValidation(['dup', 'dup'])
//       expect(result).toEqual(['dup', 'dup'])
//       expect(searchSpy).toHaveBeenCalledWith(
//         expect.any(String),
//         expect.objectContaining({ size: 1 })
//       )
//     })
//   })
// })
// 
// describe('validateDate', () => {
//   it('should return undefined for null or undefined input', () => {
//     expect(validateDate(null)).toBeUndefined()
//     expect(validateDate(undefined)).toBeUndefined()
//   })
// 
//   it('should return undefined for blank or whitespace-only strings', () => {
//     expect(validateDate('')).toBeUndefined()
//     expect(validateDate('   ')).toBeUndefined()
//   })
// 
//   it('should parse a valid ISO date string (with or without surrounding whitespace)', () => {
//     const date1 = validateDate('2025-04-15')
//     expect(date1).toBeInstanceOf(Date)
//     expect(date1?.toISOString().slice(0, 10)).toBe('2025-04-15')
// 
//     const date2 = validateDate(' 2025-06-01 ')
//     expect(date2).toBeInstanceOf(Date)
//     expect(date2?.toISOString().slice(0, 10)).toBe('2025-06-01')
//   })
// 
//   it('should throw if format is incorrect', () => {
//     expect(() => validateDate('15-04-2025')).toThrow(
//       'Date must be in YYYY‑MM‑DD format'
//     )
//     expect(() => validateDate('2025/04/15')).toThrow(
//       'Date must be in YYYY‑MM‑DD format'
//     )
//   })
// 
//   it('should throw if date is not a real calendar date', () => {
//     expect(() => validateDate('2025-02-30')).toThrow(
//       'Date is not a valid calendar date'
//     )
//     expect(() => validateDate('2021-02-29')).toThrow(
//       'Date is not a valid calendar date'
//     )
//   })
// })
// 
// describe('validateDateRange', () => {
//   beforeAll(() => {
//     jest.useFakeTimers()
//     jest.setSystemTime(new Date('2025-05-01T12:00:00Z'))
//   })
//   afterAll(() => {
//     jest.useRealTimers()
//   })
// 
//   it('defaults to last 30 days when no dates provided', () => {
//     const [start, end] = validateDateRange()
//     expect(start.toISOString().slice(0, 10)).toBe('2025-04-01')
//     expect(start.getUTCHours()).toBe(0)
//     expect(start.getUTCMinutes()).toBe(0)
//     expect(start.getUTCSeconds()).toBe(0)
// 
//     expect(end.getUTCHours()).toBe(23)
//     expect(end.getUTCMinutes()).toBe(59)
//     expect(end.getUTCSeconds()).toBe(59)
//   })
// 
//   it('should not throw when both dates are undefined', () => {
//     expect(() => validateDateRange(undefined, undefined)).not.toThrow()
//   })
// 
//   it('should not throw when start_date is provided and end_date is undefined (defaults to now)', () => {
//     expect(() =>
//       validateDateRange(new Date('2025-04-01'), undefined)
//     ).not.toThrow()
//   })
// 
//   it('should not throw when both dates are valid and start_date ≤ end_date', () => {
//     const start = new Date('2025-04-01')
//     const end = new Date('2025-04-02')
//     expect(() => validateDateRange(start, end)).not.toThrow()
//   })
// 
//   it('should throw if start_date is after end_date', () => {
//     const start = new Date('2025-04-03')
//     const end = new Date('2025-04-02')
//     expect(() => validateDateRange(start, end)).toThrow(
//       'start_date cannot be after end_date'
//     )
//   })
// 
//   it('should throw if end_date is provided without start_date', () => {
//     const end = new Date('2025-04-02')
//     expect(() => validateDateRange(undefined, end)).toThrow(
//       'end_date provided without start_date'
//     )
//   })
// 
//   it('should throw if only start_date is provided but start_date > now', () => {
//     const future = new Date('2025-06-01T00:00:00Z')
//     expect(() => validateDateRange(future, undefined)).toThrow(
//       'start_date cannot be after end_date'
//     )
//   })
// })
// 
// describe('updateLastLogin', () => {
//   const email = 'user@example.com'
//   let createSpy: jest.SpyInstance
//   let infoSpy: jest.SpyInstance
//   let errorSpy: jest.SpyInstance
// 
//   beforeEach(() => {
//     jest.restoreAllMocks()
//     createSpy = jest
//       .spyOn(DataService.prototype, 'create_update_Document')
//       .mockResolvedValue(undefined)
//     infoSpy = jest.spyOn(logger, 'info').mockImplementation(() => {})
//     errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => {})
//   })
// 
//   it('successfully updates and logs info', async () => {
//     await expect(updateLastLogin(email)).resolves.toBeUndefined()
//     expect(createSpy).toHaveBeenCalledWith(
//       'users',
//       email,
//       expect.objectContaining({
//         user: { lastSignIn: expect.any(String) }
//       })
//     )
//     expect(infoSpy).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: `Updated last login for user ${email}`,
//         metadata: { lastSignIn: expect.any(String) }
//       })
//     )
//     expect(errorSpy).not.toHaveBeenCalled()
//   })
// 
//   it('logs error and throws ValidationError on failure', async () => {
//     createSpy.mockRejectedValueOnce(new Error('db down'))
//     await expect(updateLastLogin(email)).rejects.toBeInstanceOf(ValidationError)
//     expect(errorSpy).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: 'Failed to update last login',
//         metadata: { email, error: 'db down' }
//       })
//     )
//   })
// 
//   it('logs error and uses String(error) when rejection is a non-Error', async () => {
//     createSpy.mockRejectedValueOnce('network failure')
//     await expect(updateLastLogin(email)).rejects.toBeInstanceOf(ValidationError)
//     expect(errorSpy).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: 'Failed to update last login',
//         metadata: {
//           email,
//           error: 'network failure'
//         }
//       })
//     )
//   })
// })
// 
// describe('updateAuthTypes', () => {
//   const email = 'user@example.com'
//   const authType = 'MICROSOFT'
//   let getSpy: jest.SpyInstance
//   let createSpy: jest.SpyInstance
//   let infoSpy: jest.SpyInstance
//   let errorSpy: jest.SpyInstance
// 
//   beforeEach(() => {
//     jest.restoreAllMocks()
//     getSpy = jest
//       .spyOn(DataService.prototype, 'getDocument')
//       .mockResolvedValue({ properties: { user: { authTypes: ['MAGICLINK'] } } })
//     createSpy = jest
//       .spyOn(DataService.prototype, 'create_update_Document')
//       .mockResolvedValue(undefined)
//     infoSpy = jest.spyOn(logger, 'info').mockImplementation(() => {})
//     errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => {})
//   })
// 
//   it('does nothing and logs info when authType already present', async () => {
//     await expect(updateAuthTypes('MAGICLINK', email)).resolves.toBeUndefined()
//     expect(getSpy).toHaveBeenCalledWith('users', email)
//     expect(createSpy).not.toHaveBeenCalled()
//     expect(infoSpy).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: `User ${email} already has auth type MAGICLINK`,
//         metadata: { currentAuthTypes: ['MAGICLINK'] }
//       })
//     )
//     expect(errorSpy).not.toHaveBeenCalled()
//   })
// 
//   it('appends new authType, persists, and logs info', async () => {
//     await expect(updateAuthTypes(authType, email)).resolves.toBeUndefined()
//     expect(getSpy).toHaveBeenCalledWith('users', email)
//     expect(createSpy).toHaveBeenCalledWith('users', email, {
//       user: { authTypes: ['MAGICLINK', authType] }
//     })
//     expect(infoSpy).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: `Updated auth types for user ${email}`,
//         metadata: { authTypes: ['MAGICLINK', authType] }
//       })
//     )
//     expect(errorSpy).not.toHaveBeenCalled()
//   })
// 
//   it('logs error and throws ValidationError when getDocument fails', async () => {
//     getSpy.mockRejectedValueOnce(new Error('get fail'))
//     await expect(updateAuthTypes(authType, email)).rejects.toBeInstanceOf(
//       ValidationError
//     )
//     expect(errorSpy).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: 'Failed to update auth types',
//         metadata: { email, error: 'get fail' }
//       })
//     )
//   })
// 
//   it('logs error and throws ValidationError when create_update_Document fails', async () => {
//     createSpy.mockRejectedValueOnce(new Error('create fail'))
//     await expect(updateAuthTypes(authType, email)).rejects.toBeInstanceOf(
//       ValidationError
//     )
//     expect(errorSpy).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: 'Failed to update auth types',
//         metadata: { email, error: 'create fail' }
//       })
//     )
//   })
// 
//   it('logs error and uses String(error) when getDocument rejects with non-Error', async () => {
//     getSpy.mockRejectedValueOnce('fetch failed')
//     await expect(updateAuthTypes(authType, email)).rejects.toBeInstanceOf(
//       ValidationError
//     )
//     expect(errorSpy).toHaveBeenCalledWith(
//       expect.objectContaining({
//         message: 'Failed to update auth types',
//         metadata: {
//           email,
//           error: 'fetch failed'
//         }
//       })
//     )
//   })
// 
//   it('logs error and uses String(error) when create_update_Document rejects with non-Error', async () => {
//     getSpy.mockResolvedValueOnce({ properties: { user: { authTypes: [] } } })
//     createSpy.mockRejectedValueOnce('write failed')
//     await expect(updateAuthTypes(authType, email)).rejects.toBeInstanceOf(
//       ValidationError
//     )
//     expect(errorSpy).toHaveBeenCalled()
//   })
// 
//   // Defensive tests for malformed authTypes data
//   describe('defensive authTypes handling', () => {
//     it('handles null authTypes by creating empty array and adding new authType', async () => {
//       getSpy.mockResolvedValueOnce({
//         properties: { user: { authTypes: null } }
//       })
// 
//       await expect(updateAuthTypes(authType, email)).resolves.toBeUndefined()
//       expect(getSpy).toHaveBeenCalledWith('users', email)
//       expect(createSpy).toHaveBeenCalledWith('users', email, {
//         user: { authTypes: [authType] }
//       })
//       expect(infoSpy).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: `Updated auth types for user ${email}`,
//           metadata: { authTypes: [authType] }
//         })
//       )
//     })
// 
//     it('handles undefined authTypes by creating empty array and adding new authType', async () => {
//       getSpy.mockResolvedValueOnce({
//         properties: { user: { authTypes: undefined } }
//       })
// 
//       await expect(updateAuthTypes(authType, email)).resolves.toBeUndefined()
//       expect(createSpy).toHaveBeenCalledWith('users', email, {
//         user: { authTypes: [authType] }
//       })
//     })
// 
//     it('handles missing authTypes property by creating empty array and adding new authType', async () => {
//       getSpy.mockResolvedValueOnce({
//         properties: { user: {} }
//       })
// 
//       await expect(updateAuthTypes(authType, email)).resolves.toBeUndefined()
//       expect(createSpy).toHaveBeenCalledWith('users', email, {
//         user: { authTypes: [authType] }
//       })
//     })
// 
//     it('handles non-array authTypes by creating empty array and adding new authType', async () => {
//       getSpy.mockResolvedValueOnce({
//         properties: { user: { authTypes: 'invalid-string' } }
//       })
// 
//       await expect(updateAuthTypes(authType, email)).resolves.toBeUndefined()
//       expect(createSpy).toHaveBeenCalledWith('users', email, {
//         user: { authTypes: [authType] }
//       })
//     })
// 
//     it('handles malformed user object structure by creating empty array and adding new authType', async () => {
//       getSpy.mockResolvedValueOnce({
//         properties: {}
//       })
// 
//       await expect(updateAuthTypes(authType, email)).resolves.toBeUndefined()
//       expect(createSpy).toHaveBeenCalledWith('users', email, {
//         user: { authTypes: [authType] }
//       })
//     })
// 
//     it('handles missing properties by creating empty array and adding new authType', async () => {
//       getSpy.mockResolvedValueOnce({})
// 
//       await expect(updateAuthTypes(authType, email)).resolves.toBeUndefined()
//       expect(createSpy).toHaveBeenCalledWith('users', email, {
//         user: { authTypes: [authType] }
//       })
//     })
// 
//     it('handles null authTypes with existing authType - should not duplicate', async () => {
//       getSpy.mockResolvedValueOnce({
//         properties: { user: { authTypes: null } }
//       })
// 
//       await expect(updateAuthTypes(authType, email)).resolves.toBeUndefined()
//       expect(createSpy).toHaveBeenCalledWith('users', email, {
//         user: { authTypes: [authType] }
//       })
// 
//       // Reset and test that it detects the authType already exists
//       getSpy.mockResolvedValueOnce({
//         properties: { user: { authTypes: [authType] } }
//       })
//       createSpy.mockClear()
//       infoSpy.mockClear()
// 
//       await expect(updateAuthTypes(authType, email)).resolves.toBeUndefined()
//       expect(createSpy).not.toHaveBeenCalled()
//       expect(infoSpy).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: `User ${email} already has auth type ${authType}`,
//           metadata: { currentAuthTypes: [authType] }
//         })
//       )
//     })
//   })
// })
// 
// describe('validateUpdateDocuments', () => {
//   afterEach(() => {
//     jest.restoreAllMocks()
//   })
// 
//   it('should format valid input into DocumentUpdateArray for existing users', async () => {
//     const input = {
//       emails: ['user@example.com'],
//       properties: { active: true }
//     }
// 
//     // Mock UserService to return a user (indicating user exists)
//     const userSpy = jest
//       .spyOn(UserService.prototype, 'find')
//       .mockResolvedValue({
//         user: {
//           name: 'Test User',
//           email: 'user@example.com',
//           active: true,
//           roles: [] as any,
//           groups: [],
//           createdAt: '2024-01-01',
//           lastSignIn: undefined,
//           authTypes: [] as any
//         }
//       })
// 
//     const result = await validateUpdateDocuments(input)
// 
//     expect(userSpy).toHaveBeenCalledWith('user@example.com')
//     expect(result).toEqual([
//       {
//         _id: 'user@example.com',
//         body: { user: { active: true } }
//       }
//     ])
//   })
// 
//   it('should filter out non-existent users', async () => {
//     const input = {
//       emails: ['existing@example.com', 'nonexistent@example.com'],
//       properties: { active: true }
//     }
// 
//     // Mock UserService to return user for first email, null for second
//     const userSpy = jest
//       .spyOn(UserService.prototype, 'find')
//       .mockImplementation((email: string) => {
//         if (email === 'existing@example.com') {
//           return Promise.resolve({
//             user: {
//               name: 'Test User',
//               email: 'existing@example.com',
//               active: true,
//               roles: [] as any,
//               groups: [],
//               createdAt: '2024-01-01',
//               lastSignIn: undefined,
//               authTypes: [] as any
//             }
//           })
//         }
//         return Promise.resolve(null)
//       })
// 
//     const result = await validateUpdateDocuments(input)
// 
//     expect(userSpy).toHaveBeenCalledTimes(2)
//     expect(result).toEqual([
//       {
//         _id: 'existing@example.com',
//         body: { user: { active: true } }
//       }
//     ])
//   })
// 
//   it('should throw on invalid input structure', async () => {
//     await expect(validateUpdateDocuments(null)).rejects.toThrow(
//       'Invalid input format'
//     )
//     await expect(validateUpdateDocuments({})).rejects.toThrow(
//       'Invalid input format'
//     )
//     await expect(validateUpdateDocuments({ emails: [] })).rejects.toThrow(
//       'Invalid input format'
//     )
//     await expect(
//       validateUpdateDocuments({ emails: [], properties: null })
//     ).rejects.toThrow('Invalid input format')
//   })
// 
//   it('should filter out invalid emails', async () => {
//     const input = {
//       emails: ['valid@example.com', 'bad-email'],
//       properties: { active: false }
//     }
// 
//     // Mock UserService to return user for valid email
//     const userSpy = jest
//       .spyOn(UserService.prototype, 'find')
//       .mockResolvedValue({
//         user: {
//           name: 'Test User',
//           email: 'valid@example.com',
//           active: true,
//           roles: [] as any,
//           groups: [],
//           createdAt: '2024-01-01',
//           lastSignIn: undefined,
//           authTypes: [] as any
//         }
//       })
// 
//     const result = await validateUpdateDocuments(input)
// 
//     // Should only call UserService for valid email
//     expect(userSpy).toHaveBeenCalledTimes(1)
//     expect(userSpy).toHaveBeenCalledWith('valid@example.com')
//     expect(result).toEqual([
//       {
//         _id: 'valid@example.com',
//         body: { user: { active: false } }
//       }
//     ])
//   })
// })
// 
// describe('validateDocIds', () => {
//   it('should format valid input into DocIdsPayload', () => {
//     const input = {
//       emails: ['user@example.com']
//     }
//     const result = validateDocIds(input)
//     expect(result).toEqual({ doc_ids: ['user@example.com'] })
//   })
// 
//   it('should throw on invalid input format', () => {
//     expect(() => validateDocIds(null)).toThrow(
//       'Invalid input format: expected { emails: string[] }'
//     )
//     expect(() => validateDocIds({})).toThrow(
//       'Invalid input format: expected { emails: string[] }'
//     )
//   })
// 
//   it('should throw if an email is invalid', () => {
//     const input = {
//       emails: ['invalid-email']
//     }
//     expect(() => validateDocIds(input)).toThrow(
//       'Invalid email format: invalid-email'
//     )
//   })
// })
// 
// describe('extractAndValidateUrl', () => {
//   it('should return the URL if it is a valid string', () => {
//     const body = { url: 'https://example.com' }
//     const result = extractAndValidateUrl(body)
//     expect(result).toBe('https://example.com')
//   })
// 
//   it('should throw ValidationError if url is missing', () => {
//     const body = {}
//     expect(() => extractAndValidateUrl(body as any)).toThrow(ValidationError)
//     expect(() => extractAndValidateUrl(body as any)).toThrow('URL is required')
//   })
// 
//   it('should throw ValidationError if url is not a string', () => {
//     const body = { url: 12345 }
//     expect(() => extractAndValidateUrl(body as any)).toThrow(ValidationError)
//     expect(() => extractAndValidateUrl(body as any)).toThrow('URL is required')
//   })
// 
//   it('should throw ValidationError if body is null or undefined', () => {
//     expect(() => extractAndValidateUrl(undefined as any)).toThrow(
//       ValidationError
//     )
//     expect(() => extractAndValidateUrl(null as any)).toThrow(ValidationError)
//   })
// })
// describe('formatUptime', () => {
//   it('returns a string in the format h m s / m s / s depending on uptime', () => {
//     jest.spyOn(process, 'uptime').mockReturnValueOnce(3665) // 1h 1m 5s
//     expect(formatUptime()).toBe('1h 1m 5s')
// 
//     jest.spyOn(process, 'uptime').mockReturnValueOnce(125) // 2m 5s
//     expect(formatUptime()).toBe('2m 5s')
// 
//     jest.spyOn(process, 'uptime').mockReturnValueOnce(7) // 7s
//     expect(formatUptime()).toBe('7s')
//   })
// })
// 
// describe('validateSecurityConfig', () => {
//   const validTimestamp = new Date().toISOString()
// 
//   const baseConfig: SecuritySettingsResponse = {
//     domainSettings: {
//       active: true,
//       domains: [
//         {
//           domain: 'example.com',
//           description: 'Test domain',
//           createdAt: validTimestamp
//         }
//       ]
//     },
//     ipSettings: {
//       active: false,
//       ips: [
//         {
//           ip: '127.0.0.1',
//           description: 'Localhost',
//           createdAt: validTimestamp
//         }
//       ]
//     }
//   }
// 
//   it('returns config when domains and ips are valid', () => {
//     const result = validateSecurityConfig(baseConfig)
//     expect(result).toEqual(baseConfig)
//   })
// 
//   it('throws if domainSettings.active is not a boolean', () => {
//     const config = {
//       ...baseConfig,
//       domainSettings: {
//         ...baseConfig.domainSettings,
//         active: 'yes' as any
//       }
//     }
// 
//     expect(() => validateSecurityConfig(config)).toThrow(ValidationError)
//     expect(() => validateSecurityConfig(config)).toThrow(
//       '`domainSettings.active` must be a boolean.'
//     )
//   })
// 
//   it('throws if ipSettings.active is not a boolean', () => {
//     const config = {
//       ...baseConfig,
//       ipSettings: {
//         ...baseConfig.ipSettings,
//         active: 1 as any
//       }
//     }
// 
//     expect(() => validateSecurityConfig(config)).toThrow(ValidationError)
//     expect(() => validateSecurityConfig(config)).toThrow(
//       '`ipSettings.active` must be a boolean.'
//     )
//   })
// 
//   it('throws if domains is not an array', () => {
//     const config = {
//       ...baseConfig,
//       domainSettings: { ...baseConfig.domainSettings, domains: null as any }
//     }
// 
//     expect(() => validateSecurityConfig(config)).toThrow(ValidationError)
//     expect(() => validateSecurityConfig(config)).toThrow(
//       '`domains` must be an array.'
//     )
//   })
// 
//   it('throws if any domain entry is invalid', () => {
//     const config = {
//       ...baseConfig,
//       domainSettings: {
//         ...baseConfig.domainSettings,
//         domains: [{ host: 'bad.com' }] as any
//       }
//     }
// 
//     expect(() => validateSecurityConfig(config)).toThrow(ValidationError)
//     expect(() => validateSecurityConfig(config)).toThrow(
//       /Each domain entry must be an object with string fields/
//     )
//   })
// 
//   it('throws if ips is not an array', () => {
//     const config = {
//       ...baseConfig,
//       ipSettings: { ...baseConfig.ipSettings, ips: undefined as any }
//     }
// 
//     expect(() => validateSecurityConfig(config)).toThrow(ValidationError)
//     expect(() => validateSecurityConfig(config)).toThrow(
//       '`ips` must be an array.'
//     )
//   })
// 
//   it('throws if any ip entry is invalid', () => {
//     const config = {
//       ...baseConfig,
//       ipSettings: {
//         ...baseConfig.ipSettings,
//         ips: [{ ip: '127.0.0.1' }] as any
//       }
//     }
// 
//     expect(() => validateSecurityConfig(config)).toThrow(ValidationError)
//     expect(() => validateSecurityConfig(config)).toThrow(
//       /Each IP entry must be an object with string fields/
//     )
//   })
// })
// 
// describe('validateCreateOrganization', () => {
//   const mockDataService = {
//     searchDocuments: jest.fn()
//   }
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//     // Mock the DataService instance
//     jest
//       .spyOn(DataService.prototype, 'searchDocuments')
//       .mockImplementation(mockDataService.searchDocuments)
//   })
// 
//   afterEach(() => {
//     jest.restoreAllMocks()
//   })
// 
//   describe('input validation', () => {
//     it('should throw ValidationError when request body is null', async () => {
//       await expect(validateCreateOrganization(null)).rejects.toThrow(
//         new ValidationError('Request body is required and must be an object.')
//       )
//     })
// 
//     it('should throw ValidationError when request body is undefined', async () => {
//       await expect(validateCreateOrganization(undefined)).rejects.toThrow(
//         new ValidationError('Request body is required and must be an object.')
//       )
//     })
// 
//     it('should throw ValidationError when request body is not an object', async () => {
//       await expect(validateCreateOrganization('invalid')).rejects.toThrow(
//         new ValidationError('Request body is required and must be an object.')
//       )
//     })
//   })
// 
//   describe('duplicate name checking', () => {
//     const validOrganizationData: OrganizationDomain.OrganizationCreateRequest =
//       {
//         name: 'Test Organization',
//         description: 'Test Description',
//         connection: {
//           name: 'Test Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '02:00:00',
//           config: {
//             host: 'db.test.com',
//             port: 5432,
//             user: 'testuser',
//             password: 'testpass',
//             database: 'testdb'
//           }
//         },
//         ehr_vendor_id: '1',
//         administrators: ['admin@test.com']
//       }
// 
//     it('should throw ValidationError when organization name already exists (exact match)', async () => {
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: {
//           hits: [{ _id: 'existing-org' }]
//         }
//       })
// 
//       await expect(
//         validateCreateOrganization(validOrganizationData)
//       ).rejects.toThrow(
//         new ValidationError(
//           'An organization with the name Test Organization already exists.'
//         )
//       )
// 
//       expect(mockDataService.searchDocuments).toHaveBeenCalledWith(
//         expect.any(String), // appConfig.indices.organization
//         {
//           query: {
//             bool: {
//               must: [
//                 {
//                   term: {
//                     name: 'test organization'
//                   }
//                 }
//               ],
//               must_not: []
//             }
//           },
//           size: 1
//         }
//       )
//     })
// 
//     it('should throw ValidationError when organization name already exists (case insensitive)', async () => {
//       const orgDataWithDifferentCase = {
//         ...validOrganizationData,
//         name: 'test organization' // lowercase version
//       }
// 
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: {
//           hits: [{ _id: 'existing-org' }]
//         }
//       })
// 
//       await expect(
//         validateCreateOrganization(orgDataWithDifferentCase)
//       ).rejects.toThrow(
//         new ValidationError(
//           'An organization with the name test organization already exists.'
//         )
//       )
// 
//       expect(mockDataService.searchDocuments).toHaveBeenCalledWith(
//         expect.any(String),
//         {
//           query: {
//             bool: {
//               must: [
//                 {
//                   term: {
//                     name: 'test organization'
//                   }
//                 }
//               ],
//               must_not: []
//             }
//           },
//           size: 1
//         }
//       )
//     })
// 
//     it('should throw ValidationError when organization name already exists (mixed case)', async () => {
//       const orgDataWithMixedCase = {
//         ...validOrganizationData,
//         name: 'TeSt OrGaNiZaTiOn' // mixed case version
//       }
// 
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: {
//           hits: [{ _id: 'existing-org' }]
//         }
//       })
// 
//       await expect(
//         validateCreateOrganization(orgDataWithMixedCase)
//       ).rejects.toThrow(
//         new ValidationError(
//           'An organization with the name TeSt OrGaNiZaTiOn already exists.'
//         )
//       )
//     })
// 
//     it('should pass validation when no duplicate organization name found', async () => {
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: {
//           hits: [] // No existing organizations
//         }
//       })
// 
//       // Mock admin users query for administrator validation
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: {
//           hits: [{ _source: { user: { email: 'admin@test.com' } } }]
//         }
//       })
// 
//       const result = await validateCreateOrganization(validOrganizationData)
// 
//       expect(result).toEqual(validOrganizationData)
//       expect(mockDataService.searchDocuments).toHaveBeenCalledTimes(2)
//     })
// 
//     it('should pass validation when search result is empty', async () => {
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: {
//           hits: []
//         }
//       })
// 
//       // Mock admin users query for administrator validation
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: {
//           hits: [{ _source: { user: { email: 'admin@test.com' } } }]
//         }
//       })
// 
//       const result = await validateCreateOrganization(validOrganizationData)
// 
//       expect(result).toEqual(validOrganizationData)
//     })
// 
//     it('should pass validation when search result has no hits property', async () => {
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         // Missing hits property
//       })
// 
//       // Mock admin users query for administrator validation
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: {
//           hits: [{ _source: { user: { email: 'admin@test.com' } } }]
//         }
//       })
// 
//       const result = await validateCreateOrganization(validOrganizationData)
// 
//       expect(result).toEqual(validOrganizationData)
//     })
// 
//     it('should pass validation when search result is null', async () => {
//       mockDataService.searchDocuments.mockResolvedValueOnce(null)
// 
//       // Mock admin users query for administrator validation
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: {
//           hits: [{ _source: { user: { email: 'admin@test.com' } } }]
//         }
//       })
// 
//       const result = await validateCreateOrganization(validOrganizationData)
// 
//       expect(result).toEqual(validOrganizationData)
//     })
//   })
// 
//   describe('service error handling', () => {
//     const validOrganizationData: OrganizationDomain.OrganizationCreateRequest =
//       {
//         name: 'Test Organization',
//         description: 'Test Description',
//         connection: {
//           name: 'Test Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '02:00:00',
//           config: {
//             host: 'db.test.com',
//             port: 5432,
//             user: 'testuser',
//             password: 'testpass',
//             database: 'testdb'
//           }
//         },
//         ehr_vendor_id: '1',
//         administrators: ['admin@test.com']
//       }
// 
//     it('should re-throw ValidationError when DataService throws ValidationError', async () => {
//       const validationError = new ValidationError('Custom validation error')
//       mockDataService.searchDocuments.mockRejectedValueOnce(validationError)
// 
//       await expect(
//         validateCreateOrganization(validOrganizationData)
//       ).rejects.toThrow(validationError)
// 
//       // No logging should occur for ValidationError from helper functions
//     })
// 
//     it('should re-throw generic Error when DataService throws generic Error', async () => {
//       const genericError = new Error('Database connection failed')
//       mockDataService.searchDocuments.mockRejectedValueOnce(genericError)
// 
//       const loggerSpy = jest.spyOn(logger, 'error').mockImplementation(() => {})
// 
//       await expect(
//         validateCreateOrganization(validOrganizationData)
//       ).rejects.toThrow(genericError)
// 
//       expect(loggerSpy).toHaveBeenCalledWith({
//         message: 'Failed to perform validation during create organization',
//         metadata: {
//           organizationName: 'Test Organization',
//           error: 'Database connection failed'
//         }
//       })
// 
//       loggerSpy.mockRestore()
//     })
// 
//     it('should handle non-Error objects thrown by DataService', async () => {
//       const nonErrorObject = 'String error'
//       mockDataService.searchDocuments.mockRejectedValueOnce(nonErrorObject)
// 
//       const loggerSpy = jest.spyOn(logger, 'error').mockImplementation(() => {})
// 
//       await expect(
//         validateCreateOrganization(validOrganizationData)
//       ).rejects.toBe(nonErrorObject)
// 
//       expect(loggerSpy).toHaveBeenCalledWith({
//         message: 'Failed to perform validation during create organization',
//         metadata: {
//           organizationName: 'Test Organization',
//           error: 'Unknown error'
//         }
//       })
// 
//       loggerSpy.mockRestore()
//     })
// 
//     it('should log error with unknown error message when error is not an Error instance', async () => {
//       mockDataService.searchDocuments.mockRejectedValueOnce({
//         custom: 'object'
//       })
// 
//       const loggerSpy = jest.spyOn(logger, 'error').mockImplementation(() => {})
// 
//       await expect(
//         validateCreateOrganization(validOrganizationData)
//       ).rejects.toEqual({ custom: 'object' })
// 
//       expect(loggerSpy).toHaveBeenCalledWith({
//         message: 'Failed to perform validation during create organization',
//         metadata: {
//           organizationName: 'Test Organization',
//           error: 'Unknown error'
//         }
//       })
// 
//       loggerSpy.mockRestore()
//     })
//   })
// 
//   describe('various organization data structures', () => {
//     it('should validate Epic connection organization successfully', async () => {
//       const epicOrgData: OrganizationDomain.OrganizationCreateRequest = {
//         name: 'Epic Hospital',
//         description: 'Hospital using Epic',
//         connection: {
//           name: 'Epic Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '06:00:00',
//           config: {
//             host: 'epic.hospital.com',
//             port: 5432,
//             user: 'epicuser',
//             password: 'epicpass',
//             database: 'epic_db'
//           }
//         },
//         ehr_vendor_id: '1',
//         administrators: ['admin1@example.com', 'admin2@example.com']
//       }
// 
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: { hits: [] }
//       })
// 
//       // Mock admin users query for administrator validation
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: {
//           hits: [
//             { _source: { user: { email: 'admin1@example.com' } } },
//             { _source: { user: { email: 'admin2@example.com' } } }
//           ]
//         }
//       })
// 
//       const result = await validateCreateOrganization(epicOrgData)
// 
//       expect(result).toEqual(epicOrgData)
//     })
// 
//     it('should validate NextGen connection organization successfully', async () => {
//       const nextGenOrgData: OrganizationDomain.OrganizationCreateRequest = {
//         name: 'NextGen Clinic',
//         description: 'Clinic using NextGen',
//         connection: {
//           name: 'NextGen Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '08:00:00',
//           config: {
//             host: 'nextgen.clinic.com',
//             port: 5432,
//             user: 'nextgen-user',
//             password: 'nextgen-pass',
//             database: 'nextgen_db'
//           }
//         },
//         ehr_vendor_id: '2',
//         administrators: ['nextgen-admin@clinic.com']
//       }
// 
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: { hits: [] }
//       })
// 
//       // Mock admin users query for administrator validation
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: {
//           hits: [{ _source: { user: { email: 'nextgen-admin@clinic.com' } } }]
//         }
//       })
// 
//       const result = await validateCreateOrganization(nextGenOrgData)
// 
//       expect(result).toEqual(nextGenOrgData)
//     })
// 
//     it('should validate minimal organization data successfully', async () => {
//       const minimalOrgData = {
//         name: 'Minimal Org',
//         description: 'Basic organization',
//         connection: {
//           host: 'https://test.com',
//           apiKey: 'key',
//           apiSecret: 'secret'
//         },
//         ehr_vendor_id: '1'
//       }
// 
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: { hits: [] }
//       })
// 
//       const result = await validateCreateOrganization(minimalOrgData)
// 
//       expect(result).toEqual(minimalOrgData)
//     })
// 
//     it('should handle organization with special characters in name', async () => {
//       const specialCharOrgData = {
//         name: "St. Mary's Hospital & Clinic (Main Campus)",
//         description: 'Hospital with special characters',
//         connection: {
//           host: 'https://stmarys.com',
//           apiKey: 'key',
//           apiSecret: 'secret'
//         },
//         ehr_vendor_id: '1'
//       }
// 
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: { hits: [] }
//       })
// 
//       const result = await validateCreateOrganization(specialCharOrgData)
// 
//       expect(result).toEqual(specialCharOrgData)
// 
//       expect(mockDataService.searchDocuments).toHaveBeenCalledWith(
//         expect.any(String),
//         {
//           query: {
//             bool: {
//               must: [
//                 {
//                   term: {
//                     name: "st. mary's hospital & clinic (main campus)"
//                   }
//                 }
//               ],
//               must_not: []
//             }
//           },
//           size: 1
//         }
//       )
//     })
// 
//     it('should handle organization with undefined name gracefully', async () => {
//       const orgDataWithUndefinedName = {
//         name: undefined,
//         description: 'Org without name',
//         connection: {
//           host: 'https://test.com',
//           apiKey: 'key',
//           apiSecret: 'secret'
//         },
//         ehr_vendor_id: '1'
//       }
// 
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: { hits: [] }
//       })
// 
//       const result = await validateCreateOrganization(orgDataWithUndefinedName)
// 
//       expect(result).toEqual(orgDataWithUndefinedName)
// 
//       expect(mockDataService.searchDocuments).toHaveBeenCalledWith(
//         expect.any(String),
//         {
//           query: {
//             bool: {
//               must: [
//                 {
//                   term: {
//                     name: 'undefined'
//                   }
//                 }
//               ],
//               must_not: []
//             }
//           },
//           size: 1
//         }
//       )
//     })
//   })
// 
//   describe('edge cases and boundary conditions', () => {
//     it('should handle empty object as request body', async () => {
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: { hits: [] }
//       })
// 
//       const result = await validateCreateOrganization({})
// 
//       expect(result).toEqual({})
//     })
// 
//     it('should handle very long organization names', async () => {
//       const longName = 'A'.repeat(1000) // Very long name
//       const orgDataWithLongName = {
//         name: longName,
//         description: 'Org with very long name',
//         connection: {
//           host: 'https://test.com',
//           apiKey: 'key',
//           apiSecret: 'secret'
//         },
//         ehr_vendor_id: '1'
//       }
// 
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: { hits: [] }
//       })
// 
//       const result = await validateCreateOrganization(orgDataWithLongName)
// 
//       expect(result).toEqual(orgDataWithLongName)
//     })
// 
//     it('should handle organization name with only spaces', async () => {
//       const orgDataWithSpaceName = {
//         name: '   ',
//         description: 'Org with space name',
//         connection: {
//           host: 'https://test.com',
//           apiKey: 'key',
//           apiSecret: 'secret'
//         },
//         ehr_vendor_id: '1'
//       }
// 
//       mockDataService.searchDocuments.mockResolvedValueOnce({
//         hits: { hits: [] }
//       })
// 
//       const result = await validateCreateOrganization(orgDataWithSpaceName)
// 
//       expect(result).toEqual(orgDataWithSpaceName)
//     })
// 
//     it('should handle DataService returning malformed response', async () => {
//       const malformedResponse = {
//         hits: 'not an object' // Invalid structure
//       }
// 
//       mockDataService.searchDocuments.mockResolvedValueOnce(malformedResponse)
// 
//       const validOrganizationData = {
//         name: 'Test Org',
//         description: 'Test',
//         connection: {
//           host: 'https://test.com',
//           apiKey: 'key',
//           apiSecret: 'secret'
//         },
//         ehr_vendor_id: '1'
//       }
// 
//       const result = await validateCreateOrganization(validOrganizationData)
// 
//       expect(result).toEqual(validOrganizationData)
//     })
//   })
// })
// 
// describe('validateOrganizationUpdate', () => {
//   const mockSearchDocuments = jest.fn()
//   const orgId = 'org-123'
//   const baseOrgData = {
//     name: 'Test Org',
//     ehr_vendor_id: 'ehr-456',
//     administrators: ['alice', 'bob'],
//     connection_id: 'conn-123',
//     frequency: 'daily' as const,
//     time: '08:00:00'
//   }
// 
//   beforeEach(() => {
//     jest
//       .spyOn(DataService.prototype, 'searchDocuments')
//       .mockImplementation(mockSearchDocuments)
//     mockSearchDocuments.mockClear()
//   })
// 
//   afterEach(() => {
//     jest.restoreAllMocks()
//   })
// 
//   it('accepts minimal valid object', async () => {
//     // Mock the four sequential calls in validateOrganizationUpdate (since baseOrgData has a name):
//     // 1. Check organization ID exists
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: { total: { value: 1 } }
//     })
//     // 2. Check organization name uniqueness (no duplicates found)
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: { hits: [] }
//     })
//     // 3. Mock admin users query for administrator validation
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: {
//         hits: [
//           { _source: { user: { email: 'alice' } } },
//           { _source: { user: { email: 'bob' } } }
//         ]
//       }
//     })
// 
//     await expect(
//       validateOrganizationUpdate(orgId, baseOrgData)
//     ).resolves.toEqual(baseOrgData)
//   })
// 
//   it('accepts valid organization data with extra fields', async () => {
//     const data = {
//       ...baseOrgData,
//       description: 'Desc',
//       frequency: 'every 12 hours' as const,
//       time: '12:00:00'
//     }
//     // Mock the four sequential calls (since data has a name):
//     // 1. Check organization ID exists
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: { total: { value: 1 } }
//     })
//     // 2. Check organization name uniqueness (no duplicates found)
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: { hits: [] }
//     })
//     // 3. Mock admin users query for administrator validation
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: {
//         hits: [
//           { _source: { user: { email: 'alice' } } },
//           { _source: { user: { email: 'bob' } } }
//         ]
//       }
//     })
// 
//     await expect(validateOrganizationUpdate(orgId, data)).resolves.toEqual(data)
//   })
// 
//   it('accepts valid organization data with name and validates uniqueness', async () => {
//     const data = {
//       ...baseOrgData,
//       name: 'Updated Organization Name'
//     }
//     // Mock the four sequential calls when name is provided:
//     // 1. Check organization ID exists
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: { total: { value: 1 } }
//     })
//     // 2. Check organization name uniqueness (no duplicates found)
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: { hits: [] }
//     })
//     // 3. Mock admin users query for administrator validation
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: {
//         hits: [
//           { _source: { user: { email: 'alice' } } },
//           { _source: { user: { email: 'bob' } } }
//         ]
//       }
//     })
// 
//     await expect(validateOrganizationUpdate(orgId, data)).resolves.toEqual(data)
// 
//     // Verify organization name uniqueness check was called with exclusion
//     expect(mockSearchDocuments).toHaveBeenNthCalledWith(
//       2,
//       expect.any(String),
//       expect.objectContaining({
//         query: expect.objectContaining({
//           bool: expect.objectContaining({
//             must_not: [{ ids: { values: [orgId] } }]
//           })
//         })
//       })
//     )
//   })
// 
//   it('throws if organization name already exists', async () => {
//     const data = { ...baseOrgData, name: 'Existing Organization Name' }
//     // Mock the three sequential calls:
//     // 1. Check organization ID exists
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: { total: { value: 1 } }
//     })
//     // 2. Check organization name uniqueness (duplicate found)
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: { hits: [{ _id: 'other-org-id' }] }
//     })
// 
//     await expect(validateOrganizationUpdate(orgId, data)).rejects.toThrow(
//       new ValidationError(
//         'An organization with the name Existing Organization Name already exists.'
//       )
//     )
//   })
// 
//   it('throws if organization ID does not exist', async () => {
//     // Mock organization ID check to return no results
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: { total: { value: 0 } }
//     })
// 
//     await expect(
//       validateOrganizationUpdate(orgId, baseOrgData)
//     ).rejects.toThrow('An organization with the ID org-123 does not exist.')
//   })
// 
//   it('throws if administrators do not have admin role', async () => {
//     const data = { ...baseOrgData, administrators: ['alice', 'bob', 'charlie'] }
//     // Mock the four sequential calls (since data has a name):
//     // 1. Check organization ID exists
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: { total: { value: 1 } }
//     })
//     // 2. Check organization name uniqueness (no duplicates found)
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: { hits: [] }
//     })
//     // 3. Mock admin users query - only alice and bob have admin role
//     mockSearchDocuments.mockResolvedValueOnce({
//       hits: {
//         hits: [
//           { _source: { user: { email: 'alice' } } },
//           { _source: { user: { email: 'bob' } } }
//         ]
//       }
//     })
// 
//     await expect(validateOrganizationUpdate(orgId, data)).rejects.toThrow(
//       new ValidationError(
//         'The following administrators do not exist or do not have admin role: charlie'
//       )
//     )
//   })
// 
//   it('throws generic ValidationError when unexpected error occurs (non ValidationError/NotFoundError)', async () => {
//     // Force unexpected error after org existence check
//     mockSearchDocuments.mockRejectedValueOnce(new Error('network glitch'))
// 
//     await expect(
//       validateOrganizationUpdate(orgId, baseOrgData)
//     ).rejects.toThrow(
//       new ValidationError(
//         'Failed to perform validation during organization update'
//       )
//     )
//   })
// })
// 
// describe('validateBoolean', () => {
//   it('returns undefined for null or undefined', () => {
//     expect(validateBoolean('isActive', null)).toBeUndefined()
//     expect(validateBoolean('isActive', undefined)).toBeUndefined()
//   })
// 
//   it('returns true for "true" string', () => {
//     expect(validateBoolean('isActive', 'true')).toBe(true)
//     expect(validateBoolean('isActive', ' TRUE ')).toBe(true)
//   })
// 
//   it('returns true for "1"', () => {
//     expect(validateBoolean('isActive', '1')).toBe(true)
//     expect(validateBoolean('isActive', 1)).toBe(true)
//   })
// 
//   it('returns false for "false" string', () => {
//     expect(validateBoolean('isActive', 'false')).toBe(false)
//     expect(validateBoolean('isActive', ' FALSE ')).toBe(false)
//   })
// 
//   it('returns false for "0"', () => {
//     expect(validateBoolean('isActive', '0')).toBe(false)
//     expect(validateBoolean('isActive', 0)).toBe(false)
//   })
// 
//   it('throws ValidationError for invalid values', () => {
//     expect(() => validateBoolean('isActive', 'not-boolean')).toThrowError(
//       new ValidationError('isActive must be a boolean')
//     )
// 
//     expect(() => validateBoolean('enabled', 'yes')).toThrow(ValidationError)
//   })
// })
// 
// describe('validateTestConnectionData', () => {
//   const base64Password = Buffer.from('mySecret123').toString('base64')
// 
//   const baseData: Omit<ConnectionDomain.ConnectionData, 'config'> = {
//     name: 'Test Connection',
//     type: 'sql',
//     frequency: 'daily',
//     time: '12:00:00'
//   }
// 
//   it('decodes base64 password for sql type', () => {
//     const input: ConnectionDomain.ConnectionData = {
//       ...baseData,
//       config: {
//         host: 'localhost',
//         port: 5432,
//         user: 'admin',
//         password: base64Password,
//         database: 'testdb'
//       }
//     }
// 
//     const result = validateTestConnectionData(input)
// 
//     if ('password' in result.config) {
//       expect(result.config.password).toBe('mySecret123')
//       expect(result.config.host).toBe('localhost')
//     } else {
//       throw new Error('Expected SQL config')
//     }
//   })
// 
//   it('handles different SQL configurations', () => {
//     const sqlData: ConnectionDomain.ConnectionData = {
//       ...baseData,
//       type: 'sql',
//       config: {
//         host: 'mysql.example.com',
//         port: 3306,
//         user: 'mysql_user',
//         password: base64Password,
//         database: 'mysql_db'
//       }
//     }
// 
//     const result = validateTestConnectionData(sqlData)
// 
//     if ('password' in result.config) {
//       expect(result.config.password).toBe('mySecret123')
//       expect(result.config.host).toBe('mysql.example.com')
//       expect(result.config.port).toBe(3306)
//     } else {
//       throw new Error('Expected SQL config')
//     }
//   })
// 
//   it('throws ValidationError if connectionData is null', () => {
//     expect(() => validateTestConnectionData(null as any)).toThrow(
//       ValidationError
//     )
//     expect(() => validateTestConnectionData(null as any)).toThrow(
//       'Connection data is required and must be an object.'
//     )
//   })
// 
//   it('throws ValidationError if connectionData is not an object', () => {
//     expect(() => validateTestConnectionData('not-an-object' as any)).toThrow(
//       ValidationError
//     )
//     expect(() => validateTestConnectionData(123 as any)).toThrow(
//       'Connection data is required and must be an object.'
//     )
//   })
// 
//   it('logs and rethrows unexpected error during decoding', () => {
//     const input: ConnectionDomain.ConnectionData = {
//       ...baseData,
//       config: {
//         host: 'localhost',
//         port: 5432,
//         user: 'admin',
//         password: 'force-error', // doesn't matter, we'll override decoding
//         database: 'testdb'
//       }
//     }
// 
//     // Force Buffer.from to throw
//     const bufferSpy = jest.spyOn(Buffer, 'from').mockImplementation(() => {
//       throw new Error('mock base64 failure')
//     })
// 
//     const loggerSpy = jest.spyOn(logger, 'error').mockImplementation(() => {})
// 
//     expect(() => validateTestConnectionData(input)).toThrow(
//       'mock base64 failure'
//     )
// 
//     expect(loggerSpy).toHaveBeenCalledWith({
//       message: 'Failed to validate connection data',
//       metadata: {
//         connectionData: input,
//         error: 'mock base64 failure'
//       }
//     })
// 
//     // Clean up
//     bufferSpy.mockRestore()
//     loggerSpy.mockRestore()
//   })
// })
// 
// describe('validateExistingConnectionId', () => {
//   const mockDataService = {
//     getDocument: jest.fn()
//   }
// 
//   beforeEach(() => {
//     jest
//       .spyOn(DataService.prototype, 'getDocument')
//       .mockImplementation(mockDataService.getDocument)
//     jest.clearAllMocks()
//   })
// 
//   afterEach(() => {
//     jest.restoreAllMocks()
//   })
// 
//   it('should pass validation when connection IDs match', async () => {
//     const connectionId = 'conn-123'
//     const orgId = 'org-456'
// 
//     const mockOrganizationResponse = {
//       properties: {
//         id: orgId,
//         name: 'Test Organization',
//         description: 'Test description',
//         frequency: 'daily',
//         connection_id: connectionId,
//         ehr_vendor_id: 'ehr-123',
//         administrators: ['admin@test.com'],
//         updated_at: new Date().toISOString(),
//         created_at: new Date().toISOString(),
//         status: 'healthy',
//         notes: true,
//         frequency_start_time: '08:00:00'
//       } satisfies OrganizationDomain.OrganizationGetResponse
//     }
// 
//     mockDataService.getDocument.mockResolvedValue(mockOrganizationResponse)
// 
//     await expect(
//       validateExistingConnectionId(connectionId, orgId)
//     ).resolves.toBeUndefined()
// 
//     expect(mockDataService.getDocument).toHaveBeenCalledWith(
//       'organizations',
//       orgId
//     )
//   })
// 
//   it('should throw error when organization is not found', async () => {
//     const connectionId = 'conn-123'
//     const orgId = 'org-456'
// 
//     mockDataService.getDocument.mockResolvedValue(null)
// 
//     await expect(
//       validateExistingConnectionId(connectionId, orgId)
//     ).rejects.toThrow(
//       new ValidationError(`Organization with ID ${orgId} not found.`)
//     )
//   })
// 
//   it('should throw error when organization properties are missing', async () => {
//     const connectionId = 'conn-123'
//     const orgId = 'org-456'
// 
//     mockDataService.getDocument.mockResolvedValue({})
// 
//     await expect(
//       validateExistingConnectionId(connectionId, orgId)
//     ).rejects.toThrow(
//       new ValidationError(`Organization with ID ${orgId} not found.`)
//     )
//   })
// 
//   it('should throw error when connection IDs do not match', async () => {
//     const connectionId = 'conn-123'
//     const orgId = 'org-456'
//     const orgConnectionId = 'conn-different'
// 
//     const mockOrganizationResponse = {
//       properties: {
//         id: orgId,
//         name: 'Test Organization',
//         description: 'Test description',
//         frequency: 'daily',
//         connection_id: orgConnectionId,
//         ehr_vendor_id: 'ehr-123',
//         administrators: ['admin@test.com'],
//         updated_at: new Date().toISOString(),
//         created_at: new Date().toISOString(),
//         status: 'healthy',
//         notes: true,
//         frequency_start_time: '08:00:00'
//       } satisfies OrganizationDomain.OrganizationGetResponse
//     }
// 
//     mockDataService.getDocument.mockResolvedValue(mockOrganizationResponse)
// 
//     await expect(
//       validateExistingConnectionId(connectionId, orgId)
//     ).rejects.toThrow(
//       new ValidationError(
//         `Provided Connection ID ${connectionId} does not match the connection ID ${orgConnectionId} associated with organization ${orgId}`
//       )
//     )
//   })
// 
//   it('should handle and log unexpected errors', async () => {
//     const connectionId = 'conn-123'
//     const orgId = 'org-456'
//     const error = new Error('Database connection failed')
// 
//     mockDataService.getDocument.mockRejectedValue(error)
// 
//     await expect(
//       validateExistingConnectionId(connectionId, orgId)
//     ).rejects.toThrow('Database connection failed')
//   })
// 
//   it('should handle non-Error exceptions', async () => {
//     const connectionId = 'conn-123'
//     const orgId = 'org-456'
//     const error = 'String error'
// 
//     mockDataService.getDocument.mockRejectedValue(error)
// 
//     await expect(
//       validateExistingConnectionId(connectionId, orgId)
//     ).rejects.toBe('String error')
//   })
// })
