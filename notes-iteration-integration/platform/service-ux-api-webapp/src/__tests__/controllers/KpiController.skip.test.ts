// // Mock dependencies
// jest.mock('../../services/KpiService')
// jest.mock('../../services/KpiWelcomeService')
// jest.mock('../../lib/routes-helper-functions')
// 
// import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
// import { KpiController } from '../../controllers/KpiController'
// import { kpiOrganizationIdsValidation } from '../../lib/routes-helper-functions'
// import { KpiService } from '../../services/KpiService'
// import { KpiWelcomeService } from '../../services/KpiWelcomeService'
// 
// const mockKpiService = KpiService as jest.MockedClass<typeof KpiService>
// const mockKpiWelcomeService = KpiWelcomeService as jest.MockedClass<
//   typeof KpiWelcomeService
// >
// const mockkpiOrganizationIdsValidation =
//   kpiOrganizationIdsValidation as jest.MockedFunction<
//     typeof kpiOrganizationIdsValidation
//   >
// 
// describe('KpiController', () => {
//   let controller: KpiController
//   let mockKpiServiceInstance: jest.Mocked<KpiService>
//   let mockKpiWelcomeServiceInstance: jest.Mocked<KpiWelcomeService>
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
// 
//     mockKpiServiceInstance = {
//       getResults: jest.fn()
//     } as any
// 
//     mockKpiWelcomeServiceInstance = {
//       getWelcomeKPI: jest.fn()
//     } as any
// 
//     mockKpiService.mockImplementation(() => mockKpiServiceInstance)
//     mockKpiWelcomeService.mockImplementation(
//       () => mockKpiWelcomeServiceInstance
//     )
//     mockkpiOrganizationIdsValidation.mockResolvedValue(['org1', 'org2'])
// 
//     controller = new KpiController()
//   })
// 
//   describe('getWelcomeKPI', () => {
//     it('should return welcome KPI data for dashboard', async () => {
//       const mockResponse: DashboardDomain.DashboardWelcomeKpiGetResponse = {
//         messageType: 'highest_claim',
//         data: {
//           highestClaim: {
//             claimId: 'claim-123',
//             claimAmount: 5000
//           },
//           potentialRevenue: {
//             selectedDateRangeAmount: {
//               dateRange: { start: '2023-11-01', end: '2023-11-30' },
//               amount: 25000
//             },
//             lastYearAmount: {
//               dateRange: { start: '2022-12-01', end: '2023-11-30' },
//               amount: 300000
//             }
//           }
//         }
//       }
// 
//       mockKpiWelcomeServiceInstance.getWelcomeKPI.mockResolvedValue(
//         mockResponse
//       )
// 
//       const result = await controller.getWelcomeKPI(
//         ['org1', 'org2'],
//         { start: '2023-11-01', end: '2023-11-30' },
//         {}
//       )
// 
//       expect(result).toEqual(mockResponse)
//       expect(mockKpiWelcomeServiceInstance.getWelcomeKPI).toHaveBeenCalledWith(
//         ['org1', 'org2'],
//         { start: '2023-11-01', end: '2023-11-30' },
//         {}
//       )
//     })
//   })
// 
//   describe('getKPIResults', () => {
//     const dateRange = { start: '2023-12-01', end: '2023-12-31' }
//     const organizationIds = ['org1', 'org2']
// 
//     it('should return revenue KPI results', async () => {
//       const mockResponse: DashboardDomain.DashboardKpiGetResponse = {
//         currentValue: { unit: 'currency', value: 15000 }
//       }
// 
//       mockKpiServiceInstance.getResults.mockResolvedValue(mockResponse)
// 
//       const result = await controller.getKPIResults('total_revenue', {
//         dateRange,
//         organizationIds,
//         operation: 'sum'
//       })
// 
//       expect(result.currentValue).toEqual({ unit: 'currency', value: 15000 })
//       expect(mockKpiServiceInstance.getResults).toHaveBeenCalledWith(
//         'total_revenue',
//         expect.objectContaining({
//           dateRange: {
//             start: '2023-12-01T00:00:00Z',
//             end: '2023-12-31T23:59:59Z'
//           },
//           organizationIds: ['org1', 'org2'],
//           operation: 'sum'
//         })
//       )
//     })
// 
//     it('should return KPI results with comparison data', async () => {
//       const currentResponse: DashboardDomain.DashboardKpiGetResponse = {
//         currentValue: { unit: 'currency', value: 15000 }
//       }
//       const comparisonResponse: DashboardDomain.DashboardKpiGetResponse = {
//         currentValue: { unit: 'currency', value: 12000 }
//       }
// 
//       mockKpiServiceInstance.getResults
//         .mockResolvedValueOnce(currentResponse)
//         .mockResolvedValueOnce(comparisonResponse)
// 
//       const result = await controller.getKPIResults('total_revenue', {
//         dateRange,
//         organizationIds,
//         comparison: { start: '2023-11-01', end: '2023-11-30' },
//         operation: 'sum'
//       })
// 
//       expect(result.currentValue).toEqual({ unit: 'currency', value: 15000 })
//       expect(result.comparisonValue).toEqual({ unit: 'currency', value: 12000 })
//       expect(mockKpiServiceInstance.getResults).toHaveBeenCalledTimes(2)
//     })
// 
//     it('should handle chart data for series requests', async () => {
//       const mockResponse: DashboardDomain.DashboardKpiGetResponse = {
//         currentValue: { unit: 'currency', value: 25000 },
//         chartData: {
//           data: [
//             {
//               label: 'BlueCross',
//               currentValue: { unit: 'currency', value: 15000 },
//               data: []
//             },
//             {
//               label: 'Aetna',
//               currentValue: { unit: 'currency', value: 10000 },
//               data: []
//             }
//           ]
//         }
//       }
// 
//       mockKpiServiceInstance.getResults.mockResolvedValue(mockResponse)
// 
//       const result = await controller.getKPIResults('potential_revenue', {
//         dateRange,
//         organizationIds,
//         series: { groupBy: 'payer' },
//         operation: 'sum'
//       })
// 
//       expect(result.chartData).toBeDefined()
//       expect(result.chartData?.data).toHaveLength(2)
//       const firstDataItem = result.chartData?.data[0]
//       if (firstDataItem && 'label' in firstDataItem) {
//         expect(firstDataItem.label).toBe('BlueCross')
//       }
//     })
// 
//     it('should validate organization IDs when empty', async () => {
//       mockkpiOrganizationIdsValidation.mockResolvedValue([
//         'validated-org-1',
//         'validated-org-2'
//       ])
//       mockKpiServiceInstance.getResults.mockResolvedValue({
//         currentValue: { unit: 'count', value: 100 }
//       })
// 
//       await controller.getKPIResults('denied_claims', {
//         dateRange,
//         organizationIds: [],
//         operation: 'sum'
//       })
// 
//       expect(mockkpiOrganizationIdsValidation).toHaveBeenCalledWith([])
//       expect(mockKpiServiceInstance.getResults).toHaveBeenCalledWith(
//         'denied_claims',
//         expect.objectContaining({
//           organizationIds: ['validated-org-1', 'validated-org-2']
//         })
//       )
//     })
// 
//     it('should handle requests without organization IDs', async () => {
//       mockKpiServiceInstance.getResults.mockResolvedValue({
//         currentValue: { unit: 'percentage', value: 85 }
//       })
// 
//       const result = await controller.getKPIResults(
//         'revenue_recollection_rate',
//         {
//           dateRange,
//           operation: 'avg'
//         }
//       )
// 
//       expect(result.currentValue?.value).toBe(85)
//       expect(mockKpiServiceInstance.getResults).toHaveBeenCalledWith(
//         'revenue_recollection_rate',
//         expect.objectContaining({
//           operation: 'avg'
//         })
//       )
//     })
//   })
// })
