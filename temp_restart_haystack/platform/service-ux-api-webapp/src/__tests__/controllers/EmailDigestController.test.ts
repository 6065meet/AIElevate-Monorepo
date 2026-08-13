import { z } from 'zod'
import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { TestUtils } from '@/src/lib/tests/TestUtils'

const mockUserContext = {
  userId: 'test-user-id',
  requestId: 'test-request-id'
} satisfies UserDomain.UserContext

const mockReportDoc = {
  id: 'report-1',
  scheduler_id: 'sched-1',
  title: 'Weekly Report 2026-02-24',
  image_path: 'report-images/report-1.png',
  delete_date: '2026-03-26T00:00:00.000Z',
  access_token: 'valid-token-abc123',
  generated_at: '2026-02-24T10:00:00.000Z',
  image_size: 204800,
  image_width: 1280,
  image_height: 2200,
  recipients_sent_to: ['user@example.com'],
  email_sent_at: '2026-02-24T10:01:00.000Z'
} satisfies EmailDigestDomain.EmailDigestReports

const mockUpdateByQueryResponse = createFixture(
  CommonDomain.validators.UpdateByQueryResponseSchema
)

describe('EmailDigestController getSchedulers', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.emailDigestController

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    jest.clearAllMocks()
  })

  it('adds default filter to exclude preview schedulers', async () => {
    const listParams =
      EmailDigestDomain.validators.EmailDigestSchedulersGetListParamsSchema.parse(
        {
          type: 'offset',
          page: 1,
          size: 20,
          filter: []
        }
      )

    const regularScheduler = {
      ...createFixture(
        EmailDigestDomain.validators.EmailDigestSchedulersSchema
      ),
      id: 'regular-scheduler-1',
      preview: false
    }

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        ...createFixture(CommonDomain.validators.EsSearchResultsSchema),
        hits: {
          total: { value: 1, relation: 'eq' },
          hits: [
            {
              _id: regularScheduler.id,
              _index: 'email_digest_schedulers',
              _score: 1,
              _source: regularScheduler
            }
          ]
        }
      })

    const result = await controller.getSchedulers(listParams, mockUserContext)

    expect(result).toEqual({
      data: [
        expect.objectContaining({
          id: 'regular-scheduler-1',
          preview: false
        })
      ],
      metadata: expect.objectContaining({
        pagination: expect.objectContaining({
          total: 1
        })
      })
    })
    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('email_digest_schedulers'),
      expect.objectContaining({
        query: expect.objectContaining({
          bool: expect.objectContaining({
            must_not: expect.arrayContaining([
              expect.objectContaining({
                bool: expect.objectContaining({
                  should: expect.arrayContaining([
                    { term: { preview: { value: true } } },
                    { term: { preview: { value: 'true' } } },
                    { prefix: { title: 'PREVIEW - ' } },
                    { prefix: { email_subject: 'PREVIEW - ' } }
                  ]),
                  minimum_should_match: 1
                })
              })
            ])
          })
        })
      }),
      mockUserContext.requestId,
      mockUserContext.userId
    )
  })
})

describe('EmailDigestController getPublicReport', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.emailDigestController

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    jest.clearAllMocks()
    testEnvironment.spies.organizationsController
      .spyFor('getOrganizationList')
      .mockResolvedValue({
        docs: [
          {
            ...createFixture(OrganizationDomain.validators.OrganizationSchema),
            id: 'org-default',
            name: 'Default Org'
          }
        ]
      })
  })

  describe('valid token: returns full report document', () => {
    it('returns full report document when token matches', async () => {
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: mockReportDoc })

      const result =
        await testEnvironment.emailDigestController.getPublicReport(
          'report-1',
          'valid-token-abc123',
          mockUserContext
        )

      expect(result).toEqual(mockReportDoc)
    })
  })

  describe('invalid token: throws ValidationError', () => {
    it('throws ValidationError when token does not match stored access_token', async () => {
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: mockReportDoc })

      await expect(
        testEnvironment.emailDigestController.getPublicReport(
          'report-1',
          'wrong-token',
          mockUserContext
        )
      ).rejects.toThrow(ValidationError)
    })
  })

  describe('report not found: throws NotFoundError', () => {
    it('throws NotFoundError when dataService throws NotFoundError', async () => {
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new NotFoundError('not found'))

      await expect(
        testEnvironment.emailDigestController.getPublicReport(
          'missing-report',
          'any-token',
          mockUserContext
        )
      ).rejects.toThrow(NotFoundError)
    })
  })
})

describe('EmailDigestController removeOrganizationFromSchedulers', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.emailDigestController

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    jest.clearAllMocks()
  })

  it('removes deleted org from scheduler organization_ids and marks empty schedulers as error', async () => {
    testEnvironment.spies.dataService
      .spyFor('updateByQueryDocuments')
      .mockResolvedValue(mockUpdateByQueryResponse)

    await controller.removeOrganizationFromSchedulers(
      'org-123',
      mockUserContext
    )

    expect(
      testEnvironment.spies.dataService.spyFor('updateByQueryDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('email_digest_schedulers'),
      expect.objectContaining({
        query: {
          term: {
            organization_ids: 'org-123'
          }
        },
        script: expect.objectContaining({
          params: {
            orgId: 'org-123',
            errorStatus: 'error',
            nextSendDateField: 'next_send_date'
          }
        })
      }),
      mockUserContext.requestId,
      mockUserContext.userId
    )
  })
})

describe('EmailDigestController createSchedulerPreview', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.emailDigestController

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    jest.clearAllMocks()
  })

  it('creates inactive preview scheduler and returns report credentials', async () => {
    const body = createFixture(
      EmailDigestDomain.validators.EmailDigestSchedulersCreateRequestSchema
    )

    testEnvironment.appConfig.apiWebappKey = 'internal-api-key'

    const createdScheduler = {
      ...createFixture(
        EmailDigestDomain.validators.EmailDigestSchedulersSchema
      ),
      id: 'preview-scheduler-1'
    }

    testEnvironment.spies.emailDigestController
      .spyFor('createScheduler')
      .mockResolvedValue(createdScheduler)

    testEnvironment.spies.fetchClient.spyFor('post').mockResolvedValue({
      data: {
        reportId: 'preview-report-1',
        accessToken: 'e0ee7605691adf7021e47e326e2a531ff16349078551570a',
        deliveryStatus: 'success',
        successfulRecipients: [],
        failedRecipients: []
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {}
    })

    const result = await controller.createSchedulerPreview(
      body,
      mockUserContext
    )

    expect(result).toEqual({
      reportId: 'preview-report-1',
      accessToken: 'e0ee7605691adf7021e47e326e2a531ff16349078551570a'
    })
    expect(
      testEnvironment.spies.emailDigestController.spyFor('createScheduler')
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        title: expect.stringContaining('PREVIEW - '),
        email_subject: expect.stringContaining('PREVIEW - '),
        status: 'inactive'
      }),
      mockUserContext,
      { preview: true }
    )
    expect(
      testEnvironment.spies.fetchClient.spyFor('post')
    ).toHaveBeenCalledWith(
      `${testEnvironment.appConfig.pdfGeneratorURL}/email-digest-reports/execute/preview-scheduler-1`,
      JSON.stringify({ previewReport: true }),
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-webapp-key': 'internal-api-key'
        }
      }
    )
  })

  it('throws when preview execution response is missing accessToken', async () => {
    const body = createFixture(
      EmailDigestDomain.validators.EmailDigestSchedulersCreateRequestSchema
    )

    testEnvironment.spies.emailDigestController
      .spyFor('createScheduler')
      .mockResolvedValue({
        ...createFixture(
          EmailDigestDomain.validators.EmailDigestSchedulersSchema
        ),
        id: 'preview-scheduler-2'
      })

    testEnvironment.spies.fetchClient.spyFor('post').mockResolvedValue({
      data: {
        reportId: 'preview-report-2',
        deliveryStatus: 'success',
        successfulRecipients: [],
        failedRecipients: []
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {}
    })

    await expect(
      controller.createSchedulerPreview(body, mockUserContext)
    ).rejects.toThrow(ValidationError)
  })
})

