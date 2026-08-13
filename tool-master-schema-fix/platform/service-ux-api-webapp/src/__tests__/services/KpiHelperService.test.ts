import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('KpiHelperService', () => {
  let testEnvironment: ReturnType<typeof TestUtils.createTestEnvironment>

  beforeEach(() => {
    testEnvironment = TestUtils.createTestEnvironment()
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  it('ranks denial-code amounts from non-paid services and counts canonical claim matches', async () => {
    const searchSpy = testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        aggregations: {
          by_carc: {
            doc_count: 2,
            actionable_services: {
              doc_count: 1,
              adjustments: {
                doc_count: 1,
                carc: {
                  buckets: [
                    {
                      key: 'CO45',
                      total_amount: { value: 1417.18 }
                    }
                  ]
                },
                payer_adj_total: { value: 1417.18 }
              }
            }
          },
          canonical_code_counts: {
            buckets: [{ key: 'CO45', doc_count: 3 }]
          }
        }
      } as never)

    const request: DashboardDomain.DenialCodeRequest = {
      dateRange: {
        start: '2025-01-01T00:00:00Z',
        end: '2025-03-01T23:59:59Z'
      },
      organizationIds: ['org-1'],
      series: {},
      topN: 5
    }

    const result = await testEnvironment.kpiHelperService.denialCodes(request)

    expect(result).toEqual({
      chartData: {
        data: [{ key: 'CO45', value: 1417.18, count: 3 }]
      }
    })

    expect(searchSpy).toHaveBeenCalledOnce()
    const query = searchSpy.mock.calls[0]?.[1]

    expect(query).toMatchObject({
      size: 0,
      query: {
        bool: {
          filter: [
            { terms: { organization_id: ['org-1'] } },
            {
              range: {
                source_modified_at: {
                  gte: '2025-01-01T00:00:00Z',
                  lte: '2025-03-01T23:59:59Z'
                }
              }
            }
          ]
        }
      },
      aggs: {
        by_carc: {
          nested: { path: 'services' },
          aggs: {
            actionable_services: {
              filter: {
                bool: {
                  should: [
                    {
                      range: {
                        'services.payment.denied_amount': { gt: 0 }
                      }
                    },
                    {
                      bool: {
                        must_not: [
                          {
                            range: {
                              'services.payment.paid_amount': { gt: 0 }
                            }
                          }
                        ]
                      }
                    }
                  ],
                  minimum_should_match: 1
                }
              },
              aggs: {
                adjustments: {
                  nested: { path: 'services.adjustments' },
                  aggs: {
                    carc: {
                      terms: {
                        size: 5,
                        shard_size: 50,
                        order: { total_amount: 'desc' },
                        script: {
                          lang: 'painless'
                        }
                      },
                      aggs: {
                        total_amount: {
                          sum: { field: 'services.adjustments.amount' }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        },
        canonical_code_counts: {
          terms: {
            field: 'denial_code_items.code',
            size: 10_000,
            shard_size: 10_000
          }
        }
      }
    })

    const denialCodeScript = (
      query as {
        aggs: {
          by_carc: {
            aggs: {
              actionable_services: {
                aggs: {
                  adjustments: {
                    aggs: { carc: { terms: { script: { source: string } } } }
                  }
                }
              }
            }
          }
        }
      }
    ).aggs.by_carc.aggs.actionable_services.aggs.adjustments.aggs.carc.terms
      .script.source

    expect(denialCodeScript).toContain("doc['services.adjustments.carc_code']")
    expect(denialCodeScript).toContain("doc['services.adjustments.rarc_code']")
    expect(denialCodeScript).toContain("codes.add('(unknown)')")
  })

  it('orders payer buckets by actionable adjustment amount', async () => {
    const searchSpy = testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue({
        aggregations: {
          by_payer: {
            buckets: [
              {
                key: 'Payer A',
                doc_count: 1,
                by_carc: {
                  actionable_services: {
                    adjustments: {
                      carc: {
                        buckets: [
                          {
                            key: 'CO45',
                            total_amount: { value: 100 }
                          }
                        ]
                      }
                    }
                  }
                },
                canonical_code_counts: {
                  buckets: [{ key: 'CO45', doc_count: 2 }]
                }
              }
            ]
          }
        }
      } as never)

    const result = await testEnvironment.kpiHelperService.denialCodes({
      dateRange: {
        start: '2025-01-01T00:00:00Z',
        end: '2025-03-01T23:59:59Z'
      },
      organizationIds: ['org-1'],
      series: { groupBy: 'payer' },
      topN: 5
    })

    expect(result).toEqual({
      chartData: {
        data: [
          {
            label: 'Payer A',
            currentValue: { unit: 'count', value: 1 },
            data: [{ key: 'CO45', value: 100, count: 2 }]
          }
        ]
      }
    })

    expect(searchSpy.mock.calls[0]?.[1]).toMatchObject({
      aggs: {
        by_payer: {
          terms: {
            order: {
              'by_carc>actionable_services>adjustments>payer_adj_total': 'desc'
            }
          },
          aggs: {
            canonical_code_counts: {
              terms: { field: 'denial_code_items.code' }
            }
          }
        }
      }
    })
  })
})
