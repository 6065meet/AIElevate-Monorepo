// import bodyParser from 'body-parser'
// import express, { type Express } from 'express'
// import request from 'supertest'

// // Mock the KpiController before any imports
// const mockGetKPIResults = jest.fn()
// const mockGetWelcomeKPI = jest.fn()
// jest.mock('../../controllers/KpiController', () => ({
//   KpiController: jest.fn().mockImplementation(() => ({
//     getKPIResults: mockGetKPIResults,
//     getWelcomeKPI: mockGetWelcomeKPI
//   }))
// }))

// // Mock express-rate-limit to prevent rate limiting in tests
// jest.mock(
//   'express-rate-limit',
//   () => () => (req: any, res: any, next: any) => next()
// )

// // Mock requireAuth middleware
// jest.mock('../../middlewares/requireAuth', () => ({
//   requireAuth: (req: any, res: any, next: any) => {
//     req.user = { id: 'test-user' }
//     next()
//   }
// }))

// // Mock logger
// jest.mock('../../lib/logger')

// import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
// import { kpiRouter } from '../../routes/kpi'

// describe('KPI Routes', () => {
//   let app: Express

//   beforeAll(() => {
//     app = express()
//     app.use(bodyParser.json())
//     app.use('/kpi', kpiRouter)
//   })

//   beforeEach(() => {
//     jest.clearAllMocks()
//   })

//   describe('POST /kpi/welcome', () => {
//     it('should return welcome message for users without EHR connection', async () => {
//       const mockResponse: DashboardDomain.DashboardWelcomeKpiGetResponse = {
//         messageType: 'no_ehr_connection',
//         data: {}
//       }

//       mockGetWelcomeKPI.mockResolvedValue(mockResponse)

//       const response = await request(app)
//         .post('/kpi/welcome')
//         .send({
//           organizationIds: ['org1'],
//           dateRange: { start: '2025-09-01', end: '2025-09-30' }
//         })

//       expect(response.status).toBe(200)
//       expect(response.body.messageType).toBe('no_ehr_connection')
//       expect(mockGetWelcomeKPI).toHaveBeenCalledWith(
//         ['org1'],
//         { start: '2025-09-01', end: '2025-09-30' },
//         { messageType: undefined }
//       )
//     })

//     it('should return highest claim information when available', async () => {
//       const mockResponse: DashboardDomain.DashboardWelcomeKpiGetResponse = {
//         messageType: 'highest_claim',
//         data: {
//           highestClaim: {
//             claimId: 'claim-12345',
//             claimAmount: 25000
//           },
//           potentialRevenue: {
//             selectedDateRangeAmount: {
//               dateRange: { start: '2025-09-01', end: '2025-09-30' },
//               amount: 150000
//             },
//             lastYearAmount: {
//               dateRange: { start: '2024-09-01', end: '2024-09-30' },
//               amount: 1800000
//             }
//           }
//         }
//       }

//       mockGetWelcomeKPI.mockResolvedValue(mockResponse)

//       const response = await request(app)
//         .post('/kpi/welcome')
//         .send({
//           organizationIds: ['org1', 'org2'],
//           dateRange: { start: '2025-09-01', end: '2025-09-30' }
//         })

//       expect(response.status).toBe(200)
//       expect(response.body.data.highestClaim.claimAmount).toBe(25000)
//       expect(
//         response.body.data.potentialRevenue.selectedDateRangeAmount.amount
//       ).toBe(150000)
//     })

//     it('should handle invalid request data', async () => {
//       const response = await request(app)
//         .post('/kpi/welcome')
//         .send({
//           organizationIds: ['org1']
//           // Missing dateRange
//         })

//       expect(response.status).toBe(400)
//       expect(response.body.error).toBe('Request body validation failed')
//     })
//   })

//   describe('POST /kpi/:kpi', () => {
//     const validRequest = {
//       dateRange: { start: '2025-09-01', end: '2025-09-30' },
//       organizationIds: ['org1', 'org2'],
//       operation: 'sum'
//     }

//     it('should return total revenue for healthcare organization', async () => {
//       const mockResponse: DashboardDomain.DashboardKpiGetResponse = {
//         currentValue: { unit: 'currency', value: 750000 }
//       }

//       mockGetKPIResults.mockResolvedValue(mockResponse)

//       const response = await request(app)
//         .post('/kpi/total_revenue')
//         .send(validRequest)