describe('EmailDigestController getWidgetTopNewDenialClaims', () => {
  let testEnvironment: ReturnType<typeof TestUtils.createTestEnvironment>
  let controller: ReturnType<
    typeof TestUtils.createTestEnvironment
  >['emailDigestController']

  beforeEach(() => {
    testEnvironment = TestUtils.createTestEnvironment()
    controller = testEnvironment.emailDigestController
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    jest.clearAllMocks()
    testEnvironment.spies.launchDarklyClient
      .spyFor('variation')
      .mockResolvedValue(true)
  })

  it('queries top 5 denied claims using source_modified_at full-day UTC range and maps response', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        hits: {
          total: { value: 1, relation: 'eq' },
          hits: [
            {
              _id: '12345',
              _index: 'claims',
              _score: null,
              _source: {
                id: 12345,
                claim_id: 54321,
                internal_claim_id: 98765,
                service_totals: { potential_amount: 14250 },
                services: [
                  {
                    adjustments: [
                      { carc_code: 'CO4' },
                      { rarc_code: 'N362' },
                      { carc_code: 'CO4' }
                    ]
                  }
                ]
              },
              sort: [14250, '12345']
            }
          ]
        }
      })

    const result = await controller.getWidgetTopNewDenialClaims({
      dateRange: { start: '2026-01-01', end: '2026-01-07' },
      organizationIds: ['org-1', 'org-2']
    })

    expect(result).toEqual({
      data: [
        {
          potential_revenue: 14250,
          claim_id: 54321,
          internal_claim_id: 98765,
          denial_codes: [{ code: 'CO4' }, { code: 'N362' }]
        }
      ]
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        size: 5,
        sort: [
          { 'service_totals.potential_amount': { order: 'desc' } },
          { id: { order: 'asc' } }
        ],
        query: {
          bool: {
            filter: [
              { terms: { organization_id: ['org-1', 'org-2'] } },
              {
                range: {
                  source_modified_at: {
                    gte: '2026-01-01T00:00:00Z',
                    lte: '2026-01-07T23:59:59Z'
                  }
                }
              },
              {
                nested: {
                  path: 'services',
                  query: {
                    bool: {
                      filter: [
                        {
                          range: {
                            'services.payment.denied_amount': {
                              gt: 0
                            }
                          }
                        }
                      ]
                    }
                  }
                }
              }
            ]
          }
        }
      })
    )
  })

  it('uses accessible organizations when organizationIds are omitted', async () => {
    testEnvironment.spies.organizationsController
      .spyFor('getOrganizationList')
      .mockResolvedValue({
        docs: [
          {
            ...createFixture(OrganizationDomain.validators.OrganizationSchema),
            id: 'org-a',
            name: 'Org A'
          },
          {
            ...createFixture(OrganizationDomain.validators.OrganizationSchema),
            id: 'org-b',
            name: 'Org B'
          }
        ]
      })

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        }
      })

    const result = await controller.getWidgetTopNewDenialClaims({
      dateRange: { start: '2026-01-01', end: '2026-01-07' }
    })

    expect(result).toEqual({ data: null })
    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        query: {
          bool: {
            filter: expect.arrayContaining([
              {
                terms: {
                  organization_id: ['org-a', 'org-b']
                }
              }
            ])
          }
        }
      })
    )
  })

  it('uses updated_at when feature flag is disabled', async () => {
    testEnvironment.spies.launchDarklyClient
      .spyFor('variation')
      .mockResolvedValue(false)

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        }
      })

    await controller.getWidgetTopNewDenialClaims({
      dateRange: { start: '2026-01-01', end: '2026-01-07' },
      organizationIds: ['org-1']
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        query: {
          bool: {
            filter: expect.arrayContaining([
              {
                range: {
                  updated_at: {
                    gte: '2026-01-01T00:00:00Z',
                    lte: '2026-01-07T23:59:59Z'
                  }
                }
              }
            ])
          }
        }
      })
    )
  })
})

describe('EmailDigestController getWidgetLastPeriodAtAGlance', () => {
  let testEnvironment: ReturnType<typeof TestUtils.createTestEnvironment>
  let controller: ReturnType<
    typeof TestUtils.createTestEnvironment
  >['emailDigestController']

  beforeEach(() => {
    testEnvironment = TestUtils.createTestEnvironment()
    controller = testEnvironment.emailDigestController
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    jest.clearAllMocks()
    testEnvironment.spies.launchDarklyClient
      .spyFor('variation')
      .mockResolvedValue(true)
  })

  it('returns points and trends using provided comparisonDateRange', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce({
        hits: {
          total: { value: 70, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 70 },
          denied_claims: { doc_count: 28 },
          by_day: {
            buckets: [
              {
                key_as_string: '2026-01-10T00:00:00.000Z',
                revenue_recovered: { value: 1500 }
              },
              {
                key_as_string: '2026-01-11T00:00:00.000Z',
                revenue_recovered: { value: 1800 }
              }
            ]
          }
        }
      })
      .mockResolvedValueOnce({
        hits: {
          total: { value: 3, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 56 },
          denied_claims: { doc_count: 21 }
        }
      })

    const result = await controller.getWidgetLastPeriodAtAGlance({
      dateRange: { start: '2026-01-10', end: '2026-01-16' },
      comparisonDateRange: { start: '2026-01-03', end: '2026-01-09' },
      organizationIds: ['org-1']
    })

    expect(result).toEqual({
      data: {
        points: [
          { date: '2026-01-10T00:00:00.000Z', value: 1500 },
          { date: '2026-01-11T00:00:00.000Z', value: 1800 }
        ],
        revenue_recovered: {
          value: 0,
          trend: {
            value: 0,
            percent: 0
          }
        },
        claims_resolved: {
          value: 70,
          trend: {
            value: 14,
            percent: 25
          }
        },
        average_denials_per_day: {
          value: 4,
          trend: {
            value: 1,
            percent: 33.33
          }
        }
      }
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      1,
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        query: {
          bool: {
            filter: [
              { terms: { organization_id: ['org-1'] } },
              {
                range: {
                  source_modified_at: {
                    gte: '2026-01-10T00:00:00Z',
                    lte: '2026-01-16T23:59:59Z'
                  }
                }
              }
            ]
          }
        },
        aggs: expect.objectContaining({ by_day: expect.any(Object) })
      })
    )

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      2,
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        query: {
          bool: {
            filter: [
              { terms: { organization_id: ['org-1'] } },
              {
                range: {
                  source_modified_at: {
                    gte: '2026-01-03T00:00:00Z',
                    lte: '2026-01-09T23:59:59Z'
                  }
                }
              }
            ]
          }
        }
      })
    )
  })

  it('handles zero previous period values without division errors', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce({
        hits: {
          total: { value: 3, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 3 },
          denied_claims: { doc_count: 2 },
          by_day: {
            buckets: []
          }
        }
      })
      .mockResolvedValueOnce({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 0 },
          denied_claims: { doc_count: 0 }
        }
      })

    const result = await controller.getWidgetLastPeriodAtAGlance({
      dateRange: { start: '2026-01-01', end: '2026-01-02' },
      comparisonDateRange: { start: '2025-12-30', end: '2025-12-31' },
      organizationIds: ['org-1']
    })

    if (!result.data) {
      throw new Error('Expected widget data for non-empty current period')
    }

    expect(result.data.claims_resolved.trend.percent).toBe(100)
    expect(result.data.average_denials_per_day.trend.percent).toBe(100)
  })

  it('uses provided comparisonDateRange instead of auto-computed previous period', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 40 },
          denied_claims: { doc_count: 14 },
          by_day: { buckets: [] }
        }
      })
      .mockResolvedValueOnce({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 30 },
          denied_claims: { doc_count: 10 }
        }
      })

    await controller.getWidgetLastPeriodAtAGlance({
      dateRange: { start: '2026-01-10', end: '2026-01-16' },
      comparisonDateRange: { start: '2025-12-20', end: '2025-12-26' },
      organizationIds: ['org-1']
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      2,
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        query: {
          bool: {
            filter: [
              { terms: { organization_id: ['org-1'] } },
              {
                range: {
                  source_modified_at: {
                    gte: '2025-12-20T00:00:00Z',
                    lte: '2025-12-26T23:59:59Z'
                  }
                }
              }
            ]
          }
        }
      })
    )
  })

  it('uses updated_at date field when feature flag is disabled', async () => {
    testEnvironment.spies.launchDarklyClient
      .spyFor('variation')
      .mockResolvedValue(false)

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 0 },
          denied_claims: { doc_count: 0 },
          by_day: { buckets: [] }
        }
      })
      .mockResolvedValueOnce({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 0 },
          denied_claims: { doc_count: 0 }
        }
      })

    await controller.getWidgetLastPeriodAtAGlance({
      dateRange: { start: '2026-01-10', end: '2026-01-16' },
      comparisonDateRange: { start: '2026-01-03', end: '2026-01-09' },
      organizationIds: ['org-1']
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      1,
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        query: {
          bool: {
            filter: expect.arrayContaining([
              {
                range: {
                  updated_at: {
                    gte: '2026-01-10T00:00:00Z',
                    lte: '2026-01-16T23:59:59Z'
                  }
                }
              }
            ])
          }
        },
        aggs: expect.objectContaining({
          by_day: expect.objectContaining({
            date_histogram: expect.objectContaining({ field: 'updated_at' })
          })
        })
      })
    )
  })

  it('returns null data when current period has no widget metrics', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 0 },
          denied_claims: { doc_count: 0 },
          revenue_recovered: { value: 0 },
          by_day: {
            buckets: [
              {
                key_as_string: '2026-01-10T00:00:00.000Z',
                revenue_recovered: { value: 0 }
              }
            ]
          }
        }
      })
      .mockResolvedValueOnce({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 12 },
          denied_claims: { doc_count: 4 },
          revenue_recovered: { value: 1500 }
        }
      })

    const result = await controller.getWidgetLastPeriodAtAGlance({
      dateRange: { start: '2026-01-10', end: '2026-01-16' },
      comparisonDateRange: { start: '2026-01-03', end: '2026-01-09' },
      organizationIds: ['org-1']
    })

    expect(result).toEqual({ data: null })
  })

  it('uses hourly buckets for single-day current dateRange', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce({
        hits: {
          total: { value: 4, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 4 },
          denied_claims: { doc_count: 2 },
          revenue_recovered: { value: 300 },
          by_day: {
            buckets: [
              {
                key_as_string: '2026-01-10T00:00:00.000Z',
                revenue_recovered: { value: 100 }
              },
              {
                key_as_string: '2026-01-10T01:00:00.000Z',
                revenue_recovered: { value: 200 }
              }
            ]
          }
        }
      })
      .mockResolvedValueOnce({
        hits: {
          total: { value: 2, relation: 'eq' },
          hits: []
        },
        aggregations: {
          claims_resolved: { doc_count: 2 },
          denied_claims: { doc_count: 1 },
          revenue_recovered: { value: 150 }
        }
      })

    const result = await controller.getWidgetLastPeriodAtAGlance({
      dateRange: { start: '2026-01-10', end: '2026-01-10' },
      comparisonDateRange: { start: '2026-01-03', end: '2026-01-09' },
      organizationIds: ['org-1']
    })

    expect(result).toEqual({
      data: {
        points: [
          { date: '2026-01-10T00:00:00.000Z', value: 100 },
          { date: '2026-01-10T01:00:00.000Z', value: 200 }
        ],
        revenue_recovered: {
          value: 300,
          trend: {
            value: 150,
            percent: 100
          }
        },
        claims_resolved: {
          value: 4,
          trend: {
            value: 2,
            percent: 100
          }
        },
        average_denials_per_day: {
          value: 2,
          trend: {
            value: 1.86,
            percent: 1300
          }
        }
      }
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      1,
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        aggs: expect.objectContaining({
          by_day: expect.objectContaining({
            date_histogram: expect.objectContaining({
              fixed_interval: '1h'
            })
          })
        })
      })
    )
  })
})

