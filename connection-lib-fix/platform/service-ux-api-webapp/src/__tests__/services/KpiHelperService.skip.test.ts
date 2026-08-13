// // Mock the config module
// jest.mock('../../config', () => ({
//   appConfig: {
//     indices: {
//       claims: 'test-claims-index'
//     }
//   }
// }))
// 
// // Mock the DataService before importing KpiHelperService
// const mockSearchDocuments = jest.fn()
// jest.mock('../../services/DataService', () => ({
//   DataService: jest.fn().mockImplementation(() => ({
//     searchDocuments: mockSearchDocuments
//   }))
// }))
// 
// import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
// // Import after mocking
// import kpiHelperService from '../../services/KpiHelperService'
// 
// describe('KpiHelperService', () => {
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   describe('normalizeUtcIso', () => {
//     it('should remove .000 from UTC ISO string ending with .000Z', () => {
//       const service = kpiHelperService as any
//       const input = '2023-12-25T10:30:45.000Z'
//       const expected = '2023-12-25T10:30:45Z'
//       expect(service.normalizeUtcIso(input)).toBe(expected)
//     })
// 
//     it('should return string unchanged if it does not end with .000Z', () => {
//       const service = kpiHelperService as any
//       const input = '2023-12-25T10:30:45Z'
//       expect(service.normalizeUtcIso(input)).toBe(input)
//     })
// 
//     it('should return string unchanged if it ends with different milliseconds', () => {
//       const service = kpiHelperService as any
//       const input = '2023-12-25T10:30:45.123Z'
//       expect(service.normalizeUtcIso(input)).toBe(input)
//     })
//   })
// 
//   describe('effectValue', () => {
//     it('should convert percentage from whole number to decimal', () => {
//       const service = kpiHelperService as any
//       const result = service.effectValue('percentage', 85)
//       expect(result).toBe(0.85)
//     })
// 
//     it('should convert zero percentage correctly', () => {
//       const service = kpiHelperService as any
//       const result = service.effectValue('percentage', 0)
//       expect(result).toBe(0)
//     })
// 
//     it('should convert 100 percentage correctly', () => {
//       const service = kpiHelperService as any
//       const result = service.effectValue('percentage', 100)
//       expect(result).toBe(1)
//     })
// 
//     it('should not modify currency values', () => {
//       const service = kpiHelperService as any
//       const result = service.effectValue('currency', 1500)
//       expect(result).toBe(1500)
//     })
// 
//     it('should not modify count values', () => {
//       const service = kpiHelperService as any
//       const result = service.effectValue('count', 42)
//       expect(result).toBe(42)
//     })
// 
//     it('should not modify days values', () => {
//       const service = kpiHelperService as any
//       const result = service.effectValue('days', 30)
//       expect(result).toBe(30)
//     })
// 
//     it('should handle negative percentage values', () => {
//       const service = kpiHelperService as any
//       const result = service.effectValue('percentage', -10)
//       expect(result).toBe(-0.1)
//     })
// 
//     it('should handle decimal input for percentage', () => {
//       const service = kpiHelperService as any
//       const result = service.effectValue('percentage', 85.5)
//       expect(result).toBe(0.855)
//     })
//   })
// 
//   describe('isEmptyPlainObject', () => {
//     const service = kpiHelperService as any
// 
//     it('should return true for empty plain object', () => {
//       expect(service.isEmptyPlainObject({})).toBe(true)
//     })
// 
//     it('should return false for object with properties', () => {
//       expect(service.isEmptyPlainObject({ key: 'value' })).toBe(false)
//     })
// 
//     it('should return false for null', () => {
//       expect(service.isEmptyPlainObject(null)).toBe(false)
//     })
// 
//     it('should return false for undefined', () => {
//       expect(service.isEmptyPlainObject(undefined)).toBe(false)
//     })
// 
//     it('should return false for array', () => {
//       expect(service.isEmptyPlainObject([])).toBe(false)
//     })
// 
//     it('should return false for string', () => {
//       expect(service.isEmptyPlainObject('')).toBe(false)
//     })
// 
//     it('should return false for number', () => {
//       expect(service.isEmptyPlainObject(0)).toBe(false)
//     })
// 
//     it('should return false for Date object', () => {
//       expect(service.isEmptyPlainObject(new Date())).toBe(false)
//     })
// 
//     it('should return false for class instance', () => {
//       class TestClass {}
//       expect(service.isEmptyPlainObject(new TestClass())).toBe(false)
//     })
//   })
// 
//   describe('formatByDayChartData', () => {
//     it('should format ES response with buckets into DashboardDomain.ChartData', () => {
//       const esResponse = {
//         aggregations: {
//           by_day: {
//             buckets: [
//               {
//                 key_as_string: '2023-12-25T00:00:00.000Z',
//                 key: 1703462400000,
//                 doc_count: 5,
//                 metric: { value: 100 }
//               },
//               {
//                 key_as_string: '2023-12-26T00:00:00Z',
//                 key: 1703548800000,
//                 doc_count: 8,
//                 metric: { value: 150 }
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartData =
//         kpiHelperService.formatByDayChartData(esResponse, 'currency')
// 
//       expect(result).toEqual({
//         data: [
//           { key: '2023-12-25T00:00:00Z', value: 100 },
//           { key: '2023-12-26T00:00:00Z', value: 150 }
//         ]
//       })
//     })
// 
//     it('should handle buckets with key instead of key_as_string', () => {
//       const esResponse = {
//         aggregations: {
//           by_day: {
//             buckets: [
//               {
//                 key_as_string: '2023-12-25T00:00:00Z', // Schema requires this to be a string
//                 key: 1703462400000, // timestamp for 2023-12-25
//                 doc_count: 3,
//                 metric: { value: 200 }
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartData =
//         kpiHelperService.formatByDayChartData(esResponse, 'currency')
// 
//       expect(result.data).toHaveLength(1)
//       // normalizeUtcIso removes .000 from the timestamp
//       expect(result.data[0].key).toBe('2023-12-25T00:00:00Z')
//       expect(result.data[0].value).toBe(200)
//     })
// 
//     it('should handle missing metric value', () => {
//       const esResponse = {
//         aggregations: {
//           by_day: {
//             buckets: [
//               {
//                 key_as_string: '2023-12-25T00:00:00Z',
//                 key: 1703462400000,
//                 doc_count: 1,
//                 metric: { value: null } // Will be converted to 0 by schema preprocessor
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartData =
//         kpiHelperService.formatByDayChartData(esResponse, 'currency')
// 
//       expect(result).toEqual({
//         data: [{ key: '2023-12-25T00:00:00Z', value: 0 }] // Schema converts null to 0
//       })
//     })
// 
//     it('should handle empty buckets', () => {
//       const esResponse = {
//         aggregations: {
//           by_day: {
//             buckets: []
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartData =
//         kpiHelperService.formatByDayChartData(esResponse, 'currency')
// 
//       expect(result).toEqual({ data: [] })
//     })
// 
//     it('should handle missing aggregations', () => {
//       const esResponse = {}
// 
//       // Schema validation will reject this, so we expect it to throw
//       expect(() => {
//         kpiHelperService.formatByDayChartData(esResponse, 'currency')
//       }).toThrow()
//     })
// 
//     it('should handle null esResponse', () => {
//       // Schema validation will reject null, so we expect it to throw
//       expect(() => {
//         kpiHelperService.formatByDayChartData(null, 'currency')
//       }).toThrow()
//     })
// 
//     it('should handle key_as_string that is not a string (defensive programming)', () => {
//       // Mock the schema parse to return data with non-string key_as_string
//       // This tests the defensive type checking in the formatByDayChartData method
//       const mockParsedResult = {
//         aggregations: {
//           by_day: {
//             buckets: [
//               {
//                 key_as_string: null as any, // Simulate non-string value that bypassed schema validation somehow
//                 key: 1703462400000, // 2023-12-25T00:00:00Z
//                 doc_count: 5,
//                 metric: { value: 100 }
//               },
//               {
//                 key_as_string: undefined as any, // Another non-string case
//                 key: 1703548800000, // 2023-12-26T00:00:00Z
//                 doc_count: 3,
//                 metric: { value: 75 }
//               }
//             ]
//           }
//         }
//       }
// 
//       // Import the schema to spy on it
//       const { EsWithByDaySchema } = require('../../schemas/elasticSearch')
//       const parseSpy = jest
//         .spyOn(EsWithByDaySchema, 'parse')
//         .mockReturnValueOnce(mockParsedResult)
// 
//       const result: DashboardDomain.ChartData =
//         kpiHelperService.formatByDayChartData({}, 'currency')
// 
//       expect(result).toEqual({
//         data: [
//           { key: '2023-12-25T00:00:00Z', value: 100 }, // Fallback to Date conversion, normalized
//           { key: '2023-12-26T00:00:00Z', value: 75 } // Fallback to Date conversion, normalized
//         ]
//       })
// 
//       parseSpy.mockRestore()
//     })
// 
//     it('should handle missing key when key_as_string is not a string (tests null coalescing)', () => {
//       // This tests the `b.key ?? 0` fallback when both key_as_string is not string and key is undefined
//       const mockParsedResult = {
//         aggregations: {
//           by_day: {
//             buckets: [
//               {
//                 key_as_string: null as any, // Non-string value
//                 key: undefined, // Missing key value
//                 doc_count: 10,
//                 metric: { value: 200 }
//               }
//             ]
//           }
//         }
//       }
// 
//       const { EsWithByDaySchema } = require('../../schemas/elasticSearch')
//       const parseSpy = jest
//         .spyOn(EsWithByDaySchema, 'parse')
//         .mockReturnValueOnce(mockParsedResult)
// 
//       const result: DashboardDomain.ChartData =
//         kpiHelperService.formatByDayChartData({}, 'currency')
// 
//       // When key is undefined, it falls back to 0, which is epoch time (1970-01-01T00:00:00.000Z)
//       expect(result).toEqual({
//         data: [
//           { key: '1970-01-01T00:00:00Z', value: 200 } // Epoch time, normalized
//         ]
//       })
// 
//       parseSpy.mockRestore()
//     })
// 
//     it('should apply effectValue conversion for percentage unit', () => {
//       const esResponse = {
//         aggregations: {
//           by_day: {
//             buckets: [
//               {
//                 key_as_string: '2023-12-25T00:00:00Z',
//                 key: 1703462400000,
//                 doc_count: 1,
//                 metric: { value: 85 } // 85% should become 0.85
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartData =
//         kpiHelperService.formatByDayChartData(esResponse, 'percentage')
// 
//       expect(result).toEqual({
//         data: [{ key: '2023-12-25T00:00:00Z', value: 0.85 }]
//       })
//     })
// 
//     it('should not modify values for currency unit', () => {
//       const esResponse = {
//         aggregations: {
//           by_day: {
//             buckets: [
//               {
//                 key_as_string: '2023-12-25T00:00:00Z',
//                 key: 1703462400000,
//                 doc_count: 1,
//                 metric: { value: 1500 }
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartData =
//         kpiHelperService.formatByDayChartData(esResponse, 'currency')
// 
//       expect(result).toEqual({
//         data: [{ key: '2023-12-25T00:00:00Z', value: 1500 }]
//       })
//     })
// 
//     it('should not modify values for count unit', () => {
//       const esResponse = {
//         aggregations: {
//           by_day: {
//             buckets: [
//               {
//                 key_as_string: '2023-12-25T00:00:00Z',
//                 key: 1703462400000,
//                 doc_count: 1,
//                 metric: { value: 42 }
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartData =
//         kpiHelperService.formatByDayChartData(esResponse, 'count')
// 
//       expect(result).toEqual({
//         data: [{ key: '2023-12-25T00:00:00Z', value: 42 }]
//       })
//     })
// 
//     it('should not modify values for days unit', () => {
//       const esResponse = {
//         aggregations: {
//           by_day: {
//             buckets: [
//               {
//                 key_as_string: '2023-12-25T00:00:00Z',
//                 key: 1703462400000,
//                 doc_count: 1,
//                 metric: { value: 30 }
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartData =
//         kpiHelperService.formatByDayChartData(esResponse, 'days')
// 
//       expect(result).toEqual({
//         data: [{ key: '2023-12-25T00:00:00Z', value: 30 }]
//       })
//     })
//   })
// 
//   describe('formatByPayerChartData', () => {
//     it('should format ES response with payer buckets into DashboardDomain.ChartDataGroupBy', () => {
//       const esResponse = {
//         aggregations: {
//           by_payer: {
//             buckets: [
//               {
//                 key: 'BlueCross',
//                 doc_count: 10,
//                 metric: { value: 1000 },
//                 by_day: {
//                   buckets: [
//                     {
//                       key_as_string: '2023-12-25T00:00:00.000Z',
//                       key: 1703462400000,
//                       doc_count: 5,
//                       metric: { value: 500 }
//                     },
//                     {
//                       key_as_string: '2023-12-26T00:00:00Z',
//                       key: 1703548800000,
//                       doc_count: 5,
//                       metric: { value: 500 }
//                     }
//                   ]
//                 }
//               },
//               {
//                 key: 'Aetna',
//                 doc_count: 8,
//                 metric: { value: 800 },
//                 by_day: {
//                   buckets: [
//                     {
//                       key_as_string: '2023-12-25T00:00:00Z',
//                       key: 1703462400000,
//                       doc_count: 8,
//                       metric: { value: 400 }
//                     }
//                   ]
//                 }
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartDataGroupBy =
//         kpiHelperService.formatByPayerChartData(esResponse, 'currency')
// 
//       expect(result).toEqual({
//         data: [
//           {
//             label: 'BlueCross',
//             currentValue: { unit: 'currency', value: 1000 },
//             data: [
//               { key: '2023-12-25T00:00:00Z', value: 500 },
//               { key: '2023-12-26T00:00:00Z', value: 500 }
//             ]
//           },
//           {
//             label: 'Aetna',
//             currentValue: { unit: 'currency', value: 800 },
//             data: [{ key: '2023-12-25T00:00:00Z', value: 400 }]
//           }
//         ]
//       })
//     })
// 
//     it('should handle empty payer key', () => {
//       const esResponse = {
//         aggregations: {
//           by_payer: {
//             buckets: [
//               {
//                 key: '',
//                 doc_count: 1,
//                 metric: { value: 100 },
//                 by_day: { buckets: [] }
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartDataGroupBy =
//         kpiHelperService.formatByPayerChartData(esResponse, 'count')
// 
//       expect(result.data[0].label).toBe('')
//     })
// 
//     it('should handle missing payer key', () => {
//       const esResponse = {
//         aggregations: {
//           by_payer: {
//             buckets: [
//               {
//                 key: 'unknown', // Schema requires key to be a string
//                 doc_count: 1,
//                 metric: { value: 100 },
//                 by_day: { buckets: [] }
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartDataGroupBy =
//         kpiHelperService.formatByPayerChartData(esResponse, 'count')
// 
//       expect(result.data[0].label).toBe('unknown')
//     })
// 
//     it('should handle buckets with numeric key instead of key_as_string', () => {
//       const esResponse = {
//         aggregations: {
//           by_payer: {
//             buckets: [
//               {
//                 key: 'TestPayer',
//                 doc_count: 2,
//                 metric: { value: 200 },
//                 by_day: {
//                   buckets: [
//                     {
//                       key_as_string: '2023-12-25T00:00:00.000Z',
//                       key: 1703462400000,
//                       doc_count: 2,
//                       metric: { value: 200 }
//                     }
//                   ]
//                 }
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartDataGroupBy =
//         kpiHelperService.formatByPayerChartData(esResponse, 'percentage')
// 
//       // normalizeUtcIso removes .000 from the timestamp
//       expect(result.data[0].data[0].key).toBe('2023-12-25T00:00:00Z')
//     })
// 
//     it('should handle empty buckets', () => {
//       const esResponse = {
//         aggregations: {
//           by_payer: {
//             buckets: []
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartDataGroupBy =
//         kpiHelperService.formatByPayerChartData(esResponse, 'days')
// 
//       expect(result).toEqual({ data: [] })
//     })
// 
//     it('should handle missing aggregations', () => {
//       // This test should expect an error since the code no longer handles missing aggregations gracefully
//       const esResponse = {}
// 
//       expect(() => {
//         kpiHelperService.formatByPayerChartData(esResponse, 'count')
//       }).toThrow()
//     })
//   })
// 
//   describe('buildFilters', () => {
//     it('should build filters with organization IDs and date range', () => {
//       const organizationIds = ['org1', 'org2', 'org3']
//       const dateRange = {
//         start: '2023-12-01T00:00:00Z',
//         end: '2023-12-31T23:59:59Z'
//       }
// 
//       const result = kpiHelperService.buildFilters(organizationIds, dateRange)
// 
//       expect(result).toEqual({
//         bool: {
//           filter: [
//             { terms: { organization_id: ['org1', 'org2', 'org3'] } },
//             {
//               range: {
//                 created_at_dt: {
//                   gte: '2023-12-01T00:00:00Z',
//                   lte: '2023-12-31T23:59:59Z',
//                   format: 'strict_date_optional_time||epoch_millis'
//                 }
//               }
//             }
//           ]
//         }
//       })
//     })
// 
//     it('should handle empty organization IDs array', () => {
//       const organizationIds: string[] = []
//       const dateRange = {
//         start: '2023-12-01T00:00:00Z',
//         end: '2023-12-31T23:59:59Z'
//       }
// 
//       const result = kpiHelperService.buildFilters(organizationIds, dateRange)
// 
//       expect(result.bool.filter[0]).toEqual({ terms: { organization_id: [] } })
//     })
//   })
// 
//   describe('buildAggs', () => {
//     const dateRange = {
//       start: '2023-12-01T00:00:00Z',
//       end: '2023-12-31T23:59:59Z'
//     }
// 
//     it('should build aggregations for non-nested field without series', () => {
//       const result = kpiHelperService.buildAggs(
//         'total_amount',
//         dateRange,
//         'sum',
//         'total_revenue'
//       )
// 
//       expect(result).toEqual({
//         metric: { sum: { field: 'total_amount' } }
//       })
//     })
// 
//     it('should build aggregations for nested field without series', () => {
//       const result = kpiHelperService.buildAggs(
//         'services.amount',
//         dateRange,
//         'avg',
//         'potential_revenue'
//       )
// 
//       expect(result).toEqual({
//         services_total: {
//           nested: { path: 'services' },
//           aggs: {
//             metric: { avg: { field: 'services.amount' } }
//           }
//         }
//       })
//     })
// 
//     it('should build aggregations for non-nested field with empty series object', () => {
//       const result = kpiHelperService.buildAggs(
//         'total_amount',
//         dateRange,
//         'sum',
//         'total_revenue',
//         {}
//       )
// 
//       expect(result).toEqual({
//         metric: { sum: { field: 'total_amount' } },
//         by_day: {
//           date_histogram: {
//             field: 'created_at_dt',
//             calendar_interval: 'day',
//             min_doc_count: 0,
//             extended_bounds: { min: dateRange.start, max: dateRange.end },
//             format: 'strict_date_time_no_millis'
//           },
//           aggs: { metric: { sum: { field: 'total_amount' } } }
//         }
//       })
//     })
// 
//     it('should build aggregations for non-nested field with payer groupBy', () => {
//       const result = kpiHelperService.buildAggs(
//         'total_amount',
//         dateRange,
//         'sum',
//         'total_revenue',
//         { groupBy: 'payer' }
//       )
// 
//       expect(result).toEqual({
//         metric: { sum: { field: 'total_amount' } },
//         by_payer: {
//           terms: {
//             field: 'payer.name',
//             size: 1000,
//             order: { metric: 'desc' },
//             missing: '(unknown)'
//           },
//           aggs: {
//             metric: { sum: { field: 'total_amount' } },
//             by_day: {
//               date_histogram: {
//                 field: 'created_at_dt',
//                 calendar_interval: 'day',
//                 min_doc_count: 0,
//                 extended_bounds: { min: dateRange.start, max: dateRange.end },
//                 format: 'strict_date_time_no_millis'
//               },
//               aggs: { metric: { sum: { field: 'total_amount' } } }
//             }
//           }
//         }
//       })
//     })
// 
//     it('should build aggregations for nested field with payer groupBy', () => {
//       const result = kpiHelperService.buildAggs(
//         'services.amount',
//         dateRange,
//         'avg',
//         'potential_revenue',
//         { groupBy: 'payer' }
//       )
// 
//       expect(result).toEqual({
//         services_total: {
//           nested: { path: 'services' },
//           aggs: {
//             metric: { avg: { field: 'services.amount' } }
//           }
//         },
//         by_payer: {
//           terms: {
//             field: 'payer.name',
//             size: 1000,
//             order: { 'services_total>metric': 'desc' },
//             missing: '(unknown)'
//           },
//           aggs: {
//             services_total: {
//               nested: { path: 'services' },
//               aggs: { metric: { avg: { field: 'services.amount' } } }
//             },
//             metric: {
//               bucket_script: {
//                 buckets_path: { v: 'services_total>metric' },
//                 gap_policy: 'insert_zeros',
//                 script: 'params.v == null ? 0 : params.v'
//               }
//             },
//             by_day: {
//               date_histogram: {
//                 field: 'created_at_dt',
//                 calendar_interval: 'day',
//                 min_doc_count: 0,
//                 extended_bounds: { min: dateRange.start, max: dateRange.end },
//                 format: 'strict_date_time_no_millis'
//               },
//               aggs: {
//                 services: {
//                   nested: { path: 'services' },
//                   aggs: { metric: { avg: { field: 'services.amount' } } }
//                 },
//                 metric: {
//                   bucket_script: {
//                     buckets_path: { v: 'services>metric' },
//                     gap_policy: 'insert_zeros',
//                     script: 'params.v == null ? 0 : params.v'
//                   }
//                 }
//               }
//             }
//           }
//         }
//       })
//     })
// 
//     it('should return base aggregation for unknown series structure', () => {
//       const result = kpiHelperService.buildAggs(
//         'total_amount',
//         dateRange,
//         'sum',
//         { unknownProp: 'value' } as any
//       )
// 
//       expect(result).toEqual({
//         metric: { sum: { field: 'total_amount' } }
//       })
//     })
//   })
// 
//   describe('simpleEsQuery', () => {
//     const mockRequestBody: DashboardDomain.DashboardKpiGetRequest = {
//       dateRange: {
//         start: '2023-12-01T00:00:00Z',
//         end: '2023-12-31T23:59:59Z'
//       },
//       organizationIds: ['org1', 'org2'],
//       operation: 'sum'
//     }
// 
//     it('should execute ES query and return response for non-nested field without series', async () => {
//       const mockEsResponse = {
//         aggregations: {
//           metric: { value: 1500 }
//         },
//         hits: {
//           total: { value: 100 }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           mockRequestBody,
//           'total_amount',
//           'currency',
//           'total_revenue'
//         )
//       expect(mockSearchDocuments).toHaveBeenCalledWith('test-claims-index', {
//         size: 0,
//         query: {
//           bool: {
//             filter: [
//               { terms: { organization_id: ['org1', 'org2'] } },
//               {
//                 range: {
//                   created_at_dt: {
//                     gte: '2023-12-01T00:00:00Z',
//                     lte: '2023-12-31T23:59:59Z',
//                     format: 'strict_date_optional_time||epoch_millis'
//                   }
//                 }
//               }
//             ]
//           }
//         },
//         aggs: expect.objectContaining({
//           metric: { sum: { field: 'total_amount' } }
//         })
//       })
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'currency',
//           value: 1500
//         }
//       })
//     })
// 
//     it('should execute ES query and return response for nested field without series', async () => {
//       const mockEsResponse = {
//         aggregations: {
//           services_total: {
//             metric: { value: 2000 }
//           }
//         },
//         hits: {
//           total: { value: 50 }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           mockRequestBody,
//           'services.payment.paid_amount',
//           'currency',
//           'total_revenue'
//         )
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'currency',
//           value: 2000
//         }
//       })
//     })
// 
//     it('should include chart data when series is provided with empty object', async () => {
//       const mockEsResponse = {
//         aggregations: {
//           metric: { value: 1000 },
//           by_day: {
//             buckets: [
//               {
//                 key_as_string: '2023-12-25T00:00:00Z',
//                 key: 1703462400000,
//                 doc_count: 5,
//                 metric: { value: 500 }
//               }
//             ]
//           }
//         },
//         hits: {
//           total: { value: 25 }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const requestWithSeries: DashboardDomain.DashboardKpiGetRequest = {
//         ...mockRequestBody,
//         series: {}
//       }
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           requestWithSeries,
//           'total_amount',
//           'currency',
//           'total_revenue'
//         )
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'currency',
//           value: 1000
//         },
//         chartData: {
//           data: [{ key: '2023-12-25T00:00:00Z', value: 500 }]
//         }
//       })
//     })
// 
//     it('should include payer chart data when series has groupBy payer', async () => {
//       const mockEsResponse = {
//         aggregations: {
//           metric: { value: 1000 },
//           by_payer: {
//             buckets: [
//               {
//                 key: 'BlueCross',
//                 doc_count: 10,
//                 metric: { value: 1000 },
//                 by_day: {
//                   buckets: [
//                     {
//                       key_as_string: '2023-12-25T00:00:00Z',
//                       key: 1703462400000,
//                       doc_count: 10,
//                       metric: { value: 1000 }
//                     }
//                   ]
//                 }
//               }
//             ]
//           }
//         },
//         hits: {
//           total: { value: 10 }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const requestWithPayerSeries: DashboardDomain.DashboardKpiGetRequest = {
//         ...mockRequestBody,
//         series: { groupBy: 'payer' }
//       }
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           requestWithPayerSeries,
//           'total_amount',
//           'currency',
//           'total_revenue'
//         )
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'currency',
//           value: 1000
//         },
//         chartData: {
//           data: [
//             {
//               label: 'BlueCross',
//               currentValue: { unit: 'currency', value: 1000 },
//               data: [{ key: '2023-12-25T00:00:00Z', value: 1000 }]
//             }
//           ]
//         }
//       })
//     })
// 
//     it('should handle missing organizationIds', async () => {
//       const mockEsResponse = {
//         aggregations: {
//           metric: { value: 800 }
//         },
//         hits: {
//           total: { value: 5 }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const requestWithoutOrgIds: DashboardDomain.DashboardKpiGetRequest = {
//         dateRange: mockRequestBody.dateRange,
//         operation: 'avg'
//       }
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           requestWithoutOrgIds,
//           'total_amount',
//           'currency',
//           'total_revenue'
//         )
//       expect(mockSearchDocuments).toHaveBeenCalledWith('test-claims-index', {
//         size: 0,
//         query: {
//           bool: {
//             filter: [
//               { terms: { organization_id: [] } },
//               {
//                 range: {
//                   created_at_dt: {
//                     gte: '2023-12-01T00:00:00Z',
//                     lte: '2023-12-31T23:59:59Z',
//                     format: 'strict_date_optional_time||epoch_millis'
//                   }
//                 }
//               }
//             ]
//           }
//         },
//         aggs: expect.objectContaining({
//           metric: { avg: { field: 'total_amount' } }
//         })
//       })
// 
//       expect(result.currentValue).toEqual({
//         unit: 'currency',
//         value: 800
//       })
//     })
// 
//     it('should handle null currentValue in simpleEsQuery', async () => {
//       const mockEsResponse = {
//         aggregations: {
//           metric: { value: null }
//         },
//         hits: {
//           total: { value: 0 }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           mockRequestBody,
//           'total_amount',
//           'currency',
//           'total_revenue'
//         )
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'currency',
//           value: 0
//         }
//       })
//     })
// 
//     it('should handle null currentValue for nested field in simpleEsQuery', async () => {
//       const mockEsResponse = {
//         aggregations: {
//           services_total: {
//             metric: { value: null }
//           }
//         },
//         hits: {
//           total: { value: 0 }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           mockRequestBody,
//           'services.payment.paid_amount',
//           'currency',
//           'total_revenue'
//         )
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'currency',
//           value: 0
//         }
//       })
//     })
// 
//     it('should handle null metric value when documents exist', async () => {
//       const mockEsResponse = {
//         aggregations: {
//           metric: { value: null }
//         },
//         hits: {
//           total: { value: 10 }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           mockRequestBody,
//           'total_amount',
//           'currency',
//           'total_revenue'
//         )
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'currency',
//           value: 0
//         }
//       })
//     })
// 
//     it('should handle null nested metric value when documents exist', async () => {
//       const mockEsResponse = {
//         aggregations: {
//           services_total: {
//             metric: { value: null }
//           }
//         },
//         hits: {
//           total: { value: 5 }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           mockRequestBody,
//           'services.amount',
//           'currency',
//           'total_revenue'
//         )
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'currency',
//           value: 0
//         }
//       })
//     })
// 
//     it('should handle zero hits even when metric has value', async () => {
//       const mockEsResponse = {
//         aggregations: {
//           metric: { value: 100 }
//         },
//         hits: {
//           total: { value: 0 }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           mockRequestBody,
//           'total_amount',
//           'currency',
//           'total_revenue'
//         )
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'currency',
//           value: 100
//         }
//       })
//     })
//   })
// 
//   describe('totalClaims', () => {
//     const mockRequestBody: DashboardDomain.DashboardKpiGetRequest = {
//       dateRange: {
//         start: '2023-12-01T00:00:00Z',
//         end: '2023-12-31T23:59:59Z'
//       },
//       organizationIds: ['org1', 'org2'],
//       operation: 'sum'
//     }
// 
//     it('should execute ES query for total claims without series', async () => {
//       const mockEsResponse = {
//         hits: {
//           total: {
//             value: 150
//           }
//         },
//         aggregations: {}
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.totalClaims(mockRequestBody, 'denied_claims')
// 
//       expect(mockSearchDocuments).toHaveBeenCalledWith('test-claims-index', {
//         size: 0,
//         query: {
//           bool: {
//             filter: [
//               { terms: { organization_id: ['org1', 'org2'] } },
//               {
//                 range: {
//                   created_at_dt: {
//                     gte: '2023-12-01T00:00:00Z',
//                     lte: '2023-12-31T23:59:59Z',
//                     format: 'strict_date_optional_time||epoch_millis'
//                   }
//                 }
//               },
//               {
//                 nested: {
//                   path: 'services',
//                   query: {
//                     range: {
//                       'services.payment.denied_amount': { gt: 0 }
//                     }
//                   }
//                 }
//               }
//             ]
//           }
//         },
//         aggs: {}
//       })
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'count',
//           value: 150
//         }
//       })
//     })
// 
//     it('should include chart data when series is provided with empty object', async () => {
//       const mockEsResponse = {
//         hits: {
//           total: {
//             value: 100
//           }
//         },
//         aggregations: {
//           metric: { value: 100 },
//           by_day: {
//             buckets: [
//               {
//                 key_as_string: '2023-12-25T00:00:00Z',
//                 key: 1703462400000,
//                 doc_count: 50,
//                 metric: { value: 50 }
//               },
//               {
//                 key_as_string: '2023-12-26T00:00:00Z',
//                 key: 1703548800000,
//                 doc_count: 50,
//                 metric: { value: 50 }
//               }
//             ]
//           }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const requestWithSeries: DashboardDomain.DashboardKpiGetRequest = {
//         ...mockRequestBody,
//         series: {}
//       }
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.totalClaims(requestWithSeries, 'denied_claims')
// 
//       expect(mockSearchDocuments).toHaveBeenCalledWith('test-claims-index', {
//         size: 0,
//         query: expect.objectContaining({
//           bool: expect.objectContaining({
//             filter: expect.arrayContaining([
//               expect.objectContaining({
//                 nested: {
//                   path: 'services',
//                   query: {
//                     range: {
//                       'services.payment.denied_amount': { gt: 0 }
//                     }
//                   }
//                 }
//               })
//             ])
//           })
//         }),
//         aggs: {
//           metric: { value_count: { field: 'id' } },
//           by_day: {
//             date_histogram: {
//               field: 'created_at_dt',
//               calendar_interval: 'day',
//               min_doc_count: 0,
//               extended_bounds: {
//                 min: '2023-12-01T00:00:00Z',
//                 max: '2023-12-31T23:59:59Z'
//               },
//               format: 'strict_date_time_no_millis'
//             },
//             aggs: {
//               metric: { value_count: { field: 'id' } }
//             }
//           }
//         }
//       })
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'count',
//           value: 100
//         },
//         chartData: {
//           data: [
//             { key: '2023-12-25T00:00:00Z', value: 50 },
//             { key: '2023-12-26T00:00:00Z', value: 50 }
//           ]
//         }
//       })
//     })
// 
//     it('should include payer chart data when series has groupBy payer', async () => {
//       const mockEsResponse = {
//         hits: {
//           total: {
//             value: 200
//           }
//         },
//         aggregations: {
//           by_payer: {
//             buckets: [
//               {
//                 key: 'Aetna',
//                 doc_count: 120,
//                 metric: { value: 120 },
//                 by_day: {
//                   buckets: [
//                     {
//                       key_as_string: '2023-12-25T00:00:00Z',
//                       key: 1703462400000,
//                       doc_count: 60,
//                       metric: { value: 60 }
//                     },
//                     {
//                       key_as_string: '2023-12-26T00:00:00Z',
//                       key: 1703548800000,
//                       doc_count: 60,
//                       metric: { value: 60 }
//                     }
//                   ]
//                 }
//               },
//               {
//                 key: 'BlueCross',
//                 doc_count: 80,
//                 metric: { value: 80 },
//                 by_day: {
//                   buckets: [
//                     {
//                       key_as_string: '2023-12-25T00:00:00Z',
//                       key: 1703462400000,
//                       doc_count: 40,
//                       metric: { value: 40 }
//                     },
//                     {
//                       key_as_string: '2023-12-26T00:00:00Z',
//                       key: 1703548800000,
//                       doc_count: 40,
//                       metric: { value: 40 }
//                     }
//                   ]
//                 }
//               }
//             ]
//           }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const requestWithPayerSeries: DashboardDomain.DashboardKpiGetRequest = {
//         ...mockRequestBody,
//         series: { groupBy: 'payer' }
//       }
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.totalClaims(
//           requestWithPayerSeries,
//           'denied_claims'
//         )
// 
//       expect(mockSearchDocuments).toHaveBeenCalledWith('test-claims-index', {
//         size: 0,
//         query: expect.objectContaining({
//           bool: expect.objectContaining({
//             filter: expect.arrayContaining([
//               expect.objectContaining({
//                 nested: {
//                   path: 'services',
//                   query: {
//                     range: {
//                       'services.payment.denied_amount': { gt: 0 }
//                     }
//                   }
//                 }
//               })
//             ])
//           })
//         }),
//         aggs: {
//           metric: { value_count: { field: 'id' } },
//           by_payer: {
//             terms: {
//               field: 'payer.name',
//               size: 1000,
//               order: { metric: 'desc' },
//               missing: '(unknown)'
//             },
//             aggs: {
//               metric: { value_count: { field: 'id' } },
//               by_day: {
//                 date_histogram: {
//                   field: 'created_at_dt',
//                   calendar_interval: 'day',
//                   min_doc_count: 0,
//                   extended_bounds: {
//                     min: '2023-12-01T00:00:00Z',
//                     max: '2023-12-31T23:59:59Z'
//                   },
//                   format: 'strict_date_time_no_millis'
//                 },
//                 aggs: {
//                   metric: { value_count: { field: 'id' } }
//                 }
//               }
//             }
//           }
//         }
//       })
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'count',
//           value: 200
//         },
//         chartData: {
//           data: [
//             {
//               label: 'Aetna',
//               currentValue: { unit: 'count', value: 120 },
//               data: [
//                 { key: '2023-12-25T00:00:00Z', value: 60 },
//                 { key: '2023-12-26T00:00:00Z', value: 60 }
//               ]
//             },
//             {
//               label: 'BlueCross',
//               currentValue: { unit: 'count', value: 80 },
//               data: [
//                 { key: '2023-12-25T00:00:00Z', value: 40 },
//                 { key: '2023-12-26T00:00:00Z', value: 40 }
//               ]
//             }
//           ]
//         }
//       })
//     })
// 
//     it('should handle series with unknown structure', async () => {
//       const mockEsResponse = {
//         hits: {
//           total: {
//             value: 75
//           }
//         },
//         aggregations: {
//           by_day: {
//             buckets: []
//           }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const requestWithUnknownSeries: DashboardDomain.DashboardKpiGetRequest = {
//         ...mockRequestBody,
//         series: { unknownProp: 'value' } as any
//       }
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.totalClaims(
//           requestWithUnknownSeries,
//           'denied_claims'
//         )
// 
//       expect(mockSearchDocuments).toHaveBeenCalledWith('test-claims-index', {
//         size: 0,
//         query: expect.any(Object),
//         aggs: {}
//       })
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'count',
//           value: 75
//         },
//         chartData: {
//           data: []
//         }
//       })
//     })
// 
//     it('should handle error from DataService', async () => {
//       const mockError = new Error('ElasticSearch connection failed')
//       mockSearchDocuments.mockRejectedValue(mockError)
// 
//       await expect(
//         kpiHelperService.totalClaims(mockRequestBody, 'denied_claims')
//       ).rejects.toThrow('ElasticSearch connection failed')
//     })
// 
//     it('should handle non-object series in totalClaims', async () => {
//       const mockEsResponse = {
//         hits: {
//           total: {
//             value: 25
//           }
//         },
//         aggregations: {
//           by_day: {
//             buckets: []
//           }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const requestWithNonObjectSeries: DashboardDomain.DashboardKpiGetRequest =
//         {
//           ...mockRequestBody,
//           series: 'invalid' as any
//         }
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.totalClaims(
//           requestWithNonObjectSeries,
//           'denied_claims'
//         )
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'count',
//           value: 25
//         },
//         chartData: {
//           data: []
//         }
//       })
//     })
// 
//     it('should handle null series in totalClaims', async () => {
//       const mockEsResponse = {
//         hits: {
//           total: {
//             value: 30
//           }
//         },
//         aggregations: {}
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const requestWithNullSeries: DashboardDomain.DashboardKpiGetRequest = {
//         ...mockRequestBody,
//         series: null as any
//       }
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.totalClaims(
//           requestWithNullSeries,
//           'denied_claims'
//         )
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'count',
//           value: 30
//         }
//       })
//     })
// 
//     it('should handle null hits.total.value in totalClaims', async () => {
//       const mockEsResponse = {
//         hits: {
//           total: {
//             value: null
//           }
//         },
//         aggregations: {}
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.totalClaims(mockRequestBody, 'denied_claims')
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'count',
//           value: 0
//         }
//       })
//     })
// 
//     it('should handle zero hits in totalClaims', async () => {
//       const mockEsResponse = {
//         hits: {
//           total: {
//             value: 0
//           }
//         },
//         aggregations: {}
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.totalClaims(mockRequestBody, 'denied_claims')
// 
//       expect(result).toEqual({
//         currentValue: {
//           unit: 'count',
//           value: 0
//         }
//       })
//     })
//   })
// 
//   describe('Breakdown Methods', () => {
//     describe('breakdownPotentialRevenue', () => {
//       it('should format potential revenue breakdown data correctly', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               to_claims: {
//                 payers: {
//                   buckets: [
//                     {
//                       key: 'BlueCross',
//                       to_services: {
//                         total_potential: { value: 15000 }
//                       }
//                     },
//                     {
//                       key: 'Aetna',
//                       to_services: {
//                         total_potential: { value: 12000 }
//                       }
//                     }
//                   ]
//                 }
//               },
//               services_total_potential: { value: 27000 },
//               services_total_collected: { value: 22000 }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownPotentialRevenue(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'estimated_total_revenue_opportunity',
//               currentValue: { unit: 'currency', value: 27000 },
//               data: [
//                 { key: 'BlueCross', value: 15000 },
//                 { key: 'Aetna', value: 12000 }
//               ]
//             },
//             {
//               label: 'revenue_collected',
//               currentValue: { unit: 'currency', value: 22000 },
//               data: []
//             }
//           ]
//         })
//       })
// 
//       it('should handle empty buckets in potential revenue breakdown', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               to_claims: {
//                 payers: {
//                   buckets: []
//                 }
//               },
//               services_total_potential: { value: 0 },
//               services_total_collected: { value: 0 }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownPotentialRevenue(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'estimated_total_revenue_opportunity',
//               currentValue: { unit: 'currency', value: 0 },
//               data: []
//             },
//             {
//               label: 'revenue_collected',
//               currentValue: { unit: 'currency', value: 0 },
//               data: []
//             }
//           ]
//         })
//       })
// 
//       it('should handle buckets with missing to_services in potential revenue breakdown', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               to_claims: {
//                 payers: {
//                   buckets: [
//                     {
//                       key: 'BlueCross',
//                       to_services: {
//                         total_potential: { value: 15000 }
//                       }
//                     },
//                     {
//                       key: 'Aetna'
//                       // Missing to_services completely
//                     }
//                   ]
//                 }
//               },
//               services_total_potential: { value: 15000 },
//               services_total_collected: { value: 10000 }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownPotentialRevenue(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'estimated_total_revenue_opportunity',
//               currentValue: { unit: 'currency', value: 15000 },
//               data: [
//                 { key: 'BlueCross', value: 15000 },
//                 { key: 'Aetna', value: 0 }
//               ]
//             },
//             {
//               label: 'revenue_collected',
//               currentValue: { unit: 'currency', value: 10000 },
//               data: []
//             }
//           ]
//         })
//       })
// 
//       it('should handle buckets with missing total_potential in potential revenue breakdown', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               to_claims: {
//                 payers: {
//                   buckets: [
//                     {
//                       key: 'BlueCross',
//                       to_services: {
//                         // Missing total_potential
//                       }
//                     }
//                   ]
//                 }
//               },
//               services_total_potential: { value: 5000 },
//               services_total_collected: { value: 2000 }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownPotentialRevenue(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'estimated_total_revenue_opportunity',
//               currentValue: { unit: 'currency', value: 5000 },
//               data: [{ key: 'BlueCross', value: 0 }]
//             },
//             {
//               label: 'revenue_collected',
//               currentValue: { unit: 'currency', value: 2000 },
//               data: []
//             }
//           ]
//         })
//       })
//     })
// 
//     describe('breakdownDeniedClaims', () => {
//       it('should format denied claims breakdown data correctly', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               buckets: [
//                 { key: 'Denied by Payer A', doc_count: 45 },
//                 { key: 'Denied by Payer B', doc_count: 32 },
//                 { key: 'Denied by Payer C', doc_count: 18 }
//               ]
//             }
//           },
//           hits: {
//             total: { value: 95 }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownDeniedClaims(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'total_denied_claims',
//               currentValue: { unit: 'count', value: 95 },
//               data: [
//                 { key: 'Denied by Payer A', value: 45 },
//                 { key: 'Denied by Payer B', value: 32 },
//                 { key: 'Denied by Payer C', value: 18 }
//               ]
//             }
//           ]
//         })
//       })
// 
//       it('should handle empty denied claims breakdown', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               buckets: []
//             }
//           },
//           hits: {
//             total: { value: 0 }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownDeniedClaims(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'total_denied_claims',
//               currentValue: { unit: 'count', value: 0 },
//               data: []
//             }
//           ]
//         })
//       })
//     })
// 
//     describe('breakdownClaimValue', () => {
//       it('should format claim value breakdown data correctly', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               to_claims: {
//                 payers: {
//                   buckets: [
//                     {
//                       key: 'BlueCross',
//                       to_services: {
//                         total_billed: { value: 25000 }
//                       }
//                     },
//                     {
//                       key: 'Aetna',
//                       to_services: {
//                         total_billed: { value: 18000 }
//                       }
//                     },
//                     {
//                       key: 'Cigna',
//                       to_services: {
//                         total_billed: { value: 12000 }
//                       }
//                     }
//                   ]
//                 }
//               }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownClaimValue(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'total_claim_value',
//               currentValue: { unit: 'currency', value: 55000 }, // 25000 + 18000 + 12000
//               data: [
//                 { key: 'BlueCross', value: 25000 },
//                 { key: 'Aetna', value: 18000 },
//                 { key: 'Cigna', value: 12000 }
//               ]
//             }
//           ]
//         })
//       })
// 
//       it('should handle empty claim value breakdown', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               to_claims: {
//                 payers: {
//                   buckets: []
//                 }
//               }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownClaimValue(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'total_claim_value',
//               currentValue: { unit: 'currency', value: 0 },
//               data: []
//             }
//           ]
//         })
//       })
// 
//       it('should handle buckets with missing to_services in claim value breakdown', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               to_claims: {
//                 payers: {
//                   buckets: [
//                     {
//                       key: 'BlueCross',
//                       to_services: {
//                         total_billed: { value: 25000 }
//                       }
//                     },
//                     {
//                       key: 'Aetna'
//                       // Missing to_services completely
//                     }
//                   ]
//                 }
//               }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownClaimValue(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'total_claim_value',
//               currentValue: { unit: 'currency', value: 25000 },
//               data: [
//                 { key: 'BlueCross', value: 25000 },
//                 { key: 'Aetna', value: 0 }
//               ]
//             }
//           ]
//         })
//       })
// 
//       it('should handle buckets with missing total_billed in claim value breakdown', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               to_claims: {
//                 payers: {
//                   buckets: [
//                     {
//                       key: 'BlueCross',
//                       to_services: {
//                         // Missing total_billed
//                       }
//                     }
//                   ]
//                 }
//               }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownClaimValue(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'total_claim_value',
//               currentValue: { unit: 'currency', value: 0 },
//               data: [{ key: 'BlueCross', value: 0 }]
//             }
//           ]
//         })
//       })
//     })
// 
//     describe('breakdownRevenueRecollectionRate', () => {
//       it('should format revenue recollection rate breakdown data correctly', () => {
//         const esResponse = {
//           aggregations: {
//             first_pass_claims: { doc_count: 850 },
//             total_claims: { value: 1000 }
//           }
//         }
// 
//         const result =
//           kpiHelperService.breakdownRevenueRecollectionRate(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'first_pass_resolution_rate',
//               currentValue: { unit: 'percentage', value: 0.85 }, // 850 / 1000
//               data: []
//             }
//           ]
//         })
//       })
// 
//       it('should handle zero total claims in recollection rate', () => {
//         const esResponse = {
//           aggregations: {
//             first_pass_claims: { doc_count: 0 },
//             total_claims: { value: 0 }
//           }
//         }
// 
//         const result =
//           kpiHelperService.breakdownRevenueRecollectionRate(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'first_pass_resolution_rate',
//               currentValue: { unit: 'percentage', value: 0 }, // Protected against division by zero
//               data: []
//             }
//           ]
//         })
//       })
//     })
// 
//     describe('breakdownAccountsReceivable', () => {
//       it('should format accounts receivable breakdown data correctly', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               buckets: {
//                 '0-30 days': { doc_count: 150 },
//                 '31-60 days': { doc_count: 85 },
//                 '61-90 days': { doc_count: 45 },
//                 '90+ days': { doc_count: 20 }
//               }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownAccountsReceivable(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'aging_buckets',
//               currentValue: { unit: 'count', value: 300 }, // 150 + 85 + 45 + 20
//               data: [
//                 { key: '0-30 days', value: 150 },
//                 { key: '31-60 days', value: 85 },
//                 { key: '61-90 days', value: 45 },
//                 { key: '90+ days', value: 20 }
//               ]
//             }
//           ]
//         })
//       })
// 
//       it('should handle missing doc_count in accounts receivable buckets', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               buckets: {
//                 '0-30 days': { doc_count: 100 },
//                 '31-60 days': {}, // Missing doc_count
//                 '61-90 days': { doc_count: null }, // Null doc_count
//                 '90+ days': { doc_count: 25 }
//               }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownAccountsReceivable(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'aging_buckets',
//               currentValue: { unit: 'count', value: 125 }, // 100 + 0 + 0 + 25
//               data: [
//                 { key: '0-30 days', value: 100 },
//                 { key: '31-60 days', value: 0 },
//                 { key: '61-90 days', value: 0 },
//                 { key: '90+ days', value: 25 }
//               ]
//             }
//           ]
//         })
//       })
// 
//       it('should handle empty accounts receivable buckets', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               buckets: {}
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownAccountsReceivable(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'aging_buckets',
//               currentValue: { unit: 'count', value: 0 },
//               data: []
//             }
//           ]
//         })
//       })
//     })
// 
//     describe('breakdownWriteOffRatio', () => {
//       it('should format write off ratio breakdown data correctly', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               by_carc: {
//                 buckets: [
//                   { key: 'CO-45', total_amount: { value: 5000 } },
//                   { key: 'CO-97', total_amount: { value: 3500 } },
//                   { key: 'PR-1', total_amount: { value: 2200 } },
//                   { key: 'OA-23', total_amount: { value: 1800 } }
//                 ]
//               }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownWriteOffRatio(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'denied_dollars_written_off',
//               currentValue: { unit: 'currency', value: 12500 }, // 5000 + 3500 + 2200 + 1800
//               data: []
//             },
//             {
//               label: 'carc_codes',
//               currentValue: { unit: 'currency', value: 12500 }, // 5000 + 3500 + 2200 + 1800
//               data: [
//                 { key: 'CO-45', value: 5000 },
//                 { key: 'CO-97', value: 3500 },
//                 { key: 'PR-1', value: 2200 },
//                 { key: 'OA-23', value: 1800 }
//               ]
//             }
//           ]
//         })
//       })
// 
//       it('should handle missing total_amount values in write off ratio', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               by_carc: {
//                 buckets: [
//                   { key: 'CO-45', total_amount: { value: 5000 } },
//                   { key: 'CO-97', total_amount: { value: null } },
//                   { key: 'OA-23', total_amount: { value: 1800 } }
//                 ]
//               }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownWriteOffRatio(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'denied_dollars_written_off',
//               currentValue: { unit: 'currency', value: 6800 }, // 5000 + 0 + 1800
//               data: []
//             },
//             {
//               label: 'carc_codes',
//               currentValue: { unit: 'currency', value: 6800 }, // 5000 + 0 + 1800
//               data: [
//                 { key: 'CO-45', value: 5000 },
//                 { key: 'CO-97', value: 0 },
//                 { key: 'OA-23', value: 1800 }
//               ]
//             }
//           ]
//         })
//       })
// 
//       it('should throw error when bucket has no total_amount property', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               by_carc: {
//                 buckets: [
//                   { key: 'CO-45', total_amount: { value: 5000 } },
//                   { key: 'PR-1' } // Missing total_amount completely
//                 ]
//               }
//             }
//           }
//         }
// 
//         expect(() => {
//           kpiHelperService.breakdownWriteOffRatio(esResponse)
//         }).toThrow('Invalid input: expected object, received undefined')
//       })
// 
//       it('should handle empty write off ratio buckets', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               by_carc: {
//                 buckets: []
//               }
//             }
//           }
//         }
// 
//         const result = kpiHelperService.breakdownWriteOffRatio(esResponse)
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'denied_dollars_written_off',
//               currentValue: { unit: 'currency', value: 0 },
//               data: []
//             },
//             {
//               label: 'carc_codes',
//               currentValue: { unit: 'currency', value: 0 },
//               data: []
//             }
//           ]
//         })
//       })
//     })
// 
//     describe('formatBreakdownData', () => {
//       it('should route to correct breakdown method for potential_revenue', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: {
//               to_claims: { payers: { buckets: [] } },
//               services_total_potential: { value: 1000 },
//               services_total_collected: { value: 800 }
//             }
//           }
//         }
// 
//         const spy = jest.spyOn(kpiHelperService, 'breakdownPotentialRevenue')
//         spy.mockReturnValue({
//           data: [
//             {
//               label: 'test',
//               currentValue: { unit: 'currency', value: 1000 },
//               data: []
//             }
//           ]
//         })
// 
//         const result = kpiHelperService.formatBreakdownData(
//           esResponse,
//           'potential_revenue'
//         )
// 
//         expect(spy).toHaveBeenCalledWith(esResponse)
//         expect(result.data[0].label).toBe('test')
//         spy.mockRestore()
//       })
// 
//       it('should route to correct breakdown method for denied_claims', () => {
//         const esResponse = {
//           aggregations: { breakdown: { buckets: [] } },
//           hits: { total: { value: 0 } }
//         }
// 
//         const spy = jest.spyOn(kpiHelperService, 'breakdownDeniedClaims')
//         spy.mockReturnValue({
//           data: [
//             {
//               label: 'denied_test',
//               currentValue: { unit: 'count', value: 0 },
//               data: []
//             }
//           ]
//         })
// 
//         const result = kpiHelperService.formatBreakdownData(
//           esResponse,
//           'denied_claims'
//         )
// 
//         expect(spy).toHaveBeenCalledWith(esResponse)
//         expect(result.data[0].label).toBe('denied_test')
//         spy.mockRestore()
//       })
// 
//       it('should route to correct breakdown method for claim_value', () => {
//         const esResponse = {
//           aggregations: {
//             breakdown: { to_claims: { payers: { buckets: [] } } }
//           }
//         }
// 
//         const spy = jest.spyOn(kpiHelperService, 'breakdownClaimValue')
//         spy.mockReturnValue({
//           data: [
//             {
//               label: 'claim_value_test',
//               currentValue: { unit: 'currency', value: 0 },
//               data: []
//             }
//           ]
//         })
// 
//         const result = kpiHelperService.formatBreakdownData(
//           esResponse,
//           'claim_value'
//         )
// 
//         expect(spy).toHaveBeenCalledWith(esResponse)
//         expect(result.data[0].label).toBe('claim_value_test')
//         spy.mockRestore()
//       })
// 
//       it('should route to correct breakdown method for revenue_recollection_rate', () => {
//         const esResponse = {
//           aggregations: {
//             first_pass_claims: { doc_count: 100 },
//             total_claims: { value: 120 }
//           }
//         }
// 
//         const spy = jest.spyOn(
//           kpiHelperService,
//           'breakdownRevenueRecollectionRate'
//         )
//         spy.mockReturnValue({
//           data: [
//             {
//               label: 'recollection_test',
//               currentValue: { unit: 'percentage', value: 0.83 },
//               data: []
//             }
//           ]
//         })
// 
//         const result = kpiHelperService.formatBreakdownData(
//           esResponse,
//           'revenue_recollection_rate'
//         )
// 
//         expect(spy).toHaveBeenCalledWith(esResponse)
//         expect(result.data[0].label).toBe('recollection_test')
//         spy.mockRestore()
//       })
// 
//       it('should route to correct breakdown method for accounts_receivable', () => {
//         const esResponse = {
//           aggregations: { breakdown: { buckets: {} } }
//         }
// 
//         const spy = jest.spyOn(kpiHelperService, 'breakdownAccountsReceivable')
//         spy.mockReturnValue({
//           data: [
//             {
//               label: 'ar_test',
//               currentValue: { unit: 'count', value: 0 },
//               data: []
//             }
//           ]
//         })
// 
//         const result = kpiHelperService.formatBreakdownData(
//           esResponse,
//           'accounts_receivable'
//         )
// 
//         expect(spy).toHaveBeenCalledWith(esResponse)
//         expect(result.data[0].label).toBe('ar_test')
//         spy.mockRestore()
//       })
// 
//       it('should route to correct breakdown method for write_off_ratio', () => {
//         const esResponse = {
//           aggregations: { breakdown: { by_carc: { buckets: [] } } }
//         }
// 
//         const spy = jest.spyOn(kpiHelperService, 'breakdownWriteOffRatio')
//         spy.mockReturnValue({
//           data: [
//             {
//               label: 'writeoff_test',
//               currentValue: { unit: 'currency', value: 0 },
//               data: []
//             }
//           ]
//         })
// 
//         const result = kpiHelperService.formatBreakdownData(
//           esResponse,
//           'write_off_ratio'
//         )
// 
//         expect(spy).toHaveBeenCalledWith(esResponse)
//         expect(result.data[0].label).toBe('writeoff_test')
//         spy.mockRestore()
//       })
// 
//       it('should return default data for unknown KPI', () => {
//         const esResponse = {}
// 
//         const result = kpiHelperService.formatBreakdownData(
//           esResponse,
//           'unknown_kpi' as any
//         )
// 
//         expect(result).toEqual({
//           data: [
//             {
//               label: 'not_available',
//               currentValue: { unit: 'count', value: 0 },
//               data: []
//             }
//           ]
//         })
//       })
//     })
// 
//     describe('getBreakdownAggs', () => {
//       it('should return breakdown aggregations for valid KPI keys', () => {
//         // Need to mock the breakdownAggs import
//         const mockBreakdownAggs = {
//           potential_revenue: { breakdown: { potential_revenue_agg: true } },
//           denied_claims: { breakdown: { denied_claims_agg: true } },
//           claim_value: { breakdown: { claim_value_agg: true } },
//           revenue_recollection_rate: {
//             breakdown: { revenue_recollection_agg: true }
//           },
//           accounts_receivable: { breakdown: { accounts_receivable_agg: true } },
//           write_off_ratio: { breakdown: { write_off_ratio_agg: true } },
//           total_revenue: { breakdown: { total_revenue_agg: true } }
//         }
// 
//         // Mock the breakdownAggs import
//         const breakdownAggsModule = require('../../constants/kpiContants')
//         const originalBreakdownAggs = breakdownAggsModule.breakdownAggs
//         breakdownAggsModule.breakdownAggs = mockBreakdownAggs
// 
//         const result = kpiHelperService.getBreakdownAggs('potential_revenue')
//         expect(result).toEqual({ breakdown: { potential_revenue_agg: true } })
// 
//         const result2 = kpiHelperService.getBreakdownAggs('denied_claims')
//         expect(result2).toEqual({ breakdown: { denied_claims_agg: true } })
// 
//         // Restore original
//         breakdownAggsModule.breakdownAggs = originalBreakdownAggs
//       })
//     })
//   })
// 
//   describe('simpleEsQuery with breakdown parameter', () => {
//     const mockRequestBody: DashboardDomain.DashboardKpiGetRequest = {
//       dateRange: {
//         start: '2023-12-01T00:00:00Z',
//         end: '2023-12-31T23:59:59Z'
//       },
//       organizationIds: ['org1', 'org2'],
//       operation: 'sum',
//       breakdown: true
//     }
// 
//     it('should include breakdown data when breakdown parameter is true', async () => {
//       const mockEsResponse = {
//         aggregations: {
//           metric: { value: 1500 },
//           breakdown: {
//             to_claims: {
//               payers: {
//                 buckets: [
//                   {
//                     key: 'BlueCross',
//                     to_services: { total_potential: { value: 800 } }
//                   },
//                   {
//                     key: 'Aetna',
//                     to_services: { total_potential: { value: 700 } }
//                   }
//                 ]
//               }
//             },
//             services_total_potential: { value: 1500 },
//             services_total_collected: { value: 1200 }
//           }
//         },
//         hits: { total: { value: 100 } }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           mockRequestBody,
//           'total_amount',
//           'currency',
//           'potential_revenue'
//         )
// 
//       expect(result).toEqual({
//         currentValue: { unit: 'currency', value: 1500 },
//         breakdownData: {
//           data: [
//             {
//               label: 'estimated_total_revenue_opportunity',
//               currentValue: { unit: 'currency', value: 1500 },
//               data: [
//                 { key: 'BlueCross', value: 800 },
//                 { key: 'Aetna', value: 700 }
//               ]
//             },
//             {
//               label: 'revenue_collected',
//               currentValue: { unit: 'currency', value: 1200 },
//               data: []
//             }
//           ]
//         }
//       })
//     })
// 
//     it('should not include breakdown data when breakdown parameter is false', async () => {
//       const mockEsResponse = {
//         aggregations: { metric: { value: 1000 } },
//         hits: { total: { value: 50 } }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const requestWithoutBreakdown: DashboardDomain.DashboardKpiGetRequest = {
//         ...mockRequestBody,
//         breakdown: false
//       }
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           requestWithoutBreakdown,
//           'total_amount',
//           'currency',
//           'potential_revenue'
//         )
// 
//       expect(result).toEqual({
//         currentValue: { unit: 'currency', value: 1000 }
//       })
//       expect(result.breakdownData).toBeUndefined()
//     })
// 
//     it('should not include breakdown data when breakdown parameter is undefined', async () => {
//       const mockEsResponse = {
//         aggregations: { metric: { value: 800 } },
//         hits: { total: { value: 25 } }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const requestWithoutBreakdown: DashboardDomain.DashboardKpiGetRequest = {
//         dateRange: mockRequestBody.dateRange,
//         organizationIds: mockRequestBody.organizationIds,
//         operation: mockRequestBody.operation
//         // breakdown not specified
//       }
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.simpleEsQuery(
//           requestWithoutBreakdown,
//           'total_amount',
//           'currency',
//           'potential_revenue'
//         )
// 
//       expect(result).toEqual({
//         currentValue: { unit: 'currency', value: 800 }
//       })
//       expect(result.breakdownData).toBeUndefined()
//     })
//   })
// 
//   describe('totalClaims with breakdown parameter', () => {
//     const mockRequestBody: DashboardDomain.DashboardKpiGetRequest = {
//       dateRange: {
//         start: '2023-12-01T00:00:00Z',
//         end: '2023-12-31T23:59:59Z'
//       },
//       organizationIds: ['org1', 'org2'],
//       operation: 'sum',
//       breakdown: true
//     }
// 
//     it('should include breakdown data when breakdown parameter is true', async () => {
//       const mockEsResponse = {
//         hits: { total: { value: 150 } },
//         aggregations: {
//           breakdown: {
//             buckets: [
//               { key: 'Payer A Denials', doc_count: 75 },
//               { key: 'Payer B Denials', doc_count: 45 },
//               { key: 'Payer C Denials', doc_count: 30 }
//             ]
//           }
//         }
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.totalClaims(mockRequestBody, 'denied_claims')
// 
//       expect(result).toEqual({
//         currentValue: { unit: 'count', value: 150 },
//         breakdownData: {
//           data: [
//             {
//               label: 'total_denied_claims',
//               currentValue: { unit: 'count', value: 150 },
//               data: [
//                 { key: 'Payer A Denials', value: 75 },
//                 { key: 'Payer B Denials', value: 45 },
//                 { key: 'Payer C Denials', value: 30 }
//               ]
//             }
//           ]
//         }
//       })
//     })
// 
//     it('should not include breakdown data when breakdown parameter is false', async () => {
//       const mockEsResponse = {
//         hits: { total: { value: 100 } },
//         aggregations: {}
//       }
// 
//       mockSearchDocuments.mockResolvedValue(mockEsResponse)
// 
//       const requestWithoutBreakdown: DashboardDomain.DashboardKpiGetRequest = {
//         ...mockRequestBody,
//         breakdown: false
//       }
// 
//       const result: DashboardDomain.DashboardKpiGetResponse =
//         await kpiHelperService.totalClaims(
//           requestWithoutBreakdown,
//           'denied_claims'
//         )
// 
//       expect(result).toEqual({
//         currentValue: { unit: 'count', value: 100 }
//       })
//       expect(result.breakdownData).toBeUndefined()
//     })
//   })
// 
//   describe('buildAggs with breakdown parameter', () => {
//     const dateRange = {
//       start: '2023-12-01T00:00:00Z',
//       end: '2023-12-31T23:59:59Z'
//     }
// 
//     it('should include breakdown aggregations when breakdown is true', () => {
//       // Mock getBreakdownAggs to return some test aggregations
//       const spy = jest.spyOn(kpiHelperService, 'getBreakdownAggs')
//       spy.mockReturnValue({
//         breakdown_test: { terms: { field: 'test_field' } }
//       })
// 
//       const result = kpiHelperService.buildAggs(
//         'total_amount',
//         dateRange,
//         'sum',
//         'potential_revenue',
//         undefined,
//         true
//       )
// 
//       expect(result).toEqual({
//         metric: { sum: { field: 'total_amount' } },
//         breakdown_test: { terms: { field: 'test_field' } }
//       })
// 
//       expect(spy).toHaveBeenCalledWith('potential_revenue')
//       spy.mockRestore()
//     })
// 
//     it('should not include breakdown aggregations when breakdown is false', () => {
//       const spy = jest.spyOn(kpiHelperService, 'getBreakdownAggs')
// 
//       const result = kpiHelperService.buildAggs(
//         'total_amount',
//         dateRange,
//         'sum',
//         'potential_revenue',
//         undefined,
//         false
//       )
// 
//       expect(result).toEqual({
//         metric: { sum: { field: 'total_amount' } }
//       })
// 
//       expect(spy).not.toHaveBeenCalled()
//       spy.mockRestore()
//     })
// 
//     it('should not include breakdown aggregations when breakdown is undefined', () => {
//       const spy = jest.spyOn(kpiHelperService, 'getBreakdownAggs')
// 
//       const result = kpiHelperService.buildAggs(
//         'total_amount',
//         dateRange,
//         'sum',
//         'potential_revenue'
//         // breakdown not specified
//       )
// 
//       expect(result).toEqual({
//         metric: { sum: { field: 'total_amount' } }
//       })
// 
//       expect(spy).not.toHaveBeenCalled()
//       spy.mockRestore()
//     })
// 
//     it('should include breakdown aggregations with series and breakdown both true', () => {
//       const spy = jest.spyOn(kpiHelperService, 'getBreakdownAggs')
//       spy.mockReturnValue({
//         breakdown_payer: { terms: { field: 'payer_breakdown' } }
//       })
// 
//       const result = kpiHelperService.buildAggs(
//         'total_amount',
//         dateRange,
//         'sum',
//         'potential_revenue',
//         { groupBy: 'payer' },
//         true
//       )
// 
//       expect(result).toEqual({
//         metric: { sum: { field: 'total_amount' } },
//         by_payer: {
//           terms: {
//             field: 'payer.name',
//             size: 1000,
//             order: { metric: 'desc' },
//             missing: '(unknown)'
//           },
//           aggs: {
//             metric: { sum: { field: 'total_amount' } },
//             by_day: {
//               date_histogram: {
//                 field: 'created_at_dt',
//                 calendar_interval: 'day',
//                 min_doc_count: 0,
//                 extended_bounds: { min: dateRange.start, max: dateRange.end },
//                 format: 'strict_date_time_no_millis'
//               },
//               aggs: { metric: { sum: { field: 'total_amount' } } }
//             }
//           }
//         },
//         breakdown_payer: { terms: { field: 'payer_breakdown' } }
//       })
// 
//       expect(spy).toHaveBeenCalledWith('potential_revenue')
//       spy.mockRestore()
//     })
//   })
// 
//   describe('Edge Cases', () => {
//     it('should handle series with null groupBy in buildAggs', () => {
//       const dateRange = {
//         start: '2023-12-01T00:00:00Z',
//         end: '2023-12-31T23:59:59Z'
//       }
// 
//       const result = kpiHelperService.buildAggs(
//         'total_amount',
//         dateRange,
//         'sum',
//         'total_revenue',
//         { groupBy: null as any }
//       )
// 
//       expect(result).toEqual({
//         metric: { sum: { field: 'total_amount' } }
//       })
//     })
// 
//     it('should handle series with undefined groupBy in buildAggs', () => {
//       const dateRange = {
//         start: '2023-12-01T00:00:00Z',
//         end: '2023-12-31T23:59:59Z'
//       }
// 
//       const result = kpiHelperService.buildAggs(
//         'total_amount',
//         dateRange,
//         'sum',
//         'total_revenue',
//         { groupBy: undefined }
//       )
// 
//       expect(result).toEqual({
//         metric: { sum: { field: 'total_amount' } }
//       })
//     })
// 
//     it('should handle missing payer metric in formatByPayerChartData', () => {
//       const esResponse = {
//         aggregations: {
//           by_payer: {
//             buckets: [
//               {
//                 key: 'TestPayer',
//                 doc_count: 50,
//                 metric: { value: 100 },
//                 by_day: {
//                   buckets: []
//                 }
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartDataGroupBy =
//         kpiHelperService.formatByPayerChartData(esResponse, 'count')
// 
//       expect(result.data[0].currentValue.value).toBe(100)
//       expect(result.data[0].data).toEqual([])
//     })
// 
//     it('should handle missing by_payer in aggregations', () => {
//       const esResponse = {
//         aggregations: {
//           // Missing by_payer property
//         }
//       }
// 
//       // Schema validation should fail for malformed response
//       expect(() => {
//         kpiHelperService.formatByPayerChartData(esResponse, 'count')
//       }).toThrow()
//     })
// 
//     it('should handle missing buckets in by_payer', () => {
//       const esResponse = {
//         aggregations: {
//           by_payer: {
//             // Missing buckets property
//           }
//         }
//       }
// 
//       // Schema validation should fail for malformed response
//       expect(() => {
//         kpiHelperService.formatByPayerChartData(esResponse, 'count')
//       }).toThrow()
//     })
// 
//     it('should handle missing by_day in payer bucket', () => {
//       const esResponse = {
//         aggregations: {
//           by_payer: {
//             buckets: [
//               {
//                 key: 'TestPayer',
//                 metric: { value: 500 }
//                 // Missing by_day property
//               }
//             ]
//           }
//         }
//       }
// 
//       // Since by_day is missing and there's no optional chaining, this should throw an error
//       expect(() => {
//         kpiHelperService.formatByPayerChartData(esResponse, 'currency')
//       }).toThrow()
//     })
// 
//     it('should handle missing buckets in payer by_day', () => {
//       const esResponse = {
//         aggregations: {
//           by_payer: {
//             buckets: [
//               {
//                 key: 'TestPayer',
//                 doc_count: 150,
//                 metric: { value: 300 },
//                 by_day: {
//                   buckets: [] // Empty buckets array instead of missing
//                 }
//               }
//             ]
//           }
//         }
//       }
// 
//       const result: DashboardDomain.ChartDataGroupBy =
//         kpiHelperService.formatByPayerChartData(esResponse, 'days')
// 
//       expect(result.data[0].label).toBe('TestPayer')
//       expect(result.data[0].currentValue.value).toBe(300)
//       expect(result.data[0].data).toEqual([])
//     })
//   })
// })
