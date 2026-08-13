// import { Schemas } from '@/library-common-resources/schemas'
// import { testsFixtures } from '@/library-common-resources/testing/fixtures'
// import { createFixtures } from '@/library-common-resources/testing/utils'
// import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
// import { logger } from '../../lib/logger'
// import { ClaimManager } from '../../managers/ClaimManager'
// import { DataService } from '../../services/DataService'
// import { WorkflowService } from '../../services/WorkflowService'
// 
// jest.mock('../../services/DataService')
// jest.mock('../../services/WorkflowService')
// 
// describe('ClaimManager', () => {
//   let manager: ClaimManager
//   const requestId = 'test-request-id'
//   const userId = 'test-user-id'
//   let searchSpy: jest.SpyInstance
//   let getDocSpy: jest.SpyInstance
//   let getClaimActivitiesSpy: jest.SpyInstance
//   let getTraceDetailsSpy: jest.SpyInstance
//   let logErrorSpy: jest.SpyInstance
//   let logInfoSpy: jest.SpyInstance
//   let logWarnSpy: jest.SpyInstance
// 
//   beforeAll(() => {
//     manager = new ClaimManager()
//   })
// 
//   beforeEach(() => {
//     searchSpy = jest.spyOn(DataService.prototype, 'searchDocuments')
//     getDocSpy = jest.spyOn(DataService.prototype, 'getDocument')
//     getClaimActivitiesSpy = jest.spyOn(
//       WorkflowService.prototype,
//       'getClaimActivities'
//     )
//     getTraceDetailsSpy = jest.spyOn(
//       WorkflowService.prototype,
//       'getTraceDetails'
//     )
//     logErrorSpy = jest.spyOn(logger, 'error').mockImplementation(() => {})
//     logInfoSpy = jest.spyOn(logger, 'info').mockImplementation(() => {})
//     logWarnSpy = jest.spyOn(logger, 'warn').mockImplementation(() => {})
//   })
// 
//   afterEach(() => {
//     jest.resetAllMocks()
//   })
// 
//   describe('getClaims', () => {
//     xit('returns mapped claims using _source.id when present', async () => {
//       const [claim1, claim2] = testsFixtures.claim.dataset.default
//       const fakeHits = {
//         hits: [
//           {
//             _id: 'doc-id1',
//             _source: claim1,
//             sort: ['2024-01-01', 'claim-id-1', 1.0]
//           },
//           {
//             _id: 'doc-id2',
//             _source: claim2,
//             sort: ['2024-01-02', 'claim-id-2', 0.9]
//           }
//         ],
//         total: { value: 100 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       const result = await manager.getClaims(
//         { organizationIds: ['org1'] } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(result.docs).toEqual([claim1, claim2])
//       expect(result.totals.count).toBe(100)
//       expect(result.searchAfter).toBeUndefined() // No more results with only 2 items
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           size: 51, // pageSize + 1
//           _source: expect.arrayContaining([
//             'id',
//             'payer.name',
//             'patient.firstname',
//             'patient.lastname',
//             'patient.id',
//             'updated_at',
//             'services',
//             'status'
//           ])
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('handles pagination with searchAfter when more results available', async () => {
//       // Mock response with pageSize + 1 results to indicate more available
//       const fakeHits = {
//         hits: Array.from({ length: 51 }, (_, i) => ({
//           _id: `doc-id${i}`,
//           _source: {
//             ...testsFixtures.claim.dataset.default[0],
//             id: `claim-id-${i}`
//           },
//           sort: [
//             `2024-01-${String(i + 1).padStart(2, '0')}`,
//             `claim-id-${i}`,
//             1.0 - i * 0.01
//           ]
//         })),
//         total: { value: 1000 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       const result = await manager.getClaims(
//         {
//           pageSize: 50,
//           organizationIds: ['org1']
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(result.docs).toHaveLength(50) // Should limit to pageSize
//       expect(result.searchAfter).toEqual(['2024-01-50', 'claim-id-49', 0.51]) // Sort from last returned item (index 49)
//       expect(result.totals.count).toBe(1000)
//     })
// 
//     it('includes searchAfter in query when provided', async () => {
//       const searchAfter = ['2024-01-01', 'claim-id-1', 1.0]
//       const fakeHits = {
//         hits: [
//           {
//             _id: 'next-doc-id',
//             _source: testsFixtures.claim.dataset.default[0],
//             sort: ['2024-01-02', 'next-claim-id', 0.9]
//           }
//         ],
//         total: { value: 50 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       await manager.getClaims(
//         {
//           searchAfter,
//           organizationIds: ['org1']
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           search_after: searchAfter
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('includes search query when search term provided', async () => {
//       const fakeHits = {
//         hits: [
//           {
//             _id: 'search-doc-id',
//             _source: testsFixtures.claim.dataset.default[0],
//             sort: ['2024-01-01', 'search-claim-id', 1.0]
//           }
//         ],
//         total: { value: 1 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       await manager.getClaims(
//         {
//           search: 'test search',
//           organizationIds: ['org1']
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           query: expect.objectContaining({
//             bool: expect.objectContaining({
//               should: expect.arrayContaining([
//                 // Patient name cross-field query
//                 expect.objectContaining({
//                   multi_match: expect.objectContaining({
//                     query: 'test search',
//                     fields: ['patient.firstname', 'patient.lastname'],
//                     type: 'cross_fields',
//                     operator: 'and'
//                   })
//                 }),
//                 // Multi-word wildcard queries for individual fields
//                 expect.objectContaining({
//                   wildcard: expect.objectContaining({
//                     'payer.name': expect.objectContaining({
//                       value: '*test*search*',
//                       case_insensitive: true
//                     })
//                   })
//                 })
//               ]),
//               minimum_should_match: 1
//             })
//           })
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('converts search term to lowercase for prefix matching', async () => {
//       const fakeHits = {
//         hits: [],
//         total: { value: 0 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       await manager.getClaims(
//         {
//           search: 'BlueC',
//           organizationIds: ['org1']
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           query: expect.objectContaining({
//             bool: expect.objectContaining({
//               should: expect.arrayContaining([
//                 expect.objectContaining({
//                   wildcard: expect.objectContaining({
//                     'payer.name': expect.objectContaining({
//                       value: 'bluec*',
//                       case_insensitive: true
//                     })
//                   })
//                 })
//               ]),
//               minimum_should_match: 1
//             })
//           })
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('logs execution details', async () => {
//       const fakeHits = {
//         hits: [],
//         total: { value: 0 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       await manager.getClaims(
//         {
//           pageSize: 25,
//           search: 'test',
//           sort: { field: 'payer', order: 'desc' },
//           searchAfter: ['test'],
//           organizationIds: ['org1', 'org2']
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(logInfoSpy).toHaveBeenCalledWith({
//         message: 'Executing claims search',
//         requestId,
//         userId,
//         metadata: {
//           pageSize: 25,
//           hasSearch: true,
//           hasSort: true,
//           hasSearchAfter: true,
//           organizationCount: 2
//         }
//       })
//     })
// 
//     it('logs and rethrows when searchDocuments throws an Error instance', async () => {
//       const error = new Error('search failed')
//       searchSpy.mockRejectedValue(error)
// 
//       await expect(
//         manager.getClaims(
//           { organizationIds: ['org'] } satisfies ClaimDomain.ClaimListRequest,
//           requestId,
//           userId
//         )
//       ).rejects.toThrow(error)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error while retrieving claims',
//         requestId,
//         userId,
//         metadata: { error: error.message }
//       })
//     })
// 
//     it('logs and rethrows when searchDocuments throws a non-Error', async () => {
//       searchSpy.mockRejectedValue('bad things')
// 
//       await expect(
//         manager.getClaims(
//           { organizationIds: ['org'] } satisfies ClaimDomain.ClaimListRequest,
//           requestId,
//           userId
//         )
//       ).rejects.toEqual('bad things')
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error while retrieving claims',
//         requestId,
//         userId,
//         metadata: { error: 'Unknown error' }
//       })
//     })
// 
//     it('logs and rethrows when zod parsing fails', async () => {
//       // Return malformed data that will fail schema validation
//       const fakeHits = {
//         hits: [
//           {
//             // Missing _id field completely
//             _source: {
//               // Missing id field too - this will make claimId undefined and fail validation
//               payer: { name: 'Test Payer' }
//             },
//             sort: ['2024-01-01', 'rec1', 1.0]
//           }
//         ],
//         total: { value: 1 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       await expect(
//         manager.getClaims(
//           { organizationIds: ['org'] } satisfies ClaimDomain.ClaimListRequest,
//           requestId,
//           userId
//         )
//       ).rejects.toThrow()
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error while retrieving claims',
//         requestId,
//         userId,
//         metadata: { error: expect.any(String) }
//       })
//     })
//   })
//   describe('getClaim', () => {
//     const claimId = 'claim-123'
// 
//     it('returns a claim when searchDocuments succeeds', async () => {
//       const rawProps = testsFixtures.claim.dataset.default[0]
//       searchSpy.mockResolvedValue({
//         hits: {
//           hits: [
//             {
//               _source: rawProps
//             }
//           ]
//         }
//       })
// 
//       const result = await manager.getClaim(claimId, requestId, userId)
// 
//       expect(result).toMatchObject({
//         ...rawProps,
//         created_at: new Date(rawProps.created_at).toISOString(),
//         updated_at: new Date(rawProps.updated_at).toISOString()
//       })
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           query: {
//             term: {
//               id: claimId
//             }
//           },
//           size: 1
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('logs and rethrows when searchDocuments throws an Error instance', async () => {
//       const error = new Error('doc failure')
//       searchSpy.mockRejectedValue(error)
// 
//       await expect(
//         manager.getClaim(claimId, requestId, userId)
//       ).rejects.toThrow(error)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error while retrieving claim',
//         requestId,
//         userId,
//         metadata: { claimId, error: error.message }
//       })
//     })
// 
//     it('logs and rethrows when searchDocuments throws a non-Error', async () => {
//       searchSpy.mockRejectedValue(null)
// 
//       await expect(manager.getClaim(claimId, requestId)).rejects.toEqual(null)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error while retrieving claim',
//         requestId,
//         userId: undefined,
//         metadata: { claimId, error: 'Unknown error' }
//       })
//     })
// 
//     it('logs and rethrows when zod parsing fails', async () => {
//       // Invalid data that will fail ClaimSchema validation
//       const badProps = {
//         id: 123, // should be string
//         encounter_id: 'enc-001',
//         organization_id: 'org-001',
//         service_dates: {
//           start: '2025-01-01T00:00:00Z',
//           end: '2025-01-01T00:00:00Z'
//         },
//         summary: 'Bad claim data',
//         patient: { id: 'p1', name: 'John' },
//         provider: { name: 'Dr. X', npi: '1234567890' },
//         payer: { id: 'payer-1', name: 'Test' },
//         status: 'in_progress',
//         services: [], // missing required structure for services according to schema
//         files: []
//       }
//       searchSpy.mockResolvedValue({
//         hits: {
//           hits: [
//             {
//               _source: badProps
//             }
//           ]
//         }
//       })
// 
//       await expect(
//         manager.getClaim(claimId, requestId, userId)
//       ).rejects.toThrow()
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error while retrieving claim',
//         requestId,
//         userId,
//         metadata: { claimId, error: expect.any(String) }
//       })
//     })
// 
//     it('throws 404 when no search results are returned', async () => {
//       searchSpy.mockResolvedValue({
//         hits: {
//           hits: [] // Empty results array
//         }
//       })
// 
//       await expect(
//         manager.getClaim(claimId, requestId, userId)
//       ).rejects.toThrow('Claim not found: claim-123')
// 
//       try {
//         await manager.getClaim(claimId, requestId, userId)
//       } catch (e: any) {
//         expect(e.statusCode).toBe(404)
//       }
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error while retrieving claim',
//         requestId,
//         userId,
//         metadata: { claimId, error: 'Claim not found: claim-123' }
//       })
//     })
// 
//     it('throws 404 when searchResults.hits is undefined', async () => {
//       searchSpy.mockResolvedValue({
//         hits: undefined // hits is undefined
//       })
// 
//       await expect(
//         manager.getClaim(claimId, requestId, userId)
//       ).rejects.toThrow('Claim not found: claim-123')
// 
//       try {
//         await manager.getClaim(claimId, requestId, userId)
//       } catch (e: any) {
//         expect(e.statusCode).toBe(404)
//       }
//     })
// 
//     it('throws 404 when searchResults.hits.hits is null', async () => {
//       searchSpy.mockResolvedValue({
//         hits: {
//           hits: null // hits array is null
//         }
//       })
// 
//       await expect(
//         manager.getClaim(claimId, requestId, userId)
//       ).rejects.toThrow('Claim not found: claim-123')
// 
//       try {
//         await manager.getClaim(claimId, requestId, userId)
//       } catch (e: any) {
//         expect(e.statusCode).toBe(404)
//       }
//     })
// 
//     it('throws 404 when searchResults is null', async () => {
//       searchSpy.mockResolvedValue(null) // Entire searchResults is null
// 
//       await expect(
//         manager.getClaim(claimId, requestId, userId)
//       ).rejects.toThrow('Claim not found: claim-123')
// 
//       try {
//         await manager.getClaim(claimId, requestId, userId)
//       } catch (e: any) {
//         expect(e.statusCode).toBe(404)
//       }
//     })
// 
//     it('throws 404 when searchResults is undefined', async () => {
//       searchSpy.mockResolvedValue(undefined) // Entire searchResults is undefined
// 
//       await expect(
//         manager.getClaim(claimId, requestId, userId)
//       ).rejects.toThrow('Claim not found: claim-123')
// 
//       try {
//         await manager.getClaim(claimId, requestId, userId)
//       } catch (e: any) {
//         expect(e.statusCode).toBe(404)
//       }
//     })
//   })
// 
//   describe('buildSort (via query building)', () => {
//     beforeEach(() => {
//       const fakeHits = {
//         hits: [],
//         total: { value: 0 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
//     })
// 
//     it('builds sort for sortable text field with keyword suffix', async () => {
//       await manager.getClaims(
//         {
//           sort: { field: 'patientId', order: 'desc' }
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           sort: [
//             { 'patient.id': { order: 'desc' } },
//             { id: { order: 'desc' } },
//             '_score'
//           ]
//         }),
//         requestId,
//         userId
//       )
//     })
//     it('builds sort for claimId field with keyword suffix', async () => {
//       await manager.getClaims(
//         {
//           sort: { field: 'id', order: 'desc' }
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           sort: [{ id: { order: 'desc' } }, '_score']
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('builds sort for payer field', async () => {
//       await manager.getClaims(
//         {
//           sort: { field: 'payer', order: 'desc' }
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           sort: [
//             { 'payer.name': { order: 'desc' } },
//             { id: { order: 'desc' } },
//             '_score'
//           ]
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('builds special sort for patientName field (firstname then lastname)', async () => {
//       await manager.getClaims(
//         {
//           sort: { field: 'patientName', order: 'asc' }
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           sort: [
//             { 'patient.firstname': { order: 'asc' } },
//             { 'patient.lastname': { order: 'asc' } },
//             { id: { order: 'asc' } },
//             '_score'
//           ]
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('builds sort for lastUpdated field', async () => {
//       await manager.getClaims(
//         {
//           sort: { field: 'lastUpdated', order: 'desc' }
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           sort: [
//             { updated_at: { order: 'desc' } },
//             { id: { order: 'desc' } },
//             '_score'
//           ]
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('defaults to asc order when no order specified', async () => {
//       await manager.getClaims(
//         { sort: { field: 'patientId' } } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           sort: [
//             { 'patient.id': { order: 'asc' } },
//             { id: { order: 'asc' } },
//             '_score'
//           ]
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('uses default sort when no sort provided', async () => {
//       await manager.getClaims(
//         { organizationIds: ['org1'] } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           sort: [{ id: { order: 'asc' } }, '_score']
//         }),
//         requestId,
//         userId
//       )
//     })
//   })
// 
//   describe('buildElasticsearchQuery edge cases', () => {
//     beforeEach(() => {
//       const fakeHits = {
//         hits: [],
//         total: { value: 0 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
//     })
// 
//     it('handles empty organizationIds array', async () => {
//       await manager.getClaims(
//         { organizationIds: [] } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           query: expect.objectContaining({
//             bool: expect.objectContaining({
//               filter: []
//             })
//           })
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('handles undefined organizationIds', async () => {
//       await manager.getClaims(
//         {} satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           query: expect.objectContaining({
//             bool: expect.objectContaining({
//               filter: []
//             })
//           })
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('handles whitespace-only search term', async () => {
//       await manager.getClaims(
//         {
//           search: '   \t\n   ',
//           organizationIds: ['org1']
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           query: expect.objectContaining({
//             bool: expect.not.objectContaining({
//               should: expect.anything()
//             })
//           })
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('handles custom pageSize', async () => {
//       await manager.getClaims(
//         {
//           pageSize: 25,
//           organizationIds: ['org1']
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           size: 26 // pageSize + 1
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('uses default pageSize when not provided', async () => {
//       await manager.getClaims(
//         { organizationIds: ['org1'] } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           size: 51 // default 50 + 1
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('includes multiple organization filters', async () => {
//       await manager.getClaims(
//         {
//           organizationIds: ['org1', 'org2', 'org3']
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           query: expect.objectContaining({
//             bool: expect.objectContaining({
//               filter: [
//                 {
//                   terms: { organization_id: ['org1', 'org2', 'org3'] }
//                 }
//               ]
//             })
//           })
//         }),
//         requestId,
//         userId
//       )
//     })
//   })
// 
//   describe('pagination edge cases', () => {
//     it('handles exactly pageSize results (no more available)', async () => {
//       const fakeHits = {
//         hits: Array.from({ length: 50 }, (_, i) => ({
//           _id: `doc-id${i}`,
//           _source: {
//             id: `claim-id-${i}`,
//             organization_id: 'org-001',
//             summary: 'Claim summary',
//             provider: {
//               firstname: 'Provider',
//               lastname: 'Provider',
//               npi: '1234567890'
//             },
//             encounter: { id: `enc-${i}` },
//             payer: { id: `payer-${i}`, name: `Payer${i}` },
//             patient: { firstname: 'Patient', lastname: `${i}`, id: `PT-${i}` },
//             status: 'in_progress',
//             created_at: new Date().toISOString(),
//             updated_at: new Date().toISOString(),
//             recommendation: {
//               created_at: new Date().toISOString(),
//               analysis: {
//                 instructions: 'Fix code',
//                 rationale: 'Was incorrect'
//               }
//             },
//             services: [
//               {
//                 id: `svc-${i}`,
//                 dates: {
//                   start: new Date().toISOString(),
//                   end: new Date().toISOString()
//                 },
//                 diagnosis: [
//                   {
//                     value: 'A00.0',
//                     type: 'ICD-10-CM',
//                     description: 'Diagnosis description'
//                   }
//                 ],
//                 procedure: {
//                   value: 'Procedure description',
//                   type: 'Procedure type'
//                 },
//                 adjustments: [],
//                 payment: {
//                   potential_amount: i * 100,
//                   allowed_amount: i * 90,
//                   billed_amount: i * 110,
//                   paid_amount: i * 80,
//                   denied_amount: i * 10
//                 }
//               }
//             ]
//           } satisfies Schemas.Claim,
//           sort: [
//             `2024-01-${String(i + 1).padStart(2, '0')}`,
//             `claim-id-${i}`,
//             1.0 - i * 0.01
//           ]
//         })),
//         total: { value: 50 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       const result = await manager.getClaims(
//         {
//           pageSize: 50,
//           organizationIds: ['org1']
//         } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(result.docs).toHaveLength(50)
//       expect(result.searchAfter).toBeUndefined() // No more results
//     })
// 
//     it('handles empty results', async () => {
//       const fakeHits = {
//         hits: [],
//         total: { value: 0 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       const result = await manager.getClaims(
//         { organizationIds: ['org1'] } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(result.docs).toHaveLength(0)
//       expect(result.searchAfter).toBeUndefined()
//       expect(result.totals.count).toBe(0)
//     })
// 
//     it('handles single result', async () => {
//       const fakeHits = {
//         hits: [
//           {
//             _id: 'single-doc-id',
//             _source: {
//               ...testsFixtures.claim.dataset.default[0],
//               created_at: '2024-01-01T00:00:00Z',
//               updated_at: '2024-01-01T00:00:00Z'
//             } satisfies Schemas.Claim,
//             sort: ['2024-01-01', 'single-claim-id', 1.0]
//           }
//         ],
//         total: { value: 1 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       const result = await manager.getClaims(
//         { organizationIds: ['org1'] } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(result.docs).toHaveLength(1)
//       expect(result.searchAfter).toBeUndefined()
//       expect(result.totals.count).toBe(1)
//     })
//   })
// 
//   describe('field mapping coverage', () => {
//     xit('maps all configured fields correctly', async () => {
//       const fakeHits = {
//         hits: [
//           {
//             _id: 'comprehensive-doc-id',
//             _source: {
//               ...testsFixtures.claim.dataset.default[0],
//               id: 'comprehensive-claim-id',
//               encounter: { id: 'enc-001' },
//               payer: { id: 'payer-001', name: 'Comprehensive Payer' },
//               patient: {
//                 firstname: 'Comprehensive',
//                 lastname: 'Patient',
//                 id: 'PT-COMP'
//               },
//               status: 'in_progress',
//               recommendation: {
//                 created_at: '2024-01-01T00:00:00Z'
//               },
//               services: [
//                 {
//                   ...createFixtures(Schemas.validators.service)[0],
//                   payment: {
//                     allowed_amount: 900,
//                     billed_amount: 1100,
//                     paid_amount: 800,
//                     denied_amount: 100,
//                     potential_amount: 1000
//                   }
//                 }
//               ]
//             } satisfies Schemas.Claim,
//             sort: ['2024-01-01', 'comprehensive-claim-id', 1.0]
//           }
//         ],
//         total: { value: 1 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       const result = await manager.getClaims(
//         { organizationIds: ['org1'] } satisfies ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(result.docs[0]).toEqual({
//         claimId: 'comprehensive-claim-id',
//         encounter: { id: 'enc-001' },
//         payer: { name: 'Comprehensive Payer' },
//         patientName: 'Comprehensive Patient',
//         patientId: 'PT-COMP',
//         claimStatus: 'in_progress',
//         lastUpdated: undefined,
//         potentialAmount: 1000,
//         allowedAmount: 900,
//         billedAmount: 1100,
//         paidAmount: 800,
//         deniedAmount: 100,
//         has837: false
//       })
//     })
// 
//     xit('handles missing optional fields gracefully', async () => {
//       const fakeHits = {
//         hits: [
//           {
//             _id: 'minimal-doc-id',
//             _source: {
//               ...testsFixtures.claim.dataset.default[0],
//               id: 'minimal-claim-id',
//               encounter: { id: 'enc-001' },
//               payer: { id: 'payer-001', name: 'Minimal Payer' }
//               // Missing patient, status, recommendation, etc.
//             } satisfies Schemas.Claim,
//             sort: ['2024-01-01', 'minimal-claim-id', 1.0]
//           }
//         ],
//         total: { value: 1 }
//       }
//       searchSpy.mockResolvedValue({ hits: fakeHits })
// 
//       const result = await manager.getClaims(
//         { organizationIds: ['org1'] } as ClaimDomain.ClaimListRequest,
//         requestId,
//         userId
//       )
// 
//       expect(result.docs[0]).toEqual({
//         claimId: 'minimal-claim-id',
//         encounter: { id: 'enc-001' },
//         payer: { name: 'Minimal Payer' },
//         patientName: 'undefined undefined',
//         patientId: undefined,
//         claimStatus: undefined,
//         lastUpdated: undefined,
//         potentialAmount: 0,
//         allowedAmount: 0,
//         billedAmount: 0,
//         paidAmount: 0,
//         deniedAmount: 0,
//         has837: false
//       })
//     })
//   })
// 
//   describe('constructor', () => {
//     it('initializes DataService correctly', () => {
//       const newManager = new ClaimManager()
//       expect(newManager).toBeInstanceOf(ClaimManager)
//       // DataService is private, but we can verify it's being used through method calls
//       expect(DataService).toHaveBeenCalled()
//     })
//   })
// 
//   describe('getClaimLogs', () => {
//     const claimId = 'claim-123'
//     const mockActivities = [
//       {
//         id: 'trace-001',
//         workflow_id: 'wf1',
//         claim_id: 'claim-123',
//         title: 'Insurance Verification',
//         status: 'success',
//         started_at: '2025-07-01T12:00:00Z',
//         ended_at: '2025-07-01T12:00:05Z',
//         index: 1,
//         node_type: 'task',
//         elapsed_time: 5
//       },
//       {
//         id: 'trace-002',
//         workflow_id: 'wf2',
//         claim_id: 'claim-123',
//         title: 'Prior Auth Check',
//         status: 'failed',
//         started_at: '2025-07-01T12:01:00Z',
//         ended_at: '2025-07-01T12:01:10Z',
//         index: 2,
//         node_type: 'task',
//         elapsed_time: 10
//       }
//     ]
// 
//     const mockSearchResults = {
//       hits: {
//         hits: mockActivities.map(activity => ({
//           _source: activity
//         }))
//       }
//     }
// 
//     it('returns activities when data service returns data', async () => {
//       searchSpy.mockResolvedValue(mockSearchResults)
// 
//       const result = await manager.getClaimLogs(claimId, requestId, userId)
// 
//       expect(result).toEqual(mockActivities)
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claim_log_events',
//         {
//           query: {
//             term: {
//               claim_id: claimId
//             }
//           },
//           size: 25,
//           sort: [
//             {
//               started_at: {
//                 order: 'desc'
//               }
//             }
//           ]
//         },
//         requestId,
//         userId
//       )
//     })
// 
//     it('returns empty array when data service returns no hits', async () => {
//       searchSpy.mockResolvedValue({ hits: { hits: [] } })
// 
//       const result = await manager.getClaimLogs(claimId, requestId, userId)
// 
//       expect(result).toEqual([])
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claim_log_events',
//         expect.any(Object),
//         requestId,
//         userId
//       )
//     })
// 
//     it('works with undefined userId', async () => {
//       searchSpy.mockResolvedValue(mockSearchResults)
// 
//       const result = await manager.getClaimLogs(claimId, requestId, undefined)
// 
//       expect(result).toEqual(mockActivities)
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claim_log_events',
//         expect.any(Object),
//         requestId,
//         undefined
//       )
//     })
// 
//     it('logs and rethrows when data service throws Error instance', async () => {
//       const error = new Error('Data service failed')
//       searchSpy.mockRejectedValue(error)
// 
//       await expect(
//         manager.getClaimLogs(claimId, requestId, userId)
//       ).rejects.toThrow(error)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error while retrieving claim logs',
//         requestId,
//         userId,
//         metadata: {
//           claimId,
//           error: error.message
//         }
//       })
//     })
// 
//     it('logs and rethrows when data service throws non-Error', async () => {
//       const errorValue = 'String error'
//       searchSpy.mockRejectedValue(errorValue)
// 
//       await expect(
//         manager.getClaimLogs(claimId, requestId, userId)
//       ).rejects.toBe(errorValue)
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error while retrieving claim logs',
//         requestId,
//         userId,
//         metadata: {
//           claimId,
//           error: 'Unknown error'
//         }
//       })
//     })
//   })
//   describe('getClaimEDIBuffer', () => {
//     const requestId = 'req-1'
//     const userId = 'user-1'
// 
//     const validClaimMock = testsFixtures.claim.dataset.default[0]
//     const claimId = validClaimMock.id
// 
//     it('returns EDI buffer when resolved_837 is present', async () => {
//       searchSpy.mockResolvedValue({
//         hits: {
//           hits: [
//             {
//               _source: {
//                 ...validClaimMock,
//                 recommendation: {
//                   created_at: new Date().toISOString(),
//                   x12_837: 'ISA*00*EDI-CONTENT'
//                 }
//               }
//             }
//           ]
//         }
//       })
// 
//       const result = await manager.getClaimEDIBuffer(claimId, requestId, userId)
// 
//       expect(result).toMatchObject({
//         filename: `Claim_${claimId}.edi`,
//         mimeType: 'application/edi-x12'
//       })
// 
//       // separately test the buffer
//       expect(result.content.equals(Buffer.from('ISA*00*EDI-CONTENT'))).toBe(
//         true
//       )
//     })
// 
//     it('throws 404 if x12_837 is missing', async () => {
//       searchSpy.mockResolvedValue({
//         hits: {
//           hits: [
//             {
//               _source: {
//                 ...validClaimMock,
//                 // Missing x12_837 field
//                 recommendation: undefined
//               }
//             }
//           ]
//         }
//       })
// 
//       await expect(
//         manager.getClaimEDIBuffer(claimId, requestId)
//       ).rejects.toThrowError(`Claim EDI not found: ${claimId}`)
// 
//       try {
//         await manager.getClaimEDIBuffer(claimId, requestId)
//       } catch (e: any) {
//         expect(e.statusCode).toBe(404)
//       }
//     })
// 
//     it('throws 404 if error.statusCode is 404', async () => {
//       const err = new Error('Not found')
//       ;(err as any).statusCode = 404
//       searchSpy.mockRejectedValue(err)
// 
//       await expect(
//         manager.getClaimEDIBuffer(claimId, requestId)
//       ).rejects.toMatchObject({
//         message: `Claim EDI not found: ${claimId}`,
//         statusCode: 404
//       })
//     })
// 
//     it('throws 404 if error.response.status is 404', async () => {
//       const err = new Error('missing') as any
//       err.response = { status: 404 }
// 
//       searchSpy.mockRejectedValue(err)
// 
//       await expect(
//         manager.getClaimEDIBuffer(claimId, requestId)
//       ).rejects.toThrowError(`Claim EDI not found: ${claimId}`)
// 
//       try {
//         await manager.getClaimEDIBuffer(claimId, requestId)
//       } catch (e: any) {
//         expect(e.statusCode).toBe(404)
//       }
//     })
// 
//     it('throws generic error if schema validation fails', async () => {
//       searchSpy.mockResolvedValue({
//         hits: {
//           hits: [
//             {
//               _source: { id: 'bad-claim' } // missing all required fields
//             }
//           ]
//         }
//       })
// 
//       await expect(
//         manager.getClaimEDIBuffer(claimId, requestId)
//       ).rejects.toMatchObject({
//         statusCode: 500
//       })
//     })
// 
//     it('handles string error', async () => {
//       searchSpy.mockRejectedValue('fail string')
// 
//       await expect(
//         manager.getClaimEDIBuffer(claimId, requestId)
//       ).rejects.toMatchObject({
//         message: 'fail string',
//         statusCode: 500
//       })
//     })
// 
//     it('handles null error', async () => {
//       searchSpy.mockRejectedValue(null)
// 
//       await expect(
//         manager.getClaimEDIBuffer(claimId, requestId)
//       ).rejects.toMatchObject({
//         message: 'Unknown error',
//         statusCode: 500
//       })
//     })
// 
//     it('logs error details', async () => {
//       searchSpy.mockRejectedValue('bad')
// 
//       await expect(
//         manager.getClaimEDIBuffer(claimId, requestId)
//       ).rejects.toThrow()
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error while retrieving claim EDI data',
//         requestId,
//         userId: undefined,
//         metadata: {
//           claimId,
//           error: 'bad'
//         }
//       })
//     })
// 
//     it('throws if ClaimSchema.parse fails in getClaimEDIBuffer', async () => {
//       searchSpy.mockResolvedValue({
//         hits: {
//           hits: [
//             {
//               _source: { _id: 'test', resolved_837: 123 } // invalid type
//             }
//           ]
//         }
//       })
// 
//       await expect(
//         manager.getClaimEDIBuffer(claimId, requestId)
//       ).rejects.toThrow()
//     })
// 
//     it('handles non-string message without crashing in getClaimEDIBuffer', async () => {
//       searchSpy.mockRejectedValue({ message: 404 }) // number
// 
//       await expect(
//         manager.getClaimEDIBuffer(claimId, requestId)
//       ).rejects.toMatchObject({
//         message: '404',
//         statusCode: 500
//       })
//     })
// 
//     it('throws when rawResults is undefined in getClaimEDIBuffer', async () => {
//       searchSpy.mockResolvedValue(undefined)
//       await expect(
//         manager.getClaimEDIBuffer(claimId, requestId)
//       ).rejects.toThrow()
//     })
//   })
// 
//   describe('logFeedback', () => {
//     const feedbackRequest = {
//       orgID: 'org-123',
//       claimId: 'claim-456',
//       feedbackType: 'up' as const,
//       comment: 'Great recommendation!'
//     }
// 
//     beforeEach(() => {
//       jest
//         .spyOn(Date.prototype, 'toISOString')
//         .mockReturnValue('2024-01-01T00:00:00.000Z')
//     })
// 
//     afterEach(() => {
//       jest.restoreAllMocks()
//     })
// 
//     it('successfully logs feedback with comment', async () => {
//       await expect(
//         manager.logFeedback(feedbackRequest, userId, requestId)
//       ).resolves.toBeUndefined()
// 
//       expect(logInfoSpy).toHaveBeenCalledWith({
//         message: 'Customer feedback logged',
//         requestId,
//         userId,
//         metadata: {
//           feedback: {
//             ts: '2024-01-01T00:00:00.000Z',
//             service: 'service-ux-api-webapp',
//             orgID: 'org-123',
//             claimId: 'claim-456',
//             userId,
//             feedbackType: 'up',
//             comment: 'Great recommendation!'
//           }
//         }
//       })
//       expect(logErrorSpy).not.toHaveBeenCalled()
//     })
// 
//     it('successfully logs feedback without comment', async () => {
//       const feedbackWithoutComment = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'down' as const
//       }
// 
//       await expect(
//         manager.logFeedback(feedbackWithoutComment, userId, requestId)
//       ).resolves.toBeUndefined()
// 
//       expect(logInfoSpy).toHaveBeenCalledWith({
//         message: 'Customer feedback logged',
//         requestId,
//         userId,
//         metadata: {
//           feedback: {
//             ts: '2024-01-01T00:00:00.000Z',
//             service: 'service-ux-api-webapp',
//             orgID: 'org-123',
//             claimId: 'claim-456',
//             userId,
//             feedbackType: 'down'
//           }
//         }
//       })
//       expect(logErrorSpy).not.toHaveBeenCalled()
//     })
// 
//     it('logs feedback without requestId', async () => {
//       await expect(
//         manager.logFeedback(feedbackRequest, userId)
//       ).resolves.toBeUndefined()
// 
//       expect(logInfoSpy).toHaveBeenCalledWith({
//         message: 'Customer feedback logged',
//         requestId: undefined,
//         userId,
//         metadata: {
//           feedback: {
//             ts: '2024-01-01T00:00:00.000Z',
//             service: 'service-ux-api-webapp',
//             orgID: 'org-123',
//             claimId: 'claim-456',
//             userId,
//             feedbackType: 'up',
//             comment: 'Great recommendation!'
//           }
//         }
//       })
//     })
// 
//     it('handles errors during feedback logging', async () => {
//       // Force an error by mocking Date.toISOString to throw
//       jest.spyOn(Date.prototype, 'toISOString').mockImplementation(() => {
//         throw new Error('Date formatting failed')
//       })
// 
//       await expect(
//         manager.logFeedback(feedbackRequest, userId, requestId)
//       ).rejects.toThrow('Date formatting failed')
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error logging customer feedback',
//         requestId,
//         userId,
//         metadata: {
//           orgID: 'org-123',
//           claimId: 'claim-456',
//           feedbackType: 'up',
//           comment: 'Great recommendation!',
//           error: 'Date formatting failed'
//         }
//       })
//     })
// 
//     it('handles non-Error exceptions during feedback logging', async () => {
//       // Force a non-Error exception
//       jest.spyOn(Date.prototype, 'toISOString').mockImplementation(() => {
//         throw 'String error'
//       })
// 
//       await expect(
//         manager.logFeedback(feedbackRequest, userId, requestId)
//       ).rejects.toEqual('String error')
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error logging customer feedback',
//         requestId,
//         userId,
//         metadata: {
//           orgID: 'org-123',
//           claimId: 'claim-456',
//           feedbackType: 'up',
//           comment: 'Great recommendation!',
//           error: 'String error'
//         }
//       })
//     })
// 
//     it('logs feedback with empty comment correctly', async () => {
//       const feedbackWithEmptyComment = {
//         orgID: 'org-123',
//         claimId: 'claim-456',
//         feedbackType: 'up' as const,
//         comment: ''
//       }
// 
//       await expect(
//         manager.logFeedback(feedbackWithEmptyComment, userId, requestId)
//       ).resolves.toBeUndefined()
// 
//       // Should not include comment in the logged metadata since it's empty
//       expect(logInfoSpy).toHaveBeenCalledWith({
//         message: 'Customer feedback logged',
//         requestId,
//         userId,
//         metadata: {
//           feedback: {
//             ts: '2024-01-01T00:00:00.000Z',
//             service: 'service-ux-api-webapp',
//             orgID: 'org-123',
//             claimId: 'claim-456',
//             userId,
//             feedbackType: 'up'
//             // note: no comment field because it's falsy
//           }
//         }
//       })
//     })
//   })
// 
//   describe('getFilterOptions', () => {
//     it('returns filtered options for single field with search term', async () => {
//       const mockAggregationResponse = {
//         hits: { hits: [] },
//         aggregations: {
//           unique_values: {
//             buckets: [{ key: 'Aetna' }, { key: 'Blue Cross' }, { key: 'Cigna' }]
//           }
//         }
//       }
//       searchSpy.mockResolvedValue(mockAggregationResponse)
// 
//       const request = {
//         field: 'payer' as const,
//         search: 'a',
//         limit: 50
//       }
// 
//       const result = await manager.getFilterOptions(
//         request,
//         ['org1'],
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(['Aetna', 'Blue Cross', 'Cigna'])
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           size: 0,
//           query: {
//             bool: {
//               filter: [{ terms: { organization_id: ['org1'] } }],
//               should: [
//                 {
//                   wildcard: {
//                     'payer.name': { value: 'a*', case_insensitive: true }
//                   }
//                 }
//               ],
//               minimum_should_match: 1
//             }
//           },
//           aggs: {
//             unique_values: {
//               terms: {
//                 field: 'payer.name',
//                 size: 50,
//                 order: { _key: 'asc' },
//                 missing: ''
//               }
//             }
//           }
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('returns all options for single field without search term', async () => {
//       const mockAggregationResponse = {
//         hits: { hits: [] },
//         aggregations: {
//           unique_values: {
//             buckets: [
//               { key: 'Active' },
//               { key: 'Submitted' },
//               { key: 'Processed' }
//             ]
//           }
//         }
//       }
//       searchSpy.mockResolvedValue(mockAggregationResponse)
// 
//       const request = {
//         field: 'claimStatus' as const,
//         limit: 25
//       }
// 
//       const result = await manager.getFilterOptions(
//         request,
//         undefined,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(['Active', 'Processed', 'Submitted'])
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           size: 0,
//           query: {
//             bool: {
//               filter: []
//             }
//           },
//           aggs: {
//             unique_values: {
//               terms: {
//                 field: 'status',
//                 size: 25,
//                 order: { _key: 'asc' },
//                 missing: ''
//               }
//             }
//           }
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('delegates to getPatientNameFilterOptions for patientName field', async () => {
//       const mockCompositeResponse = {
//         hits: { hits: [] },
//         aggregations: {
//           patient_names: {
//             buckets: [
//               { key: { firstname: 'John', lastname: 'Doe' } },
//               { key: { firstname: 'Jane', lastname: 'Smith' } }
//             ]
//           }
//         }
//       }
//       searchSpy.mockResolvedValue(mockCompositeResponse)
// 
//       const request = {
//         field: 'patientName' as const,
//         search: 'john',
//         limit: 30
//       }
// 
//       const result = await manager.getFilterOptions(
//         request,
//         ['org1', 'org2'],
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(['John Doe'])
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           size: 0,
//           query: {
//             bool: {
//               filter: [{ terms: { organization_id: ['org1', 'org2'] } }],
//               should: expect.arrayContaining([
//                 {
//                   wildcard: {
//                     'patient.firstname': {
//                       value: 'john*',
//                       case_insensitive: true
//                     }
//                   }
//                 },
//                 {
//                   wildcard: {
//                     'patient.lastname': {
//                       value: 'john*',
//                       case_insensitive: true
//                     }
//                   }
//                 }
//               ]),
//               minimum_should_match: 1
//             }
//           },
//           aggs: {
//             patient_names: {
//               composite: {
//                 size: 30,
//                 sources: [
//                   { firstname: { terms: { field: 'patient.firstname' } } },
//                   { lastname: { terms: { field: 'patient.lastname' } } }
//                 ]
//               }
//             }
//           }
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('filters out empty values from aggregation results', async () => {
//       const mockAggregationResponse = {
//         hits: { hits: [] },
//         aggregations: {
//           unique_values: {
//             buckets: [
//               { key: 'Valid Option' },
//               { key: '' }, // Empty value should be filtered out
//               { key: 'Another Option' }
//             ]
//           }
//         }
//       }
//       searchSpy.mockResolvedValue(mockAggregationResponse)
// 
//       const request = {
//         field: 'payer' as const,
//         limit: 50
//       }
// 
//       const result = await manager.getFilterOptions(
//         request,
//         undefined,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(['Another Option', 'Valid Option'])
//     })
// 
//     it('uses default limit of 50 when not specified', async () => {
//       const mockAggregationResponse = {
//         hits: { hits: [] },
//         aggregations: {
//           unique_values: {
//             buckets: [{ key: 'Test' }]
//           }
//         }
//       }
//       searchSpy.mockResolvedValue(mockAggregationResponse)
// 
//       const request = {
//         field: 'payer' as const
//         // No limit specified - should default to 50
//       }
// 
//       await manager.getFilterOptions(request, undefined, requestId, userId)
// 
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           aggs: {
//             unique_values: {
//               terms: expect.objectContaining({
//                 size: 50
//               })
//             }
//           }
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('logs and throws error on failure', async () => {
//       const testError = new Error('Elasticsearch error')
//       searchSpy.mockRejectedValue(testError)
// 
//       const request = {
//         field: 'payer' as const,
//         search: 'test',
//         limit: 25
//       }
// 
//       await expect(
//         manager.getFilterOptions(request, undefined, requestId, userId)
//       ).rejects.toThrow('Elasticsearch error')
// 
//       expect(logErrorSpy).toHaveBeenCalledWith({
//         message: 'Error while retrieving filter options',
//         requestId,
//         userId,
//         metadata: {
//           field: 'payer',
//           search: 'test',
//           limit: 25,
//           error: 'Elasticsearch error'
//         }
//       })
//     })
//   })
// 
//   describe('getPatientNameFilterOptions', () => {
//     it('returns combined patient names from composite aggregation', async () => {
//       const mockCompositeResponse = {
//         hits: { hits: [] },
//         aggregations: {
//           patient_names: {
//             buckets: [
//               { key: { firstname: 'John', lastname: 'Doe' } },
//               { key: { firstname: 'Jane', lastname: 'Smith' } },
//               { key: { firstname: 'Bob', lastname: 'Johnson' } }
//             ]
//           }
//         }
//       }
//       searchSpy.mockResolvedValue(mockCompositeResponse)
// 
//       // Use reflection to access the private method for testing
//       const getPatientNameFilterOptions = (
//         manager as any
//       ).getPatientNameFilterOptions.bind(manager)
// 
//       const result = await getPatientNameFilterOptions(
//         'john',
//         30,
//         ['org1'],
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(['Bob Johnson', 'John Doe'])
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           size: 0,
//           query: {
//             bool: {
//               filter: [{ terms: { organization_id: ['org1'] } }],
//               should: expect.arrayContaining([
//                 {
//                   wildcard: {
//                     'patient.firstname': {
//                       value: 'john*',
//                       case_insensitive: true
//                     }
//                   }
//                 },
//                 {
//                   wildcard: {
//                     'patient.lastname': {
//                       value: 'john*',
//                       case_insensitive: true
//                     }
//                   }
//                 }
//               ]),
//               minimum_should_match: 1
//             }
//           },
//           aggs: {
//             patient_names: {
//               composite: {
//                 size: 30,
//                 sources: [
//                   { firstname: { terms: { field: 'patient.firstname' } } },
//                   { lastname: { terms: { field: 'patient.lastname' } } }
//                 ]
//               }
//             }
//           }
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('returns all patient names when no search term provided', async () => {
//       const mockCompositeResponse = {
//         hits: { hits: [] },
//         aggregations: {
//           patient_names: {
//             buckets: [
//               { key: { firstname: 'Alice', lastname: 'Brown' } },
//               { key: { firstname: 'Charlie', lastname: 'Davis' } }
//             ]
//           }
//         }
//       }
//       searchSpy.mockResolvedValue(mockCompositeResponse)
// 
//       const getPatientNameFilterOptions = (
//         manager as any
//       ).getPatientNameFilterOptions.bind(manager)
// 
//       const result = await getPatientNameFilterOptions(
//         '',
//         50,
//         undefined,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(['Alice Brown', 'Charlie Davis'])
//       expect(searchSpy).toHaveBeenCalledWith(
//         'claims',
//         expect.objectContaining({
//           query: {
//             bool: {
//               filter: []
//             }
//           }
//         }),
//         requestId,
//         userId
//       )
//     })
// 
//     it('handles missing firstname or lastname gracefully', async () => {
//       const mockCompositeResponse = {
//         hits: { hits: [] },
//         aggregations: {
//           patient_names: {
//             buckets: [
//               { key: { firstname: 'John', lastname: '' } },
//               { key: { firstname: '', lastname: 'Smith' } },
//               { key: { firstname: 'Jane', lastname: 'Doe' } }
//             ]
//           }
//         }
//       }
//       searchSpy.mockResolvedValue(mockCompositeResponse)
// 
//       const getPatientNameFilterOptions = (
//         manager as any
//       ).getPatientNameFilterOptions.bind(manager)
// 
//       const result = await getPatientNameFilterOptions(
//         '',
//         50,
//         undefined,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(['Jane Doe', 'John', 'Smith'])
//     })
// 
//     it('removes duplicate names and sorts results', async () => {
//       const mockCompositeResponse = {
//         hits: { hits: [] },
//         aggregations: {
//           patient_names: {
//             buckets: [
//               { key: { firstname: 'John', lastname: 'Doe' } },
//               { key: { firstname: 'John', lastname: 'Doe' } }, // Duplicate
//               { key: { firstname: 'Alice', lastname: 'Brown' } }
//             ]
//           }
//         }
//       }
//       searchSpy.mockResolvedValue(mockCompositeResponse)
// 
//       const getPatientNameFilterOptions = (
//         manager as any
//       ).getPatientNameFilterOptions.bind(manager)
// 
//       const result = await getPatientNameFilterOptions(
//         '',
//         50,
//         undefined,
//         requestId,
//         userId
//       )
// 
//       expect(result).toEqual(['Alice Brown', 'John Doe'])
//     })
//   })
// 
//   describe('buildFilters', () => {
//     // Access the private method for testing - using any here is acceptable for testing private methods
//     const buildFilters = (
//       claimFilters: ClaimDomain.ClaimFilter[]
//     ): Record<string, unknown>[] => {
//       // eslint-disable-next-line @typescript-eslint/no-explicit-any
//       return (manager as any).buildFilters(claimFilters)
//     }
// 
//     describe('TERMS filters', () => {
//       it('should handle regular TERMS filter for single fields', () => {
//         const filters = [
//           {
//             type: 'TERMS',
//             field: 'payer',
//             values: ['Blue Cross', 'Aetna']
//           }
//         ] satisfies ClaimDomain.ClaimFilter[]
// 
//         const result = buildFilters(filters)
// 
//         expect(result).toEqual([
//           {
//             terms: {
//               'payer.name': ['Blue Cross', 'Aetna']
//             }
//           }
//         ])
//       })
// 
//       it('should handle patientName TERMS filter with full names', () => {
//         const filters = [
//           {
//             type: 'TERMS',
//             field: 'patientName',
//             values: ['John Doe', 'Jane Smith']
//           }
//         ] satisfies ClaimDomain.ClaimFilter[]
// 
//         const result = buildFilters(filters)
// 
//         expect(result).toEqual([
//           {
//             bool: {
//               should: [
//                 {
//                   bool: {
//                     must: [
//                       { term: { 'patient.firstname': 'John' } },
//                       { term: { 'patient.lastname': 'Doe' } }
//                     ]
//                   }
//                 },
//                 {
//                   bool: {
//                     must: [
//                       { term: { 'patient.firstname': 'Jane' } },
//                       { term: { 'patient.lastname': 'Smith' } }
//                     ]
//                   }
//                 }
//               ],
//               minimum_should_match: 1
//             }
//           }
//         ])
//       })
// 
//       it('should handle patientName TERMS filter with single names', () => {
//         const filters = [
//           {
//             type: 'TERMS',
//             field: 'patientName',
//             values: ['John']
//           }
//         ] satisfies ClaimDomain.ClaimFilter[]
// 
//         const result = buildFilters(filters)
// 
//         expect(result).toEqual([
//           {
//             bool: {
//               should: [
//                 {
//                   bool: {
//                     should: [
//                       { term: { 'patient.firstname': 'John' } },
//                       { term: { 'patient.lastname': 'John' } }
//                     ],
//                     minimum_should_match: 1
//                   }
//                 }
//               ],
//               minimum_should_match: 1
//             }
//           }
//         ])
//       })
// 
//       it('should handle multiple TERMS filters', () => {
//         const filters = [
//           {
//             type: 'TERMS',
//             field: 'payer',
//             values: ['Blue Cross']
//           },
//           {
//             type: 'TERMS',
//             field: 'claimStatus',
//             values: ['SUBMITTED', 'PAID']
//           }
//         ] satisfies ClaimDomain.ClaimFilter[]
// 
//         const result = buildFilters(filters)
// 
//         expect(result).toEqual([
//           {
//             terms: {
//               'payer.name': ['Blue Cross']
//             }
//           },
//           {
//             terms: {
//               status: ['SUBMITTED', 'PAID']
//             }
//           }
//         ])
//       })
//     })
// 
//     describe('RANGE filters', () => {
//       it('should handle RANGE filter with both gte and lte values', () => {
//         const filters = [
//           {
//             type: 'RANGE',
//             field: 'potentialAmount',
//             gte_value: 1000,
//             lte_value: 5000
//           }
//         ] satisfies ClaimDomain.ClaimFilter[]
// 
//         const result = buildFilters(filters)
// 
//         expect(result).toEqual([
//           {
//             range: {
//               'service_totals.potential_amount': {
//                 gte: 1000,
//                 lte: 5000
//               }
//             }
//           }
//         ])
//       })
// 
//       it('should handle RANGE filter with only gte value', () => {
//         const filters = [
//           {
//             type: 'RANGE',
//             field: 'potentialAmount',
//             gte_value: 1000
//           }
//         ] satisfies ClaimDomain.ClaimFilter[]
// 
//         const result = buildFilters(filters)
// 
//         expect(result).toEqual([
//           {
//             range: {
//               'service_totals.potential_amount': {
//                 gte: 1000
//               }
//             }
//           }
//         ])
//       })
// 
//       it('should handle RANGE filter with only lte value', () => {
//         const filters = [
//           {
//             type: 'RANGE',
//             field: 'potentialAmount',
//             lte_value: 5000
//           }
//         ] satisfies ClaimDomain.ClaimFilter[]
// 
//         const result = buildFilters(filters)
// 
//         expect(result).toEqual([
//           {
//             range: {
//               'service_totals.potential_amount': {
//                 lte: 5000
//               }
//             }
//           }
//         ])
//       })
// 
//       it('should ignore RANGE filter with no values', () => {
//         const filters = [
//           {
//             type: 'RANGE',
//             field: 'potentialAmount'
//           }
//         ] satisfies ClaimDomain.ClaimFilter[]
// 
//         const result = buildFilters(filters)
// 
//         expect(result).toEqual([])
//       })
//     })
// 
//     describe('mixed filters', () => {
//       it('should handle combination of TERMS and RANGE filters', () => {
//         const filters = [
//           {
//             type: 'TERMS',
//             field: 'payer',
//             values: ['Blue Cross']
//           },
//           {
//             type: 'RANGE',
//             field: 'potentialAmount',
//             gte_value: 1000,
//             lte_value: 5000
//           },
//           {
//             type: 'TERMS',
//             field: 'patientName',
//             values: ['John Doe']
//           }
//         ] satisfies ClaimDomain.ClaimFilter[]
// 
//         const result = buildFilters(filters)
// 
//         expect(result).toEqual([
//           {
//             terms: {
//               'payer.name': ['Blue Cross']
//             }
//           },
//           {
//             range: {
//               'service_totals.potential_amount': {
//                 gte: 1000,
//                 lte: 5000
//               }
//             }
//           },
//           {
//             bool: {
//               should: [
//                 {
//                   bool: {
//                     must: [
//                       { term: { 'patient.firstname': 'John' } },
//                       { term: { 'patient.lastname': 'Doe' } }
//                     ]
//                   }
//                 }
//               ],
//               minimum_should_match: 1
//             }
//           }
//         ])
//       })
//     })
// 
//     it('should return empty array for empty filters', () => {
//       const result = buildFilters([] satisfies ClaimDomain.ClaimFilter[])
//       expect(result).toEqual([])
//     })
//   })
// 
//   describe('buildElasticsearchQuery - new filtering logic', () => {
//     let buildElasticsearchQuery: (request: any) => any
// 
//     beforeEach(() => {
//       buildElasticsearchQuery = (manager as any).buildElasticsearchQuery.bind(
//         manager
//       )
//     })
// 
//     it('should handle dateRange filter', () => {
//       const request = {
//         pageSize: 25,
//         organizationIds: ['org1'],
//         dateRange: {
//           start: '2024-01-01T00:00:00.000Z',
//           end: '2024-01-31T23:59:59.999Z'
//         }
//       }
// 
//       const result = buildElasticsearchQuery(request)
// 
//       expect(result.query.bool.filter).toContainEqual({
//         terms: { organization_id: ['org1'] }
//       })
//       expect(result.query.bool.filter).toContainEqual({
//         range: {
//           updated_at: {
//             gte: '2024-01-01T00:00:00.000Z',
//             lte: '2024-01-31T23:59:59.999Z'
//           }
//         }
//       })
//     })
// 
//     it('should handle claimFilters', () => {
//       const request = {
//         pageSize: 25,
//         organizationIds: ['org1'],
//         claimFilters: [
//           {
//             type: 'TERMS',
//             field: 'payer',
//             values: ['Blue Cross']
//           },
//           {
//             type: 'RANGE',
//             field: 'potentialAmount',
//             gte_value: 1000,
//             lte_value: 5000
//           }
//         ]
//       }
// 
//       const result = buildElasticsearchQuery(request)
// 
//       expect(result.query.bool.filter).toContainEqual({
//         terms: { organization_id: ['org1'] }
//       })
//       expect(result.query.bool.filter).toContainEqual({
//         terms: {
//           'payer.name': ['Blue Cross']
//         }
//       })
//       expect(result.query.bool.filter).toContainEqual({
//         range: {
//           'service_totals.potential_amount': {
//             gte: 1000,
//             lte: 5000
//           }
//         }
//       })
//     })
// 
//     it('should handle combination of dateRange, claimFilters, and search', () => {
//       const request = {
//         pageSize: 25,
//         organizationIds: ['org1'],
//         dateRange: {
//           start: '2024-01-01T00:00:00.000Z',
//           end: '2024-01-31T23:59:59.999Z'
//         },
//         claimFilters: [
//           {
//             type: 'TERMS',
//             field: 'payer',
//             values: ['Blue Cross']
//           }
//         ],
//         search: 'John Doe'
//       }
// 
//       const result = buildElasticsearchQuery(request)
// 
//       // Check filters
//       expect(result.query.bool.filter).toContainEqual({
//         terms: { organization_id: ['org1'] }
//       })
//       expect(result.query.bool.filter).toContainEqual({
//         range: {
//           updated_at: {
//             gte: '2024-01-01T00:00:00.000Z',
//             lte: '2024-01-31T23:59:59.999Z'
//           }
//         }
//       })
//       expect(result.query.bool.filter).toContainEqual({
//         terms: {
//           'payer.name': ['Blue Cross']
//         }
//       })
// 
//       // Check search queries
//       expect(result.query.bool.should).toBeDefined()
//       expect(result.query.bool.minimum_should_match).toBe(1)
//     })
// 
//     it('should handle request with only organizationIds', () => {
//       const request = {
//         pageSize: 50,
//         organizationIds: ['org1', 'org2']
//       }
// 
//       const result = buildElasticsearchQuery(request)
// 
//       expect(result.query.bool.filter).toEqual([
//         {
//           terms: { organization_id: ['org1', 'org2'] }
//         }
//       ])
//       expect(result.query.bool.should).toBeUndefined()
//       expect(result.query.bool.minimum_should_match).toBeUndefined()
//     })
// 
//     it('should handle empty claimFilters array', () => {
//       const request = {
//         pageSize: 25,
//         organizationIds: ['org1'],
//         claimFilters: []
//       }
// 
//       const result = buildElasticsearchQuery(request)
// 
//       expect(result.query.bool.filter).toEqual([
//         {
//           terms: { organization_id: ['org1'] }
//         }
//       ])
//     })
// 
//     it('should skip dateRange when not provided', () => {
//       const request = {
//         pageSize: 25,
//         organizationIds: ['org1'],
//         claimFilters: [
//           {
//             type: 'TERMS',
//             field: 'payer',
//             values: ['Blue Cross']
//           }
//         ]
//       }
// 
//       const result = buildElasticsearchQuery(request)
// 
//       expect(result.query.bool.filter).toEqual([
//         {
//           terms: { organization_id: ['org1'] }
//         },
//         {
//           terms: {
//             'payer.name': ['Blue Cross']
//           }
//         }
//       ])
//     })
// 
//     it('should skip claimFilters when not provided', () => {
//       const request = {
//         pageSize: 25,
//         organizationIds: ['org1'],
//         dateRange: {
//           start: '2024-01-01T00:00:00.000Z',
//           end: '2024-01-31T23:59:59.999Z'
//         }
//       }
// 
//       const result = buildElasticsearchQuery(request)
// 
//       expect(result.query.bool.filter).toEqual([
//         {
//           terms: { organization_id: ['org1'] }
//         },
//         {
//           range: {
//             updated_at: {
//               gte: '2024-01-01T00:00:00.000Z',
//               lte: '2024-01-31T23:59:59.999Z'
//             }
//           }
//         }
//       ])
//     })
//   })
// })
