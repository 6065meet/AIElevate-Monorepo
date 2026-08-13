// import { appConfig } from '../../config'
// import { Endpoint, getApiGatewayUrl } from '../../types/endpoints'
// 
// describe('endpoints', () => {
//   const originalEnv = process.env
// 
//   beforeEach(() => {
//     jest.resetModules()
//     process.env = { ...originalEnv }
//   })
// 
//   afterEach(() => {
//     process.env = originalEnv
//   })
// 
//   it('should return base URL when no endpoint is provided', () => {
//     expect(getApiGatewayUrl()).toBe(appConfig.apiGatewayUrl)
//   })
// 
//   it('should append endpoint to base URL', () => {
//     expect(getApiGatewayUrl(Endpoint.LOGIN_METHODS)).toBe(
//       `${appConfig.apiGatewayUrl}/login-methods`
//     )
//   })
// 
//   it('should handle trailing slash in base URL', () => {
//     process.env.API_GATEWAY_URL = 'https://api.example.com/'
//     expect(getApiGatewayUrl(Endpoint.LOGIN_METHODS)).toBe(
//       `${appConfig.apiGatewayUrl}/login-methods`
//     )
//   })
//   // TODO test needs to be updated due to moving env variables to config/index.ts
//   // it('should throw error when API_GATEWAY_URL is not defined', () => {
//   //   process.env.API_GATEWAY_URL = undefined
//   //   expect(() => getApiGatewayUrl()).toThrow('API Gateway URL is not defined')
//   // })
// 
//   it('should handle endpoints with leading slash', () => {
//     expect(getApiGatewayUrl(Endpoint.DENIED_CLAIMS)).toBe(
//       `${appConfig.apiGatewayUrl}/claims-analytics/api/v1/denied-claims/`
//     )
//   })
//   it('should have correct values', () => {
//     expect(Endpoint.LOGIN_METHODS).toBe('/login-methods')
//     expect(Endpoint.DENIED_CLAIMS).toBe(
//       '/claims-analytics/api/v1/denied-claims/'
//     )
//     expect(Endpoint.DAILY_DIGEST).toBe(
//       '/claims-analytics/api/v1/notifications/daily-digest'
//     )
//   })
// 
//   it('should construct valid URLs with all endpoints', () => {
//     Object.values(Endpoint).forEach(endpoint => {
//       expect(() => getApiGatewayUrl(endpoint)).not.toThrow()
//       expect(getApiGatewayUrl(endpoint)).toContain(appConfig.apiGatewayUrl)
//     })
//   })
// })