describe('EmailDigestController getWidgetKeyUpdatesTopClaimsResolved', () => {
  let testEnvironment: ReturnType<typeof TestUtils.createTestEnvironment>
  let controller: ReturnType<
    typeof TestUtils.createTestEnvironment
  >['emailDigestController']

  beforeEach(() => {
    testEnvironment = TestUtils.createTestEnvironment()
    controller = testEnvironment.emailDigestController
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    jest.clearAllMocks()
    testEnvironment.spies.launchDarklyClient
      .spyFor('variation')
      .mockResolvedValue(true)
  })

  it('returns top 3 recovered denial claims and total recovered amount for the requested date range', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        hits: {
          total: { value: 2, relation: 'eq' },
          hits: [
            {
              _id: 'claim-1',
              _index: 'claims',
              _score: null,
              _source: {
                id: 101,
                claim_id: 2001,
                service_totals: { paid_amount: 40000 },
                services: [
                  {
                    adjustments: [
                      { carc_code: 'CO45' },
                      { carc_code: 'CO45' },
                      { rarc_code: 'N130' }
                    ]
                  }
                ]
              },
              sort: [40000, 'claim-1']
            },
            {
              _id: 'claim-2',
              _index: 'claims',
              _score: null,
              _source: {
                id: 102,
                claim_id: 2002,
                service_totals: { paid_amount: 10000 },
                services: [
                  {
                    adjustments: [{ carc_code: 'PR204' }]
                  }
                ]
              },
              sort: [10000, 'claim-2']
            }
          ]
        },
        aggregations: {
          total_recovered_amount: { value: 50000 }
        }
      })

    const result = await controller.getWidgetKeyUpdatesTopClaimsResolved({
      dateRange: { start: '2026-01-01', end: '2026-01-07' },
      organizationIds: ['org-1']
    })

    expect(result).toEqual({
      data: {
        total_recovered_amount: 50000,
        top_claims_resolved: [
          {
            claim_id: 2001,
            denial_codes: ['CO45', 'N130'],
            revenue: 40000
          },
          {
            claim_id: 2002,
            denial_codes: ['PR204'],
            revenue: 10000
          }
        ]
      }
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        size: 3,
        sort: [
          { 'service_totals.paid_amount': { order: 'desc' } },
          { id: { order: 'asc' } }
        ],
        query: {
          bool: {
            filter: [
              { terms: { organization_id: ['org-1'] } },
              {
                range: {
                  source_modified_at: {
                    gte: '2026-01-01T00:00:00Z',
                    lte: '2026-01-07T23:59:59Z'
                  }
                }
              },
              { term: { status: 'complete' } },
              {
                range: {
                  'service_totals.denied_amount': {
                    gt: 0
                  }
                }
              },
              {
                range: {
                  'service_totals.paid_amount': {
                    gt: 0
                  }
                }
              }
            ]
          }
        },
        aggs: {
          total_recovered_amount: {
            sum: {
              field: 'service_totals.paid_amount'
            }
          }
        }
      })
    )
  })

  it('uses updated_at date field when feature flag is disabled', async () => {
    testEnvironment.spies.launchDarklyClient
      .spyFor('variation')
      .mockResolvedValue(false)

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        hits: {
          total: { value: 500, relation: 'eq' },
          hits: []
        },
        aggregations: {
          total_recovered_amount: { value: 0 }
        }
      })

    await controller.getWidgetKeyUpdatesTopClaimsResolved({
      dateRange: { start: '2026-01-01', end: '2026-01-07' },
      organizationIds: ['org-1']
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        query: {
          bool: {
            filter: expect.arrayContaining([
              {
                range: {
                  updated_at: {
                    gte: '2026-01-01T00:00:00Z',
                    lte: '2026-01-07T23:59:59Z'
                  }
                }
              }
            ])
          }
        }
      })
    )
  })
})