//       expect(response.status).toBe(200)
//       expect(response.body.currentValue.value).toBe(750000)
//       expect(response.body.currentValue.unit).toBe('currency')
//       expect(mockGetKPIResults).toHaveBeenCalledWith(
//         'total_revenue',
//         validRequest
//       )
//     })

//     it('should return potential revenue with payer breakdown', async () => {
//       const mockResponse: DashboardDomain.DashboardKpiGetResponse = {
//         currentValue: { unit: 'currency', value: 500000 },
//         chartData: {
//           data: [
//             {
//               label: 'BlueCross BlueShield',
//               currentValue: { unit: 'currency', value: 300000 },
//               data: []
//             },
//             {
//               label: 'UnitedHealthcare',
//               currentValue: { unit: 'currency', value: 200000 },
//               data: []
//             }
//           ]
//         }
//       }

//       mockGetKPIResults.mockResolvedValue(mockResponse)

//       const response = await request(app)
//         .post('/kpi/potential_revenue')
//         .send({
//           ...validRequest,
//           series: { groupBy: 'payer' }
//         })

//       expect(response.status).toBe(200)
//       expect(response.body.currentValue.value).toBe(500000)
//       expect(response.body.chartData.data).toHaveLength(2)
//       expect(response.body.chartData.data[0].label).toBe('BlueCross BlueShield')
//     })

//     it('should compare current month to previous month revenue', async () => {
//       const mockResponse: DashboardDomain.DashboardKpiGetResponse = {
//         currentValue: { unit: 'currency', value: 450000 },
//         comparisonValue: { unit: 'currency', value: 380000 }
//       }

//       mockGetKPIResults.mockResolvedValue(mockResponse)

//       const response = await request(app)
//         .post('/kpi/total_revenue')
//         .send({
//           ...validRequest,
//           comparison: { start: '2025-08-01', end: '2025-08-31' }
//         })

//       expect(response.status).toBe(200)
//       expect(response.body.currentValue.value).toBe(450000)
//       expect(response.body.comparisonValue.value).toBe(380000)
//     })

//     it('should return denied claims count', async () => {
//       const mockResponse: DashboardDomain.DashboardKpiGetResponse = {
//         currentValue: { unit: 'count', value: 125 }
//       }

//       mockGetKPIResults.mockResolvedValue(mockResponse)

//       const response = await request(app)
//         .post('/kpi/denied_claims')
//         .send(validRequest)

//       expect(response.status).toBe(200)
//       expect(response.body.currentValue.value).toBe(125)
//       expect(response.body.currentValue.unit).toBe('count')
//     })

//     it('should return revenue recollection rate as percentage', async () => {
//       const mockResponse: DashboardDomain.DashboardKpiGetResponse = {
//         currentValue: { unit: 'percentage', value: 87.5 }
//       }

//       mockGetKPIResults.mockResolvedValue(mockResponse)

//       const response = await request(app)
//         .post('/kpi/revenue_recollection_rate')
//         .send({
//           dateRange: { start: '2025-09-01', end: '2025-09-30' },
//           operation: 'avg'
//         })

//       expect(response.status).toBe(200)
//       expect(response.body.currentValue.value).toBe(87.5)
//       expect(response.body.currentValue.unit).toBe('percentage')
//     })

//     it('should handle all supported KPI types', async () => {
//       const kpiTypes = [
//         'total_revenue',
//         'potential_revenue',
//         'denied_claims',
//         'claim_value',
//         'accounts_receivable',
//         'write_off_ratio'
//       ]

//       const mockResponse: DashboardDomain.DashboardKpiGetResponse = {
//         currentValue: { unit: 'currency', value: 100000 }
//       }

//       mockGetKPIResults.mockResolvedValue(mockResponse)

//       for (const kpiType of kpiTypes) {
//         const response = await request(app)
//           .post(`/kpi/${kpiType}`)
//           .send(validRequest)

//         expect(response.status).toBe(200)
//         expect(mockGetKPIResults).toHaveBeenCalledWith(kpiType, validRequest)
//       }
//     })

//     it('should handle service errors gracefully', async () => {
//       mockGetKPIResults.mockRejectedValue(
//         new Error('Database connection failed')
//       )

//       const response = await request(app)
//         .post('/kpi/total_revenue')
//         .send(validRequest)

//       expect(response.status).toBe(500)
//     })
//   })
// })
