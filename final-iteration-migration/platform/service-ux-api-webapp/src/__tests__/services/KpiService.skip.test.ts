// /** biome-ignore-all lint/complexity/useLiteralKeys: Authorized to access to private methods */
// import {
//   afterEach,
//   beforeEach,
//   describe,
//   expect,
//   it,
//   jest
// } from '@jest/globals'
// import { ValidationError } from '@/library-common-resources/errors/exceptions'
// import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
// import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
// import { logger } from '../../lib/logger'
// 
// describe('KpiService', () => {
//   const testEnvironment = createTestEnvironment()
//   const service = testEnvironment.kpiService
// 
//   const mockRequestBody: DashboardDomain.DashboardKpiGetRequest = {
//     dateRange: {
//       start: '2023-12-01T00:00:00Z',
//       end: '2023-12-31T23:59:59Z'
//     },
//     organizationIds: ['org1', 'org2'],
//     operation: 'sum'
//   }
// 
//   const mockResponseBody: DashboardDomain.DashboardKpiGetResponse = {
//     currentValue: {
//       unit: 'currency',
//       value: 15000
//     },
//     chartData: {
//       data: [
//         { key: '2023-12-01T00:00:00Z', value: 1000 },
//         { key: '2023-12-02T00:00:00Z', value: 1200 }
//       ]
//     }
//   }
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   afterEach(() => {
//     testEnvironment.mockClear()
// 
//     jest.restoreAllMocks()
//   })
// 
//   describe('constructor', () => {
//     it('should initialize handlers for all KPI keys', () => {
//       const handlers = (service as any).handlers
// 
//       // Verify all expected KPI keys have handlers
//       const expectedKeys: DashboardDomain.Kpi[] = [
//         'total_revenue',
//         'potential_revenue',
//         'denied_claims',
//         'claim_value',
//         'revenue_recollection_rate',
//         'accounts_receivable',
//         'write_off_ratio'
//       ]
// 
//       expectedKeys.forEach(key => {
//         expect(handlers[key]).toBeDefined()
//         expect(typeof handlers[key]).toBe('function')
//       })
// 
//       // Verify handlers object has exactly the expected keys
//       expect(Object.keys(handlers)).toEqual(expectedKeys)
//     })
// 
//     it('should bind handler methods correctly', () => {
//       const handlers = (service as any).handlers
// 
//       // Verify handlers are bound to the service instance
//       expect(handlers.total_revenue).toBe((service as any).handleTotalRevenue)
//       expect(handlers.potential_revenue).toBe(
//         (service as any).handlePotentialRevenue
//       )
//       expect(handlers.denied_claims).toBe((service as any).handleDeniedClaims)
//       expect(handlers.claim_value).toBe((service as any).handleClaimValue)
//       expect(handlers.revenue_recollection_rate).toBe(
//         (service as any).handleRecollectionRate
//       )
//       expect(handlers.accounts_receivable).toBe(
//         (service as any).handleAccountsReceivable
//       )
//       expect(handlers.write_off_ratio).toBe(
//         (service as any).handleWriteOffRatio
//       )
//     })
//   })
// 
//   describe('getResults', () => {
//     describe('successful execution', () => {
//       it('should route total_revenue KPI to correct handler', async () => {
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(mockResponseBody)
// 
//         const result = await kpiService.getResults(
//           'total_revenue',
//           mockRequestBody
//         )
// 
//         expect(result).toEqual(mockResponseBody)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'services.payment.paid_amount',
//           'currency',
//           'total_revenue'
//         )
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledTimes(1)
//       })
// 
//       it('should route potential_revenue KPI to correct handler', async () => {
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(mockResponseBody)
// 
//         const result = await kpiService.getResults(
//           'potential_revenue',
//           mockRequestBody
//         )
// 
//         expect(result).toEqual(mockResponseBody)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'services.payment.potential_amount',
//           'currency',
//           'potential_revenue'
//         )
//       })
// 
//       it('should route denied_claims KPI to correct handler', async () => {
//         mockKpiHelperService.totalClaims.mockResolvedValue(mockResponseBody)
// 
//         const result = await kpiService.getResults(
//           'denied_claims',
//           mockRequestBody
//         )
// 
//         expect(result).toEqual(mockResponseBody)
//         expect(mockKpiHelperService.totalClaims).toHaveBeenCalledWith(
//           mockRequestBody,
//           'denied_claims'
//         )
//         expect(mockKpiHelperService.totalClaims).toHaveBeenCalledTimes(1)
//       })
// 
//       it('should route claim_value KPI to correct handler', async () => {
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(mockResponseBody)
// 
//         const result = await kpiService.getResults(
//           'claim_value',
//           mockRequestBody
//         )
// 
//         expect(result).toEqual(mockResponseBody)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'services.payment.billed_amount',
//           'currency',
//           'claim_value'
//         )
//       })
// 
//       it('should route revenue_recollection_rate KPI to correct handler', async () => {
//         const percentageResponse = {
//           ...mockResponseBody,
//           currentValue: {
//             unit: 'percentage' as const,
//             value: 85.5
//           }
//         }
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(percentageResponse)
// 
//         const result = await kpiService.getResults(
//           'revenue_recollection_rate',
//           mockRequestBody
//         )
// 
//         expect(result).toEqual(percentageResponse)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'revenue_recollection_rate',
//           'percentage',
//           'revenue_recollection_rate'
//         )
//       })
// 
//       it('should route accounts_receivable KPI to correct handler', async () => {
//         const daysResponse = {
//           ...mockResponseBody,
//           currentValue: {
//             unit: 'days' as const,
//             value: 30
//           }
//         }
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(daysResponse)
// 
//         const result = await kpiService.getResults(
//           'accounts_receivable',
//           mockRequestBody
//         )
// 
//         expect(result).toEqual(daysResponse)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'accounts_receivable',
//           'days',
//           'accounts_receivable'
//         )
//       })
// 
//       it('should route write_off_ratio KPI to correct handler', async () => {
//         const percentageResponse = {
//           ...mockResponseBody,
//           currentValue: {
//             unit: 'percentage' as const,
//             value: 12.3
//           }
//         }
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(percentageResponse)
// 
//         const result = await kpiService.getResults(
//           'write_off_ratio',
//           mockRequestBody
//         )
// 
//         expect(result).toEqual(percentageResponse)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'write_off_ratio',
//           'percentage',
//           'write_off_ratio'
//         )
//       })
//     })
// 
//     describe('error handling', () => {
//       it('should throw ValidationError for unsupported KPI', async () => {
//         // Cast to bypass TypeScript checking for testing invalid input
//         const invalidKpi = 'invalid_kpi' as DashboardDomain.Kpi
// 
//         await expect(
//           kpiService.getResults(invalidKpi, mockRequestBody)
//         ).rejects.toThrow(ValidationError)
// 
//         await expect(
//           kpiService.getResults(invalidKpi, mockRequestBody)
//         ).rejects.toThrow('Unsupported KPI: invalid_kpi')
//       })
// 
//       it('should log error and re-throw when handler fails', async () => {
//         const handlerError = new Error('ES query failed')
//         mockKpiHelperService.simpleEsQuery.mockRejectedValue(handlerError)
// 
//         await expect(
//           kpiService.getResults('total_revenue', mockRequestBody)
//         ).rejects.toThrow('ES query failed')
// 
//         expect(logger.error).toHaveBeenCalledWith({
//           message: 'KPI handler failed',
//           error: 'ES query failed',
//           metadata: { kpi: 'total_revenue' }
//         })
//         expect(logger.error).toHaveBeenCalledTimes(1)
//       })
// 
//       it('should handle non-Error objects in catch block', async () => {
//         const nonErrorObject = { message: 'Not an Error object' }
//         mockKpiHelperService.simpleEsQuery.mockRejectedValue(nonErrorObject)
// 
//         await expect(
//           kpiService.getResults('total_revenue', mockRequestBody)
//         ).rejects.toEqual(nonErrorObject)
// 
//         expect(logger.error).toHaveBeenCalledWith({
//           message: 'KPI handler failed',
//           error: '[object Object]',
//           metadata: { kpi: 'total_revenue' }
//         })
//       })
// 
//       it('should handle string errors in catch block', async () => {
//         const stringError = 'String error message'
//         mockKpiHelperService.simpleEsQuery.mockRejectedValue(stringError)
// 
//         await expect(
//           kpiService.getResults('total_revenue', mockRequestBody)
//         ).rejects.toBe(stringError)
// 
//         expect(logger.error).toHaveBeenCalledWith({
//           message: 'KPI handler failed',
//           error: 'String error message',
//           metadata: { kpi: 'total_revenue' }
//         })
//       })
// 
//       it('should handle null/undefined errors in catch block', async () => {
//         mockKpiHelperService.simpleEsQuery.mockRejectedValue(null)
// 
//         await expect(
//           kpiService.getResults('total_revenue', mockRequestBody)
//         ).rejects.toBeNull()
// 
//         expect(logger.error).toHaveBeenCalledWith({
//           message: 'KPI handler failed',
//           error: 'null',
//           metadata: { kpi: 'total_revenue' }
//         })
//       })
//     })
// 
//     describe('edge cases', () => {
//       it('should handle empty response from helper service', async () => {
//         const emptyResponse: DashboardDomain.DashboardKpiGetResponse = {}
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(emptyResponse)
// 
//         const result = await kpiService.getResults(
//           'total_revenue',
//           mockRequestBody
//         )
// 
//         expect(result).toEqual(emptyResponse)
//       })
// 
//       it('should handle response with only currentValue', async () => {
//         const minimalResponse: DashboardDomain.DashboardKpiGetResponse = {
//           currentValue: {
//             unit: 'currency',
//             value: 0
//           }
//         }
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(minimalResponse)
// 
//         const result = await kpiService.getResults(
//           'total_revenue',
//           mockRequestBody
//         )
// 
//         expect(result).toEqual(minimalResponse)
//       })
// 
//       it('should handle response with comparison data', async () => {
//         const responseWithComparison: DashboardDomain.DashboardKpiGetResponse =
//           {
//             ...mockResponseBody,
//             comparisonValue: {
//               unit: 'currency',
//               value: 12000
//             }
//           }
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(
//           responseWithComparison
//         )
// 
//         const result = await kpiService.getResults(
//           'total_revenue',
//           mockRequestBody
//         )
// 
//         expect(result).toEqual(responseWithComparison)
//       })
// 
//       it('should handle grouped chart data response', async () => {
//         const groupedResponse: DashboardDomain.DashboardKpiGetResponse = {
//           currentValue: {
//             unit: 'currency',
//             value: 25000
//           },
//           chartData: {
//             data: [
//               {
//                 label: 'BlueCross',
//                 currentValue: { unit: 'currency', value: 15000 },
//                 data: [
//                   { key: '2023-12-01T00:00:00Z', value: 1000 },
//                   { key: '2023-12-02T00:00:00Z', value: 1200 }
//                 ]
//               },
//               {
//                 label: 'Aetna',
//                 currentValue: { unit: 'currency', value: 10000 },
//                 data: [
//                   { key: '2023-12-01T00:00:00Z', value: 800 },
//                   { key: '2023-12-02T00:00:00Z', value: 900 }
//                 ]
//               }
//             ]
//           }
//         }
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(groupedResponse)
// 
//         const result = await kpiService.getResults(
//           'total_revenue',
//           mockRequestBody
//         )
// 
//         expect(result).toEqual(groupedResponse)
//       })
// 
//       it('should pass through complex request body parameters', async () => {
//         const complexRequestBody: DashboardDomain.DashboardKpiGetRequest = {
//           dateRange: {
//             start: '2023-12-01T00:00:00Z',
//             end: '2023-12-31T23:59:59Z'
//           },
//           organizationIds: ['org1', 'org2', 'org3'],
//           comparison: {
//             start: '2023-11-01T00:00:00Z',
//             end: '2023-11-30T23:59:59Z'
//           },
//           series: {
//             groupBy: 'payer'
//           },
//           operation: 'avg'
//         }
// 
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(mockResponseBody)
// 
//         await kpiService.getResults('total_revenue', complexRequestBody)
// 
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           complexRequestBody,
//           'services.payment.paid_amount',
//           'currency',
//           'total_revenue'
//         )
//       })
//     })
//   })
// 
//   describe('individual handler methods', () => {
//     describe('handleTotalRevenue', () => {
//       it('should call simpleEsQuery with correct parameters', async () => {
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(mockResponseBody)
//         const handler = kpiService['handleTotalRevenue']
// 
//         const result = await handler(mockRequestBody)
// 
//         expect(result).toEqual(mockResponseBody)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'services.payment.paid_amount',
//           'currency',
//           'total_revenue'
//         )
//       })
// 
//       it('should propagate errors from helper service', async () => {
//         const error = new Error('ES connection failed')
//         mockKpiHelperService.simpleEsQuery.mockRejectedValue(error)
//         const handler = kpiService['handleTotalRevenue']
// 
//         await expect(handler(mockRequestBody)).rejects.toThrow(
//           'ES connection failed'
//         )
//       })
//     })
// 
//     describe('handlePotentialRevenue', () => {
//       it('should call simpleEsQuery with correct parameters', async () => {
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(mockResponseBody)
//         const handler = kpiService['handlePotentialRevenue']
// 
//         const result = await handler(mockRequestBody)
// 
//         expect(result).toEqual(mockResponseBody)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'services.payment.potential_amount',
//           'currency',
//           'potential_revenue'
//         )
//       })
//     })
// 
//     describe('handleDeniedClaims', () => {
//       it('should call totalClaims method', async () => {
//         mockKpiHelperService.totalClaims.mockResolvedValue(mockResponseBody)
//         const handler = kpiService['handleDeniedClaims']
// 
//         const result = await handler(mockRequestBody)
// 
//         expect(result).toEqual(mockResponseBody)
//         expect(mockKpiHelperService.totalClaims).toHaveBeenCalledWith(
//           mockRequestBody,
//           'denied_claims'
//         )
//       })
// 
//       it('should propagate errors from totalClaims', async () => {
//         const error = new Error('Total claims calculation failed')
//         mockKpiHelperService.totalClaims.mockRejectedValue(error)
//         const handler = kpiService['handleDeniedClaims']
// 
//         await expect(handler(mockRequestBody)).rejects.toThrow(
//           'Total claims calculation failed'
//         )
//       })
//     })
// 
//     describe('handleClaimValue', () => {
//       it('should call simpleEsQuery with correct parameters', async () => {
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(mockResponseBody)
//         const handler = kpiService['handleClaimValue']
// 
//         const result = await handler(mockRequestBody)
// 
//         expect(result).toEqual(mockResponseBody)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'services.payment.billed_amount',
//           'currency',
//           'claim_value'
//         )
//       })
//     })
// 
//     describe('handleRecollectionRate', () => {
//       it('should call simpleEsQuery with correct parameters', async () => {
//         const percentageResponse = {
//           ...mockResponseBody,
//           currentValue: { unit: 'percentage' as const, value: 85.5 }
//         }
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(percentageResponse)
//         const handler = kpiService['handleRecollectionRate']
// 
//         const result = await handler(mockRequestBody)
// 
//         expect(result).toEqual(percentageResponse)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'revenue_recollection_rate',
//           'percentage',
//           'revenue_recollection_rate'
//         )
//       })
//     })
// 
//     describe('handleAccountsReceivable', () => {
//       it('should call simpleEsQuery with correct parameters', async () => {
//         const daysResponse = {
//           ...mockResponseBody,
//           currentValue: { unit: 'days' as const, value: 30 }
//         }
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(daysResponse)
//         const handler = kpiService['handleAccountsReceivable']
// 
//         const result = await handler(mockRequestBody)
// 
//         expect(result).toEqual(daysResponse)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'accounts_receivable',
//           'days',
//           'accounts_receivable'
//         )
//       })
//     })
// 
//     describe('handleWriteOffRatio', () => {
//       it('should call simpleEsQuery with correct parameters', async () => {
//         const percentageResponse = {
//           ...mockResponseBody,
//           currentValue: { unit: 'percentage' as const, value: 12.3 }
//         }
//         mockKpiHelperService.simpleEsQuery.mockResolvedValue(percentageResponse)
//         const handler = kpiService['handleWriteOffRatio']
// 
//         const result = await handler(mockRequestBody)
// 
//         expect(result).toEqual(percentageResponse)
//         expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledWith(
//           mockRequestBody,
//           'write_off_ratio',
//           'percentage',
//           'write_off_ratio'
//         )
//       })
//     })
//   })
// 
//   describe('integration scenarios', () => {
//     it('should handle multiple sequential KPI requests', async () => {
//       const revenue1Response = {
//         ...mockResponseBody,
//         currentValue: { unit: 'currency' as const, value: 15000 }
//       }
//       const revenue2Response = {
//         ...mockResponseBody,
//         currentValue: { unit: 'currency' as const, value: 20000 }
//       }
//       const claimsResponse = {
//         ...mockResponseBody,
//         currentValue: { unit: 'count' as const, value: 150 }
//       }
// 
//       mockKpiHelperService.simpleEsQuery
//         .mockResolvedValueOnce(revenue1Response)
//         .mockResolvedValueOnce(revenue2Response)
//       mockKpiHelperService.totalClaims.mockResolvedValue(claimsResponse)
// 
//       const [result1, result2, result3] = await Promise.all([
//         kpiService.getResults('total_revenue', mockRequestBody),
//         kpiService.getResults('potential_revenue', mockRequestBody),
//         kpiService.getResults('denied_claims', mockRequestBody)
//       ])
// 
//       expect(result1).toEqual(revenue1Response)
//       expect(result2).toEqual(revenue2Response)
//       expect(result3).toEqual(claimsResponse)
//       expect(mockKpiHelperService.simpleEsQuery).toHaveBeenCalledTimes(2)
//       expect(mockKpiHelperService.totalClaims).toHaveBeenCalledTimes(1)
//     })
// 
//     it('should handle mixed success and failure scenarios', async () => {
//       const successResponse = mockResponseBody
//       const error = new Error('Helper service failed')
// 
//       mockKpiHelperService.simpleEsQuery
//         .mockResolvedValueOnce(successResponse)
//         .mockRejectedValueOnce(error)
// 
//       const result1 = await kpiService.getResults(
//         'total_revenue',
//         mockRequestBody
//       )
//       expect(result1).toEqual(successResponse)
// 
//       await expect(
//         kpiService.getResults('potential_revenue', mockRequestBody)
//       ).rejects.toThrow('Helper service failed')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'KPI handler failed',
//         error: 'Helper service failed',
//         metadata: { kpi: 'potential_revenue' }
//       })
//     })
// 
//     it('should maintain handler isolation', async () => {
//       // Verify handlers don't share state or interfere with each other
//       const responses = [
//         { currentValue: { unit: 'currency' as const, value: 100 } },
//         { currentValue: { unit: 'currency' as const, value: 200 } },
//         { currentValue: { unit: 'count' as const, value: 50 } },
//         { currentValue: { unit: 'currency' as const, value: 300 } },
//         { currentValue: { unit: 'percentage' as const, value: 85 } },
//         { currentValue: { unit: 'days' as const, value: 30 } },
//         { currentValue: { unit: 'percentage' as const, value: 12 } }
//       ]
// 
//       mockKpiHelperService.simpleEsQuery
//         .mockResolvedValueOnce(responses[0])
//         .mockResolvedValueOnce(responses[1])
//         .mockResolvedValueOnce(responses[3])
//         .mockResolvedValueOnce(responses[4])
//         .mockResolvedValueOnce(responses[5])
//         .mockResolvedValueOnce(responses[6])
//       mockKpiHelperService.totalClaims.mockResolvedValue(responses[2])
// 
//       const kpis: DashboardDomain.Kpi[] = [
//         'total_revenue',
//         'potential_revenue',
//         'denied_claims',
//         'claim_value',
//         'revenue_recollection_rate',
//         'accounts_receivable',
//         'write_off_ratio'
//       ]
// 
//       const results = await Promise.all(
//         kpis.map(kpi => kpiService.getResults(kpi, mockRequestBody))
//       )
// 
//       expect(results).toEqual(responses)
//     })
//   })
// 
//   describe('type safety and contracts', () => {
//     it('should enforce KpiHandler contract for all handlers', () => {
//       const handlers = kpiService['handlers']
// 
//       // All handlers should be functions
//       Object.values(handlers).forEach(handler => {
//         expect(typeof handler).toBe('function')
//         // Handlers are arrow functions bound to the instance
//         expect(handler).toBeDefined()
//       })
//     })
// 
//     it('should maintain consistent handler signatures', async () => {
//       mockKpiHelperService.simpleEsQuery.mockResolvedValue(mockResponseBody)
//       mockKpiHelperService.totalClaims.mockResolvedValue(mockResponseBody)
// 
//       const handlers = kpiService['handlers']
//       const testPromises = Object.values(handlers).map(async handler => {
//         const result = await handler(mockRequestBody)
//         expect(result).toBeDefined()
//         return result
//       })
// 
//       const results = await Promise.all(testPromises)
//       expect(results).toHaveLength(7)
//       results.forEach((result: any) => {
//         expect(typeof result).toBe('object')
//       })
//     })
//   })
// })