describe('EmailDigestController getWidgetKeyUpdatesTopDenialInsights', () => {
  let testEnvironment: ReturnType<typeof TestUtils.createTestEnvironment>
  let controller: ReturnType<
    typeof TestUtils.createTestEnvironment
  >['emailDigestController']

  beforeEach(() => {
    testEnvironment = TestUtils.createTestEnvironment()
    controller = testEnvironment.emailDigestController
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    jest.clearAllMocks()
    testEnvironment.spies.launchDarklyClient
      .spyFor('variation')
      .mockResolvedValue(true)
  })

  it('returns total denials, top payer, and most denied code for the date range', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        hits: {
          total: { value: 500, relation: 'eq' },
          hits: []
        },
        aggregations: {
          total_denials: { value: 500 },
          top_payer_valid: {
            top_payer: {
              buckets: [
                {
                  key: '3001',
                  payer_name: {
                    buckets: [{ key: 'United Healthcare' }]
                  }
                }
              ]
            }
          },
          services_nested: {
            adjustments_nested: {
              carc_codes: {
                buckets: [{ key: 'CO-16', doc_count: 42 }]
              },
              rarc_codes: {
                buckets: [{ key: 'N130', doc_count: 20 }]
              }
            }
          }
        }
      })

    const result = await controller.getWidgetKeyUpdatesTopDenialInsights({
      dateRange: { start: '2026-01-01', end: '2026-01-07' },
      organizationIds: ['org-1']
    })

    expect(result).toEqual({
      data: {
        total_denials: 500,
        payer_with_most_denied_claims: {
          payer_id: 3001,
          payer_name: 'United Healthcare',
          payer_logo: '3001'
        },
        code_with_most_denied_claims: {
          code: 'CO-16'
        }
      }
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        size: 0,
        query: {
          bool: {
            filter: [
              { terms: { organization_id: ['org-1'] } },
              {
                range: {
                  source_modified_at: {
                    gte: '2026-01-01T00:00:00Z',
                    lte: '2026-01-07T23:59:59Z'
                  }
                }
              },
              {
                range: {
                  'service_totals.denied_amount': {
                    gt: 0
                  }
                }
              }
            ]
          }
        }
      })
    )
  })

  it('uses updated_at date field when feature flag is disabled', async () => {
    testEnvironment.spies.launchDarklyClient
      .spyFor('variation')
      .mockResolvedValue(false)

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          total_denials: { value: 0 },
          top_payer_valid: { top_payer: { buckets: [] } },
          services_nested: {
            adjustments_nested: {
              carc_codes: { buckets: [] },
              rarc_codes: { buckets: [] }
            }
          }
        }
      })

    await controller.getWidgetKeyUpdatesTopDenialInsights({
      dateRange: { start: '2026-01-01', end: '2026-01-07' },
      organizationIds: ['org-1']
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        query: {
          bool: {
            filter: expect.arrayContaining([
              {
                range: {
                  updated_at: {
                    gte: '2026-01-01T00:00:00Z',
                    lte: '2026-01-07T23:59:59Z'
                  }
                }
              }
            ])
          }
        }
      })
    )
  })

  it('returns null payer when no valid payer id/name is available', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        hits: {
          total: { value: 56, relation: 'eq' },
          hits: []
        },
        aggregations: {
          total_denials: { value: 56 },
          top_payer_valid: {
            top_payer: {
              buckets: []
            }
          },
          services_nested: {
            adjustments_nested: {
              carc_codes: { buckets: [] },
              rarc_codes: { buckets: [] }
            }
          }
        }
      })

    const result = await controller.getWidgetKeyUpdatesTopDenialInsights({
      dateRange: { start: '2026-01-01', end: '2026-01-07' },
      organizationIds: ['org-1']
    })

    if (!result.data) {
      throw new Error('Expected widget data when denials exist')
    }

    expect(result.data.payer_with_most_denied_claims).toBeNull()
  })

  it('returns null data when there are no denials in the period', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          total_denials: { value: 0 },
          top_payer_valid: { top_payer: { buckets: [] } },
          services_nested: {
            adjustments_nested: {
              carc_codes: { buckets: [] },
              rarc_codes: { buckets: [] }
            }
          }
        }
      })

    const result = await controller.getWidgetKeyUpdatesTopDenialInsights({
      dateRange: { start: '2026-01-01', end: '2026-01-07' },
      organizationIds: ['org-1']
    })

    expect(result).toEqual({ data: null })
  })
})

