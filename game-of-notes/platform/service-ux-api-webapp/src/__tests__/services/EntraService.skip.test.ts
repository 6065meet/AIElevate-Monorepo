// import axios from 'axios'
// import EntraService from '../../services/EntraService'
// 
// describe('EntraService', () => {
//   afterEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   describe('generateConsentUrl', () => {
//     it('should generate the correct admin consent URL', async () => {
//       const url = await EntraService.generateConsentUrl()
// 
//       expect(url).toContain(
//         'https://login.microsoftonline.com/test-tenant-id/adminconsent'
//       )
//       expect(url).toContain('client_id=test-client-id')
//       expect(url).toContain(
//         'redirect_uri=http%3A%2F%2Flocalhost%3A5173%2Fclose'
//       )
//     })
//   })
// 
//   describe('getClientCredentialsToken', () => {
//     it('should return access token on success', async () => {
//       axios.post.mockResolvedValueOnce({
//         data: { access_token: 'mock-access-token' }
//       })
// 
//       const token = await EntraService.getClientCredentialsToken(
//         '123e4567-e89b-12d3-a456-426614174000'
//       )
// 
//       expect(token).toBe('mock-access-token')
//       expect(axios.post).toHaveBeenCalledWith(
//         'https://login.microsoftonline.com/123e4567-e89b-12d3-a456-426614174000/oauth2/v2.0/token',
//         expect.any(URLSearchParams),
//         {
//           headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
//         }
//       )
//     })
// 
//     it('should throw an error if token request fails', async () => {
//       axios.post.mockRejectedValueOnce(new Error('Failed to fetch token'))
// 
//       await expect(
//         EntraService.getClientCredentialsToken(
//           '123e4567-e89b-12d3-a456-426614174000'
//         )
//       ).rejects.toThrow('Unable to get client credentials token')
//     })
// 
//     it('should return access token on success with a valid tenant ID', async () => {
//       axios.post.mockResolvedValueOnce({
//         data: { access_token: 'mock-access-token' }
//       })
// 
//       const token = await EntraService.getClientCredentialsToken(
//         '123e4567-e89b-12d3-a456-426614174000'
//       )
// 
//       expect(token).toBe('mock-access-token')
//     })
// 
//     it('should throw an error if tenant ID format is invalid', async () => {
//       await expect(
//         EntraService.getClientCredentialsToken('invalid-tenant-id')
//       ).rejects.toThrow('Invalid tenant ID format')
//     })
// 
//     it('should throw an error if token request fails', async () => {
//       axios.post.mockRejectedValueOnce(new Error('Failed to fetch token'))
// 
//       await expect(
//         EntraService.getClientCredentialsToken(
//           '123e4567-e89b-12d3-a456-426614174000'
//         )
//       ).rejects.toThrow('Unable to get client credentials token')
//     })
// 
//     it('should throw an error if no access token is received in response', async () => {
//       axios.post.mockResolvedValueOnce({
//         data: {} // Empty response data without access_token
//       })
// 
//       await expect(
//         EntraService.getClientCredentialsToken(
//           '123e4567-e89b-12d3-a456-426614174000'
//         )
//       ).rejects.toThrow('Unable to get client credentials token')
//     })
// 
//     it('should handle axios error with response data', async () => {
//       const errorWithResponse = {
//         response: {
//           data: { error: 'invalid_client' },
//           status: 401
//         },
//         message: 'Request failed'
//       }
// 
//       axios.post.mockRejectedValueOnce(errorWithResponse)
// 
//       await expect(
//         EntraService.getClientCredentialsToken(
//           '123e4567-e89b-12d3-a456-426614174000'
//         )
//       ).rejects.toThrow('Unable to get client credentials token')
//     })
//   })
// 
//   describe('validateTenant', () => {
//     it('should return success when all required permissions are granted', async () => {
//       const mockTenantId = '123e4567-e89b-12d3-a456-426614174000'
//       const mockAccessToken = 'mock-access-token'
//       const mockServicePrincipalId = 'sp-12345'
// 
//       // Mock token fetch
//       axios.post.mockResolvedValueOnce({
//         data: { access_token: mockAccessToken }
//       })
// 
//       // Mock service principal check
//       axios.get.mockResolvedValueOnce({
//         status: 200,
//         data: {
//           value: [{ id: mockServicePrincipalId, appId: 'test-client-id' }]
//         }
//       })
// 
//       // Mock permission grants check with admin consent
//       axios.get.mockResolvedValueOnce({
//         status: 200,
//         data: {
//           value: [
//             {
//               consentType: 'AllPrincipals',
//               scope: 'openid profile User.Read email'
//             }
//           ]
//         }
//       })
// 
//       const result = await EntraService.validateTenant(mockTenantId)
// 
//       expect(result).toEqual({ status: 'success' })
//       expect(axios.get).toHaveBeenCalledTimes(2)
//     })
// 
//     it('should return failure when service principal does not exist', async () => {
//       const mockTenantId = '123e4567-e89b-12d3-a456-426614174000'
//       const mockAccessToken = 'mock-access-token'
// 
//       // Mock token fetch
//       axios.post.mockResolvedValueOnce({
//         data: { access_token: mockAccessToken }
//       })
// 
//       // Mock service principal check - no service principal found
//       axios.get.mockResolvedValueOnce({
//         status: 200,
//         data: { value: [] }
//       })
// 
//       const result = await EntraService.validateTenant(mockTenantId)
// 
//       expect(result.status).toBe('failure')
//       expect(result.error).toBe(
//         'Required delegated permissions not granted for this tenant'
//       )
//       expect(result.missingPermissions).toEqual([
//         'email',
//         'openid',
//         'profile',
//         'User.Read'
//       ])
//     })
// 
//     it('should return failure when no admin consent is granted', async () => {
//       const mockTenantId = '123e4567-e89b-12d3-a456-426614174000'
//       const mockAccessToken = 'mock-access-token'
//       const mockServicePrincipalId = 'sp-12345'
// 
//       // Mock token fetch
//       axios.post.mockResolvedValueOnce({
//         data: { access_token: mockAccessToken }
//       })
// 
//       // Mock service principal check
//       axios.get.mockResolvedValueOnce({
//         status: 200,
//         data: {
//           value: [{ id: mockServicePrincipalId, appId: 'test-client-id' }]
//         }
//       })
// 
//       // Mock permission grants check - only user consent, no admin consent
//       axios.get.mockResolvedValueOnce({
//         status: 200,
//         data: {
//           value: [
//             {
//               consentType: 'Principal',
//               principalId: 'user-123',
//               scope: 'openid profile'
//             }
//           ]
//         }
//       })
// 
//       const result = await EntraService.validateTenant(mockTenantId)
// 
//       expect(result.status).toBe('failure')
//       expect(result.error).toBe(
//         'Required delegated permissions not granted for this tenant'
//       )
//       expect(result.missingPermissions).toEqual([
//         'email',
//         'openid',
//         'profile',
//         'User.Read'
//       ])
//     })
// 
//     it('should return failure when some required permissions are missing', async () => {
//       const mockTenantId = '123e4567-e89b-12d3-a456-426614174000'
//       const mockAccessToken = 'mock-access-token'
//       const mockServicePrincipalId = 'sp-12345'
// 
//       // Mock token fetch
//       axios.post.mockResolvedValueOnce({
//         data: { access_token: mockAccessToken }
//       })
// 
//       // Mock service principal check
//       axios.get.mockResolvedValueOnce({
//         status: 200,
//         data: {
//           value: [{ id: mockServicePrincipalId, appId: 'test-client-id' }]
//         }
//       })
// 
//       // Mock permission grants check - admin consent but missing some permissions
//       axios.get.mockResolvedValueOnce({
//         status: 200,
//         data: {
//           value: [
//             {
//               consentType: 'AllPrincipals',
//               scope: 'openid profile' // Missing User.Read and email
//             }
//           ]
//         }
//       })
// 
//       const result = await EntraService.validateTenant(mockTenantId)
// 
//       expect(result.status).toBe('failure')
//       expect(result.error).toBe(
//         'Required delegated permissions not granted for this tenant'
//       )
//       expect(result.missingPermissions).toEqual(['email', 'User.Read'])
//     })
// 
//     it('should return failure if client credentials request errors out', async () => {
//       axios.post.mockRejectedValueOnce(new Error('Request failed'))
// 
//       const result = await EntraService.validateTenant(
//         '123e4567-e89b-12d3-a456-426614174000'
//       )
// 
//       expect(result.status).toBe('failure')
//       expect(result.error).toBe('Unable to get client credentials token')
//     })
// 
//     it('should return failure if tenant ID format is invalid', async () => {
//       const result = await EntraService.validateTenant('invalid-tenant-id')
// 
//       expect(result.status).toBe('failure')
//       expect(result.error).toBe('Invalid tenant ID format')
//     })
// 
//     it('should handle permission grants API errors gracefully', async () => {
//       const mockTenantId = '123e4567-e89b-12d3-a456-426614174000'
//       const mockAccessToken = 'mock-access-token'
//       const mockServicePrincipalId = 'sp-12345'
// 
//       // Mock token fetch
//       axios.post.mockResolvedValueOnce({
//         data: { access_token: mockAccessToken }
//       })
// 
//       // Mock service principal check
//       axios.get.mockResolvedValueOnce({
//         status: 200,
//         data: {
//           value: [{ id: mockServicePrincipalId, appId: 'test-client-id' }]
//         }
//       })
// 
//       // Mock permission grants check - API error
//       axios.get.mockRejectedValueOnce({
//         response: { status: 403, data: { error: 'Forbidden' } }
//       })
// 
//       const result = await EntraService.validateTenant(mockTenantId)
// 
//       expect(result.status).toBe('failure')
//       expect(result.error).toBe(
//         'Required delegated permissions not granted for this tenant'
//       )
//       expect(result.missingPermissions).toEqual([
//         'email',
//         'openid',
//         'profile',
//         'User.Read'
//       ])
//     })
//   })
// })
