import { createFixture } from '@/library-common-resources/testing/utils'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { TestUtils } from '@/src/lib/tests/TestUtils'

const userContext: UserDomain.UserContext = {
  requestId: 'test-req-id',
  userId: 'test@example.com'
}

function buildDistinctSearchResults<
  TListParams extends
    | CommonDomain.OffsetPaginationListParams
    | CommonDomain.CursorPaginationListParams
>(
  listParams: TListParams,
  field: string,
  values: string[]
): ListParamsSearchResults {
  const rawResults = CommonDomain.validators.EsSearchResultsSchema.parse({
    hits: {
      total: {
        value: 0,
        relation: 'eq'
      },
      hits: []
    },
    aggregations: {
      distinct_values: {
        buckets: values.map(value => ({
          key: {
            [field]: value
          }
        }))
      },
      distinct_total: {
        value: values.length
      }
    }
  })

  return new ListParamsSearchResults(rawResults, listParams)
}

function buildRawDistinctSearchResults(
  field: string,
  values: string[]
): CommonDomain.EsSearchResults {
  return CommonDomain.validators.EsSearchResultsSchema.parse({
    hits: {
      total: { value: 0, relation: 'eq' },
      hits: []
    },
    aggregations: {
      distinct_values: {
        buckets: values.map(value => ({ key: { [field]: value } }))
      },
      distinct_total: { value: values.length }
    }
  })
}

describe('beta list controllers distinct data', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()

    // v2 list endpoints expand an empty org selection to the user's accessible orgs.
    testEnvironment.spies.organizationsController
      .spyFor('getOrganizationList')
      .mockResolvedValue({
        docs: [
          {
            ...createFixture(OrganizationDomain.validators.OrganizationSchema),
            id: 'org-1',
            name: 'Org One'
          }
        ]
      })
  })

  it('preserves distinct payer values in claims list responses', async () => {
    const listParams =
      ClaimsV2Domain.validators.ClaimsV2GetListParamsSchema.parse({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: 'payer.name'
      })

    // ClaimsV2Service calls searchRawDocuments directly (it injects the nested
    // high_confidence query before executing the generic ListParams query).
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue(
        buildRawDistinctSearchResults('payer.name', ['Aetna', 'Blue Shield'])
      )

    const response =
      await testEnvironment.claimsV2Controller.getClaimsWithListParams(
        listParams,
        userContext
      )

    expect(response.data).toEqual([])
    expect(response.distinctData).toEqual([
      { 'payer.name': 'Aetna' },
      { 'payer.name': 'Blue Shield' }
    ])
  })

  it('normalizes encounterId sort requests to encounter.id for claims list queries', async () => {
    const listParams =
      ClaimsV2Domain.validators.ClaimsV2GetListParamsSchema.parse({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: 'encounter.id',
        sort: [['encounterId', 'asc']]
      })

    // ClaimsV2Service calls searchRawDocuments directly.
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue(
        buildRawDistinctSearchResults('encounter.id', ['ENC-001'])
      )

    await testEnvironment.claimsV2Controller.getClaimsWithListParams(
      listParams,
      userContext
    )

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        aggs: expect.objectContaining({
          distinct_values: expect.objectContaining({
            composite: expect.objectContaining({
              sources: expect.arrayContaining([
                expect.objectContaining({
                  'encounter.id': expect.objectContaining({
                    terms: expect.objectContaining({ field: 'encounter.id' })
                  })
                })
              ])
            })
          })
        })
      }),
      expect.any(String),
      expect.any(String)
    )
  })

  it('returns denial-code distinct options through the generic flat path', async () => {
    // denial_code_items is mapped as an ES object, so denial_code_items.code is a
    // flat keyword handled by the generic composite distinct aggregation — the
    // '(unknown)' sentinel is a literal value, no nested carc/rarc agg required.
    const listParams =
      ClaimsV2Domain.validators.ClaimsV2GetListParamsSchema.parse({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: 'denial_code_items.code'
      })

    const searchRawSpy = testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue(
        buildRawDistinctSearchResults('denial_code_items.code', [
          '(unknown)',
          'CO45',
          'CO96',
          'N130'
        ])
      )

    const response =
      await testEnvironment.claimsV2Controller.getClaimsWithListParams(
        listParams,
        userContext
      )

    expect(response.data).toEqual([])
    expect(response.distinctData).toEqual([
      { 'denial_code_items.code': '(unknown)' },
      { 'denial_code_items.code': 'CO45' },
      { 'denial_code_items.code': 'CO96' },
      { 'denial_code_items.code': 'N130' }
    ])
    expect(response.metadata.pagination).toMatchObject({
      total: 4,
      hasMore: false
    })

    // No denial-specific nested aggregation — denial codes use the generic agg.
    const [, esQuery] = searchRawSpy.mock.calls[0]
    expect(
      (esQuery as { aggs?: Record<string, unknown> }).aggs
        ?.denial_codes_distinct
    ).toBeUndefined()
  })

  it('preserves distinct payer values in encounter list responses', async () => {
    const listParams =
      EncounterDomain.validators.EncounterGetListParamsSchema.parse({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: 'payer.name'
      })

    testEnvironment.spies.dataService
      .spyFor('searchDocumentsByListParams')
      .mockResolvedValue(
        buildDistinctSearchResults(listParams, 'payer.name', [
          'Aetna',
          'Blue Shield'
        ])
      )

    const response =
      await testEnvironment.encounterController.getEncountersWithListParams(
        listParams,
        userContext
      )

    expect(response.data).toEqual([])
    expect(response.distinctData).toEqual([
      { 'payer.name': 'Aetna' },
      { 'payer.name': 'Blue Shield' }
    ])
  })

  it('preserves distinct payer values in service list responses', async () => {
    const listParams =
      ServiceDomain.validators.ServiceGetListParamsSchema.parse({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: 'payer.name'
      })

    // ServiceV2Service calls searchRawDocuments directly so it can read
    // runtime-field values that don't live in `_source`.
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue(
        buildRawDistinctSearchResults('payer.name', ['Aetna', 'Blue Shield'])
      )

    const response =
      await testEnvironment.serviceController.getServicesWithListParams(
        listParams,
        userContext
      )

    expect(response.data).toEqual([])
    expect(response.distinctData).toEqual([
      { 'payer.name': 'Aetna' },
      { 'payer.name': 'Blue Shield' }
    ])
  })
})