describe('EmailDigestController - Custom Cron Schedules', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.emailDigestController

  const mockUserContext = {
    requestId: 'test-request-id',
    userId: 'test-user-id'
  } satisfies UserDomain.UserContext

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    jest.clearAllMocks()
    testEnvironment.spies.organizationsController
      .spyFor('getOrganizationList')
      .mockResolvedValue({
        docs: [
          {
            ...createFixture(OrganizationDomain.validators.OrganizationSchema),
            id: 'org-default',
            name: 'Default Org'
          }
        ]
      })
  })

  describe('organization_ids normalization', () => {
    it('hydrates accessible organizations on create when organization_ids is omitted', async () => {
      const schedulerInput = {
        title: 'Create without org ids',
        email_subject: 'Weekly Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'weekly',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result = await controller.createScheduler(
        schedulerInput,
        mockUserContext
      )

      expect(result.organization_ids).toEqual(['org-default'])
    })

    it('hydrates accessible organizations on update when organization_ids is an empty array', async () => {
      const existingScheduler = {
        id: 'existing-id',
        title: 'Existing Report',
        email_subject: 'Weekly Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'weekly',
        status: 'active',
        crontab: '0 10 * * 2',
        recipients_count: 1,
        next_send_date: '2026-02-18T10:00:00Z',
        organization_ids: ['org-legacy']
      } satisfies EmailDigestDomain.EmailDigestSchedulers

      const updateInput = {
        organization_ids: []
      } satisfies EmailDigestDomain.EmailDigestSchedulersUpdateRequest

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: existingScheduler,
          metadata: {}
        })
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result = await controller.updateScheduler(
        'existing-id',
        updateInput,
        mockUserContext
      )

      expect(result.organization_ids).toEqual(['org-default'])
    })
  })

  describe('createScheduler - Weekly Custom Frequency', () => {
    it('should create scheduler with custom_days for specific weekdays', async () => {
      const schedulerInput = {
        title: 'Weekly Custom Report',
        email_subject: 'Weekly Report - Mon, Wed, Fri',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T14:30:00Z', // Tuesday at 14:30 UTC
        frequency: 'custom',
        custom_days: [1, 3, 5], // Monday, Wednesday, Friday
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      // Mock the data service methods
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result).toBeDefined()
      expect(result.frequency).toBe('custom')
      expect(result.custom_days).toEqual([1, 3, 5])
      expect(result.crontab).toBe('30 14 * * 1,3,5') // Run at 14:30 UTC on Mon, Wed, Fri
      expect(result.next_send_date).toBeDefined()
      expect(result.report_date_params).toBeDefined()
      expect(result.report_date_params?.report_start_date).toBeDefined()
      expect(result.report_date_params?.report_start_date).toMatch(
        /T00:00:00Z$/
      )
      expect(result.report_date_params?.report_end_date).toMatch(/T23:59:59Z$/)
      const nextSendDateOnly = result.next_send_date?.slice(0, 10)
      const expectedReportEndDate = nextSendDateOnly
        ? (() => {
            const next = new Date(`${nextSendDateOnly}T00:00:00.000Z`)
            next.setUTCDate(next.getUTCDate() - 1)
            return next.toISOString().slice(0, 10)
          })()
        : undefined
      expect(result.report_date_params?.report_end_date?.slice(0, 10)).toBe(
        expectedReportEndDate
      )
      expect(result.report_date_params?.comparison_end_date).toBeDefined()
      expect(result.report_date_params?.comparison_start_date).toMatch(
        /T00:00:00Z$/
      )
      expect(result.report_date_params?.comparison_end_date).toMatch(
        /T23:59:59Z$/
      )

      const reportStartMs = Date.parse(
        result.report_date_params?.report_start_date ?? ''
      )
      const comparisonEndMs = Date.parse(
        result.report_date_params?.comparison_end_date ?? ''
      )
      expect(reportStartMs - comparisonEndMs).toBe(1000)

      const startMs = Date.parse(
        result.report_date_params?.comparison_start_date ?? ''
      )
      expect(comparisonEndMs - startMs).toBe(7 * 24 * 60 * 60 * 1000 - 1000)
    })

    it('should deduplicate and sort custom_days', async () => {
      const schedulerInput = {
        title: 'Weekly Custom Report',
        email_subject: 'Weekly Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [5, 1, 3, 1, 5], // Duplicates: should become [1, 3, 5]
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.crontab).toBe('0 10 * * 1,3,5') // Sorted and deduplicated
    })

    it('should create scheduler with single custom day (Sunday)', async () => {
      const schedulerInput = {
        title: 'Sunday Only Report',
        email_subject: 'Sunday Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-22T09:00:00Z', // Sunday at 09:00 UTC
        frequency: 'custom',
        custom_days: [0], // Sunday only
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.crontab).toBe('0 9 * * 0')
    })

    it('should create scheduler with all days of the week', async () => {
      const schedulerInput = {
        title: 'Daily via Custom',
        email_subject: 'Daily Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T12:00:00Z',
        frequency: 'custom',
        custom_days: [0, 1, 2, 3, 4, 5, 6], // All days
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.crontab).toBe('0 12 * * 0,1,2,3,4,5,6')
    })
  })

  describe('createScheduler - Monthly Custom Frequency', () => {
    it('should create scheduler with custom_monthly_pattern dayOfMonth', async () => {
      const schedulerInput = {
        title: 'Monthly Custom Report',
        email_subject: 'Monthly Report - 15th',
        recipients: ['test@example.com'],
        start_on: '2026-02-15T10:00:00Z', // 15th at 10:00 UTC
        frequency: 'custom',
        custom_monthly_pattern: 'dayOfMonth',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.frequency).toBe('custom')
      expect(result.custom_monthly_pattern).toBe('dayOfMonth')
      expect(result.crontab).toBe('0 10 15 * *') // Run on 15th of every month at 10:00 UTC
      expect(result.next_send_date).toBeDefined()
    })

    it('should handle dayOfMonth > 28 by falling back to day 1', async () => {
      const schedulerInput = {
        title: 'Monthly Custom - 31st',
        email_subject: 'Monthly Report',
        recipients: ['test@example.com'],
        start_on: '2026-01-31T10:00:00Z', // 31st (not all months have 31 days)
        frequency: 'custom',
        custom_monthly_pattern: 'dayOfMonth',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.crontab).toBe('0 10 1 * *') // Falls back to 1st of month
    })

    it('should handle dayOfMonth = 28 without fallback', async () => {
      const schedulerInput = {
        title: 'Monthly Custom - 28th',
        email_subject: 'Monthly Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-28T10:00:00Z', // 28th (safe for all months)
        frequency: 'custom',
        custom_monthly_pattern: 'dayOfMonth',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.crontab).toBe('0 10 28 * *') // No fallback needed
    })

    it('should create scheduler with custom_monthly_pattern dayOfWeek - first Wednesday', async () => {
      const schedulerInput = {
        title: 'First Wednesday Report',
        email_subject: 'Monthly Report - First Wed',
        recipients: ['test@example.com'],
        start_on: '2026-02-04T10:00:00Z', // Feb 4, 2026 is first Wednesday (day 4, week 1)
        frequency: 'custom',
        custom_monthly_pattern: 'dayOfWeek',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.frequency).toBe('custom')
      expect(result.custom_monthly_pattern).toBe('dayOfWeek')
      // Week 1 (days 1-7), Wednesday (day 3)
      expect(result.crontab).toBe('0 10 1-7 * 3')
      expect(result.next_send_date).toBeDefined()
    })

    it('should create scheduler with custom_monthly_pattern dayOfWeek - third Wednesday', async () => {
      const schedulerInput = {
        title: 'Third Wednesday Report',
        email_subject: 'Monthly Report - Third Wed',
        recipients: ['test@example.com'],
        start_on: '2026-02-18T16:30:00Z', // Feb 18, 2026 is third Wednesday (day 18, week 3)
        frequency: 'custom',
        custom_monthly_pattern: 'dayOfWeek',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.frequency).toBe('custom')
      expect(result.custom_monthly_pattern).toBe('dayOfWeek')
      // Week 3 (days 15-21), Wednesday (day 3)
      expect(result.crontab).toBe('30 16 15-21 * 3')
      expect(result.next_send_date).toBeDefined()
    })

    it('should create scheduler with custom_monthly_pattern dayOfWeek - second Monday', async () => {
      const schedulerInput = {
        title: 'Second Monday Report',
        email_subject: 'Monthly Report - Second Mon',
        recipients: ['test@example.com'],
        start_on: '2026-02-09T09:00:00Z', // Feb 9, 2026 is second Monday (day 9, week 2)
        frequency: 'custom',
        custom_monthly_pattern: 'dayOfWeek',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.frequency).toBe('custom')
      expect(result.custom_monthly_pattern).toBe('dayOfWeek')
      // Week 2 (days 8-14), Monday (day 1)
      expect(result.crontab).toBe('0 9 8-14 * 1')
      expect(result.next_send_date).toBeDefined()
    })

    it('should create scheduler with custom_monthly_pattern dayOfWeek - fourth Friday', async () => {
      const schedulerInput = {
        title: 'Fourth Friday Report',
        email_subject: 'Monthly Report - Fourth Fri',
        recipients: ['test@example.com'],
        start_on: '2026-02-27T14:00:00Z', // Feb 27, 2026 is fourth Friday (day 27, week 4)
        frequency: 'custom',
        custom_monthly_pattern: 'dayOfWeek',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.frequency).toBe('custom')
      expect(result.custom_monthly_pattern).toBe('dayOfWeek')
      // Week 4 (days 22-28), Friday (day 5)
      expect(result.crontab).toBe('0 14 22-28 * 5')
      expect(result.next_send_date).toBeDefined()
    })

    it('should create scheduler with custom_monthly_pattern dayOfWeek - last Sunday', async () => {
      const schedulerInput = {
        title: 'Last Sunday Report',
        email_subject: 'Monthly Report - Last Sun',
        recipients: ['test@example.com'],
        start_on: '2026-03-29T11:00:00Z', // March 29, 2026 is last Sunday (day 29)
        frequency: 'custom',
        custom_monthly_pattern: 'dayOfWeek',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.frequency).toBe('custom')
      expect(result.custom_monthly_pattern).toBe('dayOfWeek')
      // Last week (days 29-31), Sunday (day 0) — 29-31 avoids double-firing in long months
      expect(result.crontab).toBe('0 11 29-31 * 0')
      expect(result.next_send_date).toBeDefined()
    })
  })

  describe('createScheduler - Validation Errors', () => {
    it('should reject custom frequency with no custom fields', async () => {
      const schedulerInput = {
        title: 'Invalid Custom',
        email_subject: 'Invalid',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        // Missing both custom_days and custom_monthly_pattern
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(ValidationError)

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(
        'Custom frequency requires either custom_days or custom_monthly_pattern'
      )
    })

    it('should reject custom frequency with both custom fields', async () => {
      const schedulerInput = {
        title: 'Invalid Custom',
        email_subject: 'Invalid',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [1, 3],
        custom_monthly_pattern: 'dayOfMonth', // Both provided - mutually exclusive
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(ValidationError)

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(/mutually exclusive/)
    })

    it('should reject empty custom_days array', async () => {
      const schedulerInput = {
        title: 'Invalid Custom',
        email_subject: 'Invalid',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [], // Empty array
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(ValidationError)

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(/must contain at least one day/)
    })

    it('should reject invalid day value in custom_days', async () => {
      const schedulerInput = {
        title: 'Invalid Custom',
        email_subject: 'Invalid',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [1, 7], // 7 is invalid (valid range is 0-6)
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(ValidationError)

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(/Invalid day value/)
    })

    it('should reject negative day value in custom_days', async () => {
      const schedulerInput = {
        title: 'Invalid Custom',
        email_subject: 'Invalid',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [1, -1], // Negative value
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(ValidationError)

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(/Invalid day value/)
    })

    it('should reject invalid custom_interval (less than 1)', async () => {
      const schedulerInput = {
        title: 'Invalid Interval',
        email_subject: 'Test',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [1, 3, 5],
        custom_interval: 0, // Invalid: must be >= 1
        custom_unit: 'week',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(ValidationError)

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(/Invalid custom_interval/)
    })

    it('should reject custom_unit=week without custom_days', async () => {
      const schedulerInput = {
        title: 'Mismatched Unit',
        email_subject: 'Test',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_monthly_pattern: 'dayOfMonth', // Has month pattern
        custom_unit: 'week', // But specifies week unit
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(ValidationError)

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(/custom_unit "week" requires custom_days/)
    })

    it('should reject custom_unit=month without custom_monthly_pattern', async () => {
      const schedulerInput = {
        title: 'Mismatched Unit',
        email_subject: 'Test',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [1, 3, 5], // Has days
        custom_unit: 'month', // But specifies month unit
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(ValidationError)

      await expect(
        testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )
      ).rejects.toThrow(/custom_unit "month" requires custom_monthly_pattern/)
    })

    it('should accept custom_interval and custom_unit with valid values', async () => {
      const schedulerInput = {
        title: 'Every 8 Weeks',
        email_subject: 'Interval Test',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [1, 3, 5],
        custom_interval: 8,
        custom_unit: 'week',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.custom_interval).toBe(8)
      expect(result.custom_unit).toBe('week')
    })
  })

  describe('createScheduler / updateScheduler - inactive status next_send_date', () => {
    it('should NOT populate next_send_date when creating an inactive scheduler', async () => {
      const schedulerInput = {
        title: 'Inactive Report',
        email_subject: 'Inactive Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'daily',
        status: 'inactive'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.next_send_date).toBeUndefined()
    })

    it('should clear next_send_date when updating an active scheduler to inactive', async () => {
      const existingScheduler = {
        id: 'existing-id',
        title: 'Active Report',
        email_subject: 'Active Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'daily',
        status: 'active',
        crontab: '0 10 * * *',
        recipients_count: 1,
        next_send_date: '2026-02-18T10:00:00Z'
      } satisfies EmailDigestDomain.EmailDigestSchedulers

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: existingScheduler, metadata: {} })
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })
      const updateByQuerySpy = testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockResolvedValue(mockUpdateByQueryResponse)

      const result =
        await testEnvironment.emailDigestController.updateScheduler(
          'existing-id',
          { status: 'inactive' },
          mockUserContext
        )

      expect(result.status).toBe('inactive')
      expect(result.next_send_date).toBeUndefined()
      expect(updateByQuerySpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          query: { ids: { values: ['existing-id'] } },
          script: expect.objectContaining({
            params: { fields: ['next_send_date'] }
          })
        }),
        mockUserContext.requestId,
        mockUserContext.userId
      )
    })

    it('should compute next_send_date when activating a previously-inactive scheduler without crontab change', async () => {
      const existingScheduler = {
        id: 'existing-id',
        title: 'Inactive Report',
        email_subject: 'Inactive Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'daily',
        status: 'inactive',
        crontab: '0 10 * * *',
        recipients_count: 1
        // next_send_date intentionally absent
      } satisfies EmailDigestDomain.EmailDigestSchedulers

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: existingScheduler, metadata: {} })
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      const result =
        await testEnvironment.emailDigestController.updateScheduler(
          'existing-id',
          { status: 'active' },
          mockUserContext
        )

      expect(result.status).toBe('active')
      expect(result.next_send_date).toBeDefined()
    })

    it('should clear next_send_date when updating an active scheduler to error', async () => {
      const existingScheduler = {
        id: 'existing-id',
        title: 'Active Report',
        email_subject: 'Active Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'daily',
        status: 'active',
        crontab: '0 10 * * *',
        recipients_count: 1,
        next_send_date: '2026-02-18T10:00:00Z'
      } satisfies EmailDigestDomain.EmailDigestSchedulers

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: existingScheduler, metadata: {} })
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })
      const updateByQuerySpy = testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockResolvedValue(mockUpdateByQueryResponse)

      const result =
        await testEnvironment.emailDigestController.updateScheduler(
          'existing-id',
          { status: 'error' },
          mockUserContext
        )

      expect(result.status).toBe('error')
      expect(result.next_send_date).toBeUndefined()
      expect(updateByQuerySpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          query: { ids: { values: ['existing-id'] } },
          script: expect.objectContaining({
            params: { fields: ['next_send_date'] }
          })
        }),
        mockUserContext.requestId,
        mockUserContext.userId
      )
    })
  })

  describe('updateScheduler - Custom Frequency', () => {
    it('should update scheduler to custom frequency with custom_days', async () => {
      const existingScheduler = {
        id: 'existing-id',
        title: 'Existing Report',
        email_subject: 'Weekly Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'weekly',
        status: 'active',
        crontab: '0 10 * * 2', // Tuesday
        recipients_count: 1,
        next_send_date: '2026-02-18T10:00:00Z'
      } satisfies EmailDigestDomain.EmailDigestSchedulers

      const updateInput = {
        frequency: 'custom',
        custom_days: [1, 3, 5] // Change to Mon, Wed, Fri
      } satisfies EmailDigestDomain.EmailDigestSchedulersUpdateRequest

      // Mock getScheduler to return existing scheduler
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: existingScheduler,
          metadata: {}
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.updateScheduler(
          'existing-id',
          updateInput,
          mockUserContext
        )

      expect(result.frequency).toBe('custom')
      expect(result.custom_days).toEqual([1, 3, 5])
      expect(result.crontab).toBe('0 10 * * 1,3,5')
      expect(result.next_send_date).toBeDefined()
    })

    it('should update only custom_days without changing frequency', async () => {
      const existingScheduler = {
        id: 'existing-id',
        title: 'Custom Report',
        email_subject: 'Custom Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [1, 3], // Mon, Wed
        status: 'active',
        crontab: '0 10 * * 1,3',
        recipients_count: 1,
        next_send_date: '2026-02-18T10:00:00Z'
      } satisfies EmailDigestDomain.EmailDigestSchedulers

      const updateInput = {
        custom_days: [2, 4] // Update to Tue, Thu
      } satisfies EmailDigestDomain.EmailDigestSchedulersUpdateRequest

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: existingScheduler,
          metadata: {}
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.updateScheduler(
          'existing-id',
          updateInput,
          mockUserContext
        )

      expect(result.frequency).toBe('custom')
      expect(result.custom_days).toEqual([2, 4])
      expect(result.crontab).toBe('0 10 * * 2,4')
    })

    it('should switch custom unit from week to month', async () => {
      const existingScheduler = {
        id: 'existing-id',
        title: 'Custom Weekly Report',
        email_subject: 'Custom Weekly Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [1, 3, 5],
        custom_unit: 'week',
        status: 'active',
        crontab: '0 10 * * 1,3,5',
        recipients_count: 1,
        next_send_date: '2026-02-18T10:00:00Z'
      } satisfies EmailDigestDomain.EmailDigestSchedulers

      const updateInput = {
        custom_unit: 'month',
        custom_monthly_pattern: 'dayOfMonth'
      } satisfies EmailDigestDomain.EmailDigestSchedulersUpdateRequest

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: existingScheduler,
          metadata: {}
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })
      const updateByQuerySpy = testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockResolvedValue(mockUpdateByQueryResponse)

      const result =
        await testEnvironment.emailDigestController.updateScheduler(
          'existing-id',
          updateInput,
          mockUserContext
        )

      expect(result.frequency).toBe('custom')
      expect(result.custom_unit).toBe('month')
      expect(result.custom_monthly_pattern).toBe('dayOfMonth')
      expect(result.custom_days).toBeUndefined()
      expect(result.crontab).toBe('0 10 17 * *')
      expect(updateByQuerySpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          query: { ids: { values: ['existing-id'] } },
          script: expect.objectContaining({
            params: { fields: ['custom_days'] }
          })
        }),
        mockUserContext.requestId,
        mockUserContext.userId
      )
    })

    it('should switch custom unit from month to week', async () => {
      const existingScheduler = {
        id: 'existing-id',
        title: 'Custom Monthly Report',
        email_subject: 'Custom Monthly Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_monthly_pattern: 'dayOfMonth',
        custom_unit: 'month',
        status: 'active',
        crontab: '0 10 17 * *',
        recipients_count: 1,
        next_send_date: '2026-03-17T10:00:00Z'
      } satisfies EmailDigestDomain.EmailDigestSchedulers

      const updateInput = {
        custom_unit: 'week',
        custom_days: [2, 4]
      } satisfies EmailDigestDomain.EmailDigestSchedulersUpdateRequest

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: existingScheduler,
          metadata: {}
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })
      const updateByQuerySpy = testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockResolvedValue(mockUpdateByQueryResponse)

      const result =
        await testEnvironment.emailDigestController.updateScheduler(
          'existing-id',
          updateInput,
          mockUserContext
        )

      expect(result.frequency).toBe('custom')
      expect(result.custom_unit).toBe('week')
      expect(result.custom_days).toEqual([2, 4])
      expect(result.custom_monthly_pattern).toBeUndefined()
      expect(result.crontab).toBe('0 10 * * 2,4')
      expect(updateByQuerySpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          query: { ids: { values: ['existing-id'] } },
          script: expect.objectContaining({
            params: { fields: ['custom_monthly_pattern'] }
          })
        }),
        mockUserContext.requestId,
        mockUserContext.userId
      )
    })

    it('should update from custom to regular frequency and clear custom fields', async () => {
      const existingScheduler = {
        id: 'existing-id',
        title: 'Custom Report',
        email_subject: 'Custom Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [1, 3, 5],
        status: 'active',
        crontab: '0 10 * * 1,3,5',
        recipients_count: 1,
        next_send_date: '2026-02-18T10:00:00Z'
      } satisfies EmailDigestDomain.EmailDigestSchedulers

      const updateInput = {
        frequency: 'daily'
      } satisfies EmailDigestDomain.EmailDigestSchedulersUpdateRequest

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: existingScheduler,
          metadata: {}
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.updateScheduler(
          'existing-id',
          updateInput,
          mockUserContext
        )

      expect(result.frequency).toBe('daily')
      expect(result.crontab).toBe('0 10 * * *') // Daily crontab
    })

    it('should recompute crontab when start_on changes for custom frequency', async () => {
      const existingScheduler = {
        id: 'existing-id',
        title: 'Custom Report',
        email_subject: 'Custom Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'custom',
        custom_days: [1, 3, 5],
        status: 'active',
        crontab: '0 10 * * 1,3,5',
        recipients_count: 1,
        next_send_date: '2026-02-18T10:00:00Z'
      } satisfies EmailDigestDomain.EmailDigestSchedulers

      const updateInput = {
        start_on: '2026-02-17T14:30:00Z' // Change time to 14:30
      } satisfies EmailDigestDomain.EmailDigestSchedulersUpdateRequest

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: existingScheduler,
          metadata: {}
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.updateScheduler(
          'existing-id',
          updateInput,
          mockUserContext
        )

      expect(result.crontab).toBe('30 14 * * 1,3,5') // Updated time in crontab
      expect(result.report_date_params).toBeDefined()
      expect(result.report_date_params?.report_start_date).toBeDefined()
      expect(result.report_date_params?.report_start_date).toMatch(
        /T00:00:00Z$/
      )
      expect(result.report_date_params?.report_end_date).toMatch(/T23:59:59Z$/)
      const nextSendDateOnly = result.next_send_date?.slice(0, 10)
      const expectedReportEndDate = nextSendDateOnly
        ? (() => {
            const next = new Date(`${nextSendDateOnly}T00:00:00.000Z`)
            next.setUTCDate(next.getUTCDate() - 1)
            return next.toISOString().slice(0, 10)
          })()
        : undefined
      expect(result.report_date_params?.report_end_date?.slice(0, 10)).toBe(
        expectedReportEndDate
      )
      expect(result.report_date_params?.comparison_end_date).toBeDefined()
      expect(result.report_date_params?.comparison_start_date).toMatch(
        /T00:00:00Z$/
      )
      expect(result.report_date_params?.comparison_end_date).toMatch(
        /T23:59:59Z$/
      )

      const reportStartMs = Date.parse(
        result.report_date_params?.report_start_date ?? ''
      )
      const comparisonEndMs = Date.parse(
        result.report_date_params?.comparison_end_date ?? ''
      )
      expect(reportStartMs - comparisonEndMs).toBe(1000)

      const startMs = Date.parse(
        result.report_date_params?.comparison_start_date ?? ''
      )
      expect(comparisonEndMs - startMs).toBe(7 * 24 * 60 * 60 * 1000 - 1000)
    })
  })

  describe('Non-custom frequencies should still work', () => {
    it('should create scheduler with daily frequency', async () => {
      const schedulerInput = {
        title: 'Daily Report',
        email_subject: 'Daily Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z',
        frequency: 'daily',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.frequency).toBe('daily')
      expect(result.crontab).toBe('0 10 * * *')
    })

    it('should create scheduler with weekly frequency', async () => {
      const schedulerInput = {
        title: 'Weekly Report',
        email_subject: 'Weekly Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-17T10:00:00Z', // Tuesday
        frequency: 'weekly',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.frequency).toBe('weekly')
      expect(result.crontab).toBe('0 10 * * 2') // Tuesday
    })

    it('should create scheduler with monthly frequency', async () => {
      const schedulerInput = {
        title: 'Monthly Report',
        email_subject: 'Monthly Report',
        recipients: ['test@example.com'],
        start_on: '2026-02-15T10:00:00Z', // 15th
        frequency: 'monthly',
        status: 'active'
      } satisfies EmailDigestDomain.EmailDigestSchedulersCreateRequest

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      const result =
        await testEnvironment.emailDigestController.createScheduler(
          schedulerInput,
          mockUserContext
        )

      expect(result.frequency).toBe('monthly')
      expect(result.crontab).toBe('0 10 15 * *')
    })
  })
})

describe('EmailDigestController getWidgetUserActivity', () => {
  let testEnvironment: ReturnType<typeof TestUtils.createTestEnvironment>
  let controller: ReturnType<
    typeof TestUtils.createTestEnvironment
  >['emailDigestController']

  beforeEach(() => {
    testEnvironment = TestUtils.createTestEnvironment()
    controller = testEnvironment.emailDigestController
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    jest.clearAllMocks()
  })

  describe('success: returns widget with activity counts and trends', () => {
    it('returns user activity widget with correct trend calculations', async () => {
      const mockBody = {
        dateRange: { start: '2026-02-01', end: '2026-02-28' },
        comparisonDateRange: { start: '2026-01-01', end: '2026-01-31' },
        organizationIds: ['org-1', 'org-2']
      } satisfies EmailDigestDomain.EmailDigestWidgetUserActivityRequest

      // Mock ES responses returning aggregation counts
      // Current period: 100 logins, 250 claims viewed, 50 files downloaded
      // Previous period: 80 logins, 200 claims viewed, 40 files downloaded
      let callCount = 0
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockImplementation(async () => {
          callCount++
          if (callCount === 1) {
            // Current period aggregations
            return {
              hits: {
                total: { value: 100, relation: 'eq' },
                hits: []
              },
              aggregations: {
                user_login: {
                  doc_count: 100
                },
                claims_viewed: {
                  doc_count: 250
                },
                file_837_downloaded: {
                  doc_count: 50
                }
              }
            }
          } else {
            // Previous period aggregations
            return {
              hits: {
                total: { value: 80, relation: 'eq' },
                hits: []
              },
              aggregations: {
                user_login: {
                  doc_count: 80
                },
                claims_viewed: {
                  doc_count: 200
                },
                file_837_downloaded: {
                  doc_count: 40
                }
              }
            }
          }
        })

      const result = await controller.getWidgetUserActivity(mockBody)

      expect(result).toEqual({
        data: {
          user_login: {
            count: 100,
            trends: {
              value: 20,
              percent: 25
            }
          },
          claims_viewed: {
            count: 250,
            trends: {
              value: 50,
              percent: 25
            }
          },
          file_837_downloaded: {
            count: 50,
            trends: {
              value: 10,
              percent: 25
            }
          }
        }
      })

      // Verify dataService was called twice (once for current, once for previous period)
      expect(
        testEnvironment.spies.dataService.spyFor('searchRawDocuments')
      ).toHaveBeenCalledTimes(2)
    })
  })

  describe('edge case: previous period count is 0 (avoid division by zero)', () => {
    it('handles previous period count of 0 correctly for trend calculation', async () => {
      const mockBody = {
        dateRange: { start: '2026-02-01', end: '2026-02-28' },
        comparisonDateRange: { start: '2026-01-01', end: '2026-01-31' },
        organizationIds: ['org-1']
      } satisfies EmailDigestDomain.EmailDigestWidgetUserActivityRequest

      // Previous period has no activity
      let callCount = 0
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockImplementation(async () => {
          callCount++
          if (callCount === 1) {
            // Current period - some activity
            return {
              hits: {
                total: { value: 50, relation: 'eq' },
                hits: []
              },
              aggregations: {
                user_login: {
                  doc_count: 50
                },
                claims_viewed: {
                  doc_count: 100
                },
                file_837_downloaded: {
                  doc_count: 25
                }
              }
            }
          } else {
            // Previous period - all zeros
            return {
              hits: {
                total: { value: 0, relation: 'eq' },
                hits: []
              },
              aggregations: {
                user_login: {
                  doc_count: 0
                },
                claims_viewed: {
                  doc_count: 0
                },
                file_837_downloaded: {
                  doc_count: 0
                }
              }
            }
          }
        })

      const result = await controller.getWidgetUserActivity(mockBody)

      if (!result.data) {
        throw new Error('Expected widget data when current period has activity')
      }

      // When previous is 0 and current is positive, percentage is 100 (growth from nothing)
      expect(result.data.user_login).toEqual({
        count: 50,
        trends: {
          value: 50,
          percent: 100
        }
      })

      expect(result.data.claims_viewed).toEqual({
        count: 100,
        trends: {
          value: 100,
          percent: 100
        }
      })

      expect(result.data.file_837_downloaded).toEqual({
        count: 25,
        trends: {
          value: 25,
          percent: 100
        }
      })
    })
  })

  describe('edge case: negative deltas (activity declined)', () => {
    it('returns negative trend when activity decreased from previous period', async () => {
      const mockBody = {
        dateRange: { start: '2026-02-01', end: '2026-02-28' },
        comparisonDateRange: { start: '2026-01-01', end: '2026-01-31' },
        organizationIds: ['org-1', 'org-2', 'org-3']
      } satisfies EmailDigestDomain.EmailDigestWidgetUserActivityRequest

      // Current period lower than previous  (decline scenario)
      let callCount = 0
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockImplementation(async () => {
          callCount++
          if (callCount === 1) {
            // Current period - lower counts
            return {
              hits: {
                total: { value: 60, relation: 'eq' },
                hits: []
              },
              aggregations: {
                user_login: {
                  doc_count: 60
                },
                claims_viewed: {
                  doc_count: 150
                },
                file_837_downloaded: {
                  doc_count: 25
                }
              }
            }
          } else {
            // Previous period - higher counts
            return {
              hits: {
                total: { value: 0, relation: 'eq' },
                hits: []
              },
              aggregations: {
                user_login: {
                  doc_count: 100
                },
                claims_viewed: {
                  doc_count: 200
                },
                file_837_downloaded: {
                  doc_count: 40
                }
              }
            }
          }
        })

      const result = await controller.getWidgetUserActivity(mockBody)

      if (!result.data) {
        throw new Error('Expected widget data when current period has activity')
      }

      // Negative changes should be reflected
      expect(result.data.user_login.trends).toEqual({
        value: -40,
        percent: -40
      })

      expect(result.data.claims_viewed.trends).toEqual({
        value: -50,
        percent: -25
      })

      expect(result.data.file_837_downloaded.trends).toEqual({
        value: -15,
        percent: -37.5
      })
    })
  })

  describe('organization ID handling', () => {
    it('does not include organization IDs in ES query filters when specified', async () => {
      const mockBody = {
        dateRange: { start: '2026-02-01', end: '2026-02-28' },
        comparisonDateRange: { start: '2026-01-01', end: '2026-01-31' },
        organizationIds: ['org-specific-1', 'org-specific-2']
      } satisfies EmailDigestDomain.EmailDigestWidgetUserActivityRequest

      const mockUserActivitySearchResponse = {
        hits: {
          total: { value: 10, relation: 'eq' },
          hits: []
        },
        aggregations: {
          user_login: { doc_count: 10 },
          claims_viewed: { doc_count: 20 },
          file_837_downloaded: { doc_count: 5 }
        }
      }

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(mockUserActivitySearchResponse)

      await controller.getWidgetUserActivity(mockBody)

      // Verify ES query does not include org-specific terms filters (temporary behavior).
      const callArgs = (
        testEnvironment.spies.dataService.spyFor('searchRawDocuments').mock
          .calls as unknown[][]
      )[0]

      const queryObj = callArgs[1] as Record<string, unknown>
      expect(queryObj).toMatchObject({
        aggs: {
          claims_viewed: {
            filter: {
              term: {
                event_type: 'claims_viewed'
              }
            }
          },
          file_837_downloaded: {
            filter: {
              term: {
                event_type: 'file_837_downloaded'
              }
            }
          }
        }
      })

      expect(JSON.stringify(queryObj)).not.toContain('organization_ids')
    })

    it('hydrates organization IDs when not provided', async () => {
      const mockBody = {
        dateRange: { start: '2026-02-01', end: '2026-02-28' },
        comparisonDateRange: { start: '2026-01-01', end: '2026-01-31' }
      } satisfies Omit<
        EmailDigestDomain.EmailDigestWidgetUserActivityRequest,
        'organizationIds'
      >

      // Mock organizations controller to return accessible orgs
      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationList')
        .mockResolvedValue({
          docs: [
            {
              ...createFixture(
                OrganizationDomain.validators.OrganizationSchema
              ),
              id: 'org-accessible-1',
              name: 'Accessible Org 1'
            },
            {
              ...createFixture(
                OrganizationDomain.validators.OrganizationSchema
              ),
              id: 'org-accessible-2',
              name: 'Accessible Org 2'
            }
          ]
        })

      const mockUserActivitySearchResponse = {
        hits: {
          total: { value: 15, relation: 'eq' },
          hits: []
        },
        aggregations: {
          user_login: { doc_count: 15 },
          claims_viewed: { doc_count: 30 },
          file_837_downloaded: { doc_count: 8 }
        }
      }

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(mockUserActivitySearchResponse)

      await controller.getWidgetUserActivity(
        mockBody as EmailDigestDomain.EmailDigestWidgetUserActivityRequest
      )

      // Verify ES query still excludes org-specific terms filters.
      const callArgs = (
        testEnvironment.spies.dataService.spyFor('searchRawDocuments').mock
          .calls as unknown[][]
      )[0]

      const queryObj = callArgs[1] as Record<string, unknown>
      expect(queryObj).toMatchObject({
        aggs: {
          claims_viewed: {
            filter: {
              term: {
                event_type: 'claims_viewed'
              }
            }
          },
          file_837_downloaded: {
            filter: {
              term: {
                event_type: 'file_837_downloaded'
              }
            }
          }
        }
      })

      expect(JSON.stringify(queryObj)).not.toContain('organization_ids')
    })
  })

  describe('date range parsing', () => {
    it('constructs ES queries with correct occurred_at date ranges', async () => {
      const mockBody = {
        dateRange: { start: '2026-02-15', end: '2026-02-28' },
        comparisonDateRange: { start: '2026-01-15', end: '2026-01-31' },
        organizationIds: ['org-1']
      } satisfies EmailDigestDomain.EmailDigestWidgetUserActivityRequest

      const mockUserActivitySearchResponse = {
        hits: {
          total: { value: 5, relation: 'eq' },
          hits: []
        },
        aggregations: {
          user_login: { doc_count: 5 },
          claims_viewed: { doc_count: 10 },
          file_837_downloaded: { doc_count: 2 }
        }
      }

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(mockUserActivitySearchResponse)

      const result = await controller.getWidgetUserActivity(mockBody)

      if (!result.data) {
        throw new Error('Expected widget data when current period has activity')
      }

      expect(result.data.user_login.count).toBe(5)

      // Verify current period range was used in first call
      const firstCall = (
        testEnvironment.spies.dataService.spyFor('searchRawDocuments').mock
          .calls[0] as unknown[]
      )[1] as Record<string, unknown>

      expect(firstCall).toMatchObject({
        query: {
          bool: {
            filter: [
              {
                range: {
                  occurred_at: {
                    gte: '2026-02-15T00:00:00Z',
                    lte: '2026-02-28T23:59:59Z'
                  }
                }
              }
            ]
          }
        }
      })

      // Verify comparison period range was used in second call
      const secondCall = (
        testEnvironment.spies.dataService.spyFor('searchRawDocuments').mock
          .calls[1] as unknown[]
      )[1] as Record<string, unknown>

      expect(secondCall).toMatchObject({
        query: {
          bool: {
            filter: [
              {
                range: {
                  occurred_at: {
                    gte: '2026-01-15T00:00:00Z',
                    lte: '2026-01-31T23:59:59Z'
                  }
                }
              }
            ]
          }
        }
      })
    })

    it('throws error when date range parsing fails', async () => {
      const invalidBody = {
        dateRange: { start: 'invalid-date', end: '2026-02-28' },
        comparisonDateRange: { start: '2026-01-15', end: '2026-01-31' },
        organizationIds: ['org-1']
      } as unknown as EmailDigestDomain.EmailDigestWidgetUserActivityRequest

      await expect(
        controller.getWidgetUserActivity(invalidBody)
      ).rejects.toThrow(z.ZodError)
    })
  })

  describe('zero counts edge case', () => {
    it('returns null data when current period has no activity', async () => {
      const mockBody = {
        dateRange: { start: '2026-02-01', end: '2026-02-28' },
        comparisonDateRange: { start: '2026-01-01', end: '2026-01-31' },
        organizationIds: ['org-1']
      } satisfies EmailDigestDomain.EmailDigestWidgetUserActivityRequest

      const zeroCounts = {
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          user_login: { doc_count: 0 },
          claims_viewed: { doc_count: 0 },
          file_837_downloaded: { doc_count: 0 }
        }
      }

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(zeroCounts)

      const result = await controller.getWidgetUserActivity(mockBody)

      expect(result).toEqual({ data: null })
    })
  })

  describe('ES query construction verification', () => {
    it('uses event_type filters in aggregations for each activity metric', async () => {
      const mockBody = {
        dateRange: { start: '2026-02-01', end: '2026-02-28' },
        comparisonDateRange: { start: '2026-01-01', end: '2026-01-31' },
        organizationIds: ['org-1']
      } satisfies EmailDigestDomain.EmailDigestWidgetUserActivityRequest

      const mockUserActivitySearchResponse = {
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          user_login: { doc_count: 10 },
          claims_viewed: { doc_count: 20 },
          file_837_downloaded: { doc_count: 5 }
        }
      }

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(mockUserActivitySearchResponse)

      await controller.getWidgetUserActivity(mockBody)

      // Verify event_type filters are present in aggregations
      const firstCall = (
        testEnvironment.spies.dataService.spyFor('searchRawDocuments').mock
          .calls[0] as unknown[]
      )[1] as Record<string, unknown>

      expect(firstCall).toMatchObject({
        aggs: {
          user_login: {
            filter: {
              term: {
                event_type: 'user_login'
              }
            }
          },
          claims_viewed: {
            filter: {
              term: {
                event_type: 'claims_viewed'
              }
            }
          },
          file_837_downloaded: {
            filter: {
              term: {
                event_type: 'file_837_downloaded'
              }
            }
          }
        }
      })
    })
  })
})
