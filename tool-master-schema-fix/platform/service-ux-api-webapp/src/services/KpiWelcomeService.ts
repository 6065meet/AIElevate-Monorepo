import z from 'zod'
import { dateUtils } from '@/library-common-resources/utils/dates'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import type { DateRange } from '@/library-common-resources/validators/utils/dates'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { isDefined, isNotEmptyString } from '../lib/isDefined'
import { HIGH_CONFIDENCE_SCORE_THRESHOLD } from './ClaimsV2Service'

// Limit the number of claims to fetch to avoid performance issues.
const NUMBER_OF_CLAIMS_LIMIT = 5000

// Minimum denied amount for a claim to be considered for the "highest claim" calculation.
const CLAIM_MINIMAL_AMOUNT_FOR_RECOVERY = 100

// Denial codes of interest for the "services denial" message type.
const DENIAL_CODES_OF_INTEREST: string[] = [
  /* CO234, CO45, CO97... */
]

// Minimum potential amount for a service to be considered for the "highest service" calculation.
const SERVICE_MINIMAL_POTENTIAL_AMOUNT = 200

/**
 * Service to retrieve KPI data for the welcome message.
 */
export class KpiWelcomeService extends BaseEnvironment {
  /**
   * Retrieve KPI data for the welcome message.
   */
  async getWelcomeKPI(
    organizationIds: string[],
    dateRange: DateRange,
    options?: {
      messageType?: DashboardDomain.DashboardWelcomeKPIMessageType
    }
  ): Promise<DashboardDomain.DashboardWelcomeKpiGetResponse> {
    const welcomeKpiMessageBody = await this.getWelcomeKpiMessageBody(
      organizationIds,
      dateRange,
      options
    )

    return welcomeKpiMessageBody
  }

  /**
   * PRIVATE
   */

  /**
   * Get the message body based on the message type.
   */
  private async getWelcomeKpiMessageBody(
    /** If defined, use those - Otherwise, it'll fetch all */
    organizationIds_: string[],
    dateRange: DateRange,
    options?: {
      /** If defined, force this message response */
      messageType?: DashboardDomain.DashboardWelcomeKPIMessageType
    }
  ): Promise<DashboardDomain.DashboardWelcomeKpiGetResponse> {
    /** Retrieve passed or all organizations ids */
    const getOrganizationsIds = async (): Promise<string[]> => {
      if (organizationIds_.length) {
        return organizationIds_
      }

      const organizationList =
        await this.environment.organizationsController.getOrganizationList()

      return organizationList.docs.map(org => org.id).filter(isDefined)
    }

    // Helper to check if we should return a specific message type
    const ifConditionOtherwiseForcedMessageType = (
      condition: () => boolean,
      messageType: DashboardDomain.DashboardWelcomeKPIMessageType
    ): boolean => {
      if (!options?.messageType) {
        return condition()
      }
      return options?.messageType === messageType
    }

    // if no organization ids passed, get them all
    const organizationIds = await getOrganizationsIds()

    // When no EHR connection configured yet
    if (
      ifConditionOtherwiseForcedMessageType(
        () => !organizationIds.length,
        'no_ehr_connection'
      )
    ) {
      return {
        messageType: 'no_ehr_connection',
        data: {}
      }
    }

    // do queries
    const {
      selectedDateRangeAmount,
      lastYearAmount,
      highestClaim,
      mostDeniedService,
      highestService,
      highConfidenceClaims
    } = await (async () => {
      return {
        selectedDateRangeAmount: await this.handleTotalRevenueSelectedDateRange(
          organizationIds,
          dateRange
        ),
        lastYearAmount: await this.handleTotalRevenueLastYear(organizationIds),
        highestClaim: await this.handleHighestClaim(organizationIds),
        mostDeniedService: await this.handleServicesDenied(organizationIds),
        highestService: await this.handleHighestService(organizationIds),
        highConfidenceClaims:
          await this.handleHighConfidenceClaims(organizationIds)
      }
    })()

    const potentialRevenue = {
      selectedDateRangeAmount,
      lastYearAmount
    }

    // If highest claim > $X
    if (
      ifConditionOtherwiseForcedMessageType(
        () => (highestClaim && highestClaim?.claimAmount > 100) === true,
        'highest_claim'
      )
    ) {
      return {
        messageType: 'highest_claim',
        data: {
          highestClaim,
          potentialRevenue
        }
      }
    }

    // If > 5 services with denial codes X/Y/Z
    if (
      ifConditionOtherwiseForcedMessageType(
        () => (mostDeniedService && mostDeniedService.count > 5) === true,
        'services_denial'
      )
    ) {
      return {
        messageType: 'services_denial',
        data: {
          mostDeniedService,
          potentialRevenue
        }
      }
    }

    // If one service with potential > $200
    if (
      ifConditionOtherwiseForcedMessageType(
        () => (highestService && highestService.potentialAmount > 200) === true,
        'highest_service'
      )
    ) {
      return {
        messageType: 'highest_service',
        data: {
          highestService,
          potentialRevenue
        }
      }
    }

    // Claims having services with confidence score > 80
    if (
      ifConditionOtherwiseForcedMessageType(
        () =>
          isDefined(highConfidenceClaims?.count) &&
          highConfidenceClaims.count > 0,
        'high_confidence_claims'
      )
    ) {
      return {
        messageType: 'high_confidence_claims',
        data: {
          highConfidenceClaims,
          potentialRevenue
        }
      }
    }

    // Fallback on HIGHEST_CLAIM for now
    return {
      messageType: 'highest_claim',
      data: {
        highestClaim,
        potentialRevenue
      }
    }
  }

  /**
   * Total revenue for the selected date range.
   */
  private async handleTotalRevenueSelectedDateRange(
    organizationIds: string[],
    dateRange: DateRange
  ): Promise<
    DashboardDomain.DashboardWelcomeKpiGetPotentialRevenue['selectedDateRangeAmount']
  > {
    const results = await this.environment.kpiService.getResults(
      'potential_revenue',
      {
        organizationIds,
        dateRange,
        operation: 'sum'
      }
    )

    return {
      dateRange,
      amount: results.currentValue?.value
    }
  }

  /**
   * Total revenue for the last year.
   */
  private async handleTotalRevenueLastYear(
    organizationIds: string[]
  ): Promise<
    DashboardDomain.DashboardWelcomeKpiGetPotentialRevenue['selectedDateRangeAmount']
  > {
    const now = new Date()
    const dateRange: DateRange = {
      start: dateUtils.toYYYYMMDD(new Date(now.getFullYear() - 1, 0, 1)),
      end: dateUtils.toYYYYMMDD(new Date(now.getFullYear(), 0, 1))
    }

    const results = await this.environment.kpiService.getResults(
      'potential_revenue',
      {
        organizationIds,
        dateRange,
        operation: 'sum'
      }
    )

    return {
      dateRange,
      amount: results.currentValue?.value
    }
  }

  /**
   * Retrieves the "highest claim", which is the claim with the highest summarized denied amount
   * for services having a confidence score greater than 0.8.
   *
   * We use a hybrid approach between Elasticsearch and TypeScript logic:
   * - Elasticsearch efficiently filters and returns only the relevant claims and services
   *   (services with denied_amount > 0 and confidence_score > 0.8), reducing data transfer.
   * - However, Elasticsearch can't natively compute a grouped sum of nested field values
   *   (denied_amount per claim) and sort by that computed sum across documents.
   * - Therefore, the aggregation and sorting logic is done in TypeScript after retrieving
   *   the filtered results from Elasticsearch.
   *
   * This avoids loading all claims and services from the backend while still providing accurate results.
   */
  private async handleHighestClaim(organizationIds: string[]): Promise<{
    claimId: string
    claimEsId: string
    claimAmount: number
  } | null> {
    const OutputEsResponseSchema = z.object({
      hits: z.object({
        hits: z.array(
          z.object({
            // Elasticsearch document id (the value claim-detail lookups use),
            // distinct from the business `_source.id` shown to users.
            _id: z.string(),
            _source: z.object({
              id: z.string()
            }),
            _inner_hits: z.object({
              eligible_services: z.object({
                hits: z.object({
                  hits: z.array(
                    z.object({
                      _source: z.object({
                        payment: z.object({
                          denied_amount: z.number()
                        })
                      })
                    })
                  )
                })
              })
            })
          })
        )
      })
    })

    const eligibleClaimsWithDeniedAmountsQuery = {
      size: NUMBER_OF_CLAIMS_LIMIT,
      _source: ['id'],
      query: {
        bool: {
          filter: [
            { terms: { organization_id: organizationIds } },
            {
              nested: {
                path: 'services',
                query: {
                  bool: {
                    must: [
                      {
                        range: {
                          'services.recommendation.confidence_score': {
                            gte: HIGH_CONFIDENCE_SCORE_THRESHOLD,
                            lte: 1
                          }
                        }
                      },
                      {
                        range: { 'services.payment.denied_amount': { gt: 0 } }
                      }
                    ]
                  }
                },
                inner_hits: {
                  name: 'eligible_services',
                  // /!\ Warning - Don't put more than 100 here because of ES kinds of limits
                  // https://ailevate.slack.com/archives/C093792QB3K/p1766155307514149?thread_ts=1766155038.629559&cid=C093792QB3K
                  size: 100,
                  _source: [
                    'services.payment.denied_amount',
                    'services.recommendation.confidence_score'
                  ]
                }
              }
            }
          ]
        }
      }
    }

    const docs = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      eligibleClaimsWithDeniedAmountsQuery
    )

    // validate output
    const results = OutputEsResponseSchema.safeParse(docs)

    if (!results.success) {
      return null
    }

    // compute the total denied amount per claim, sort and get first
    const claimsWithAmount = results.data.hits.hits
      .map(hit => {
        const services = hit._inner_hits.eligible_services.hits.hits

        const total = services.reduce((sum, s) => {
          const denied = s._source.payment?.denied_amount ?? 0
          return sum + denied
        }, 0)

        if (total < CLAIM_MINIMAL_AMOUNT_FOR_RECOVERY) {
          return null
        }

        return {
          claimId: hit._source.id,
          claimEsId: hit._id,
          claimAmount: total
        }
      })
      .filter(isDefined)

    const topClaim = claimsWithAmount.sort(
      (a, b) => b.claimAmount - a.claimAmount
    )[0]

    return topClaim ?? null
  }

  /**
   * Retrieves data for the "services denial" message type.
   */
  private async handleServicesDenied(organizationIds: string[]): Promise<{
    serviceCode: string
    count: number
  } | null> {
    type Bucket = z.infer<typeof BucketSchema>

    const BucketSchema = z.object({ key: z.string(), doc_count: z.number() })

    const OutputEsResponseSchema = z.object({
      aggregations: z.object({
        adjustments: z.object({
          by_carc: z.object({
            buckets: BucketSchema.array()
          })
        })
      })
    })

    const countServicesByDenialCodeQuery = {
      size: 0,
      query: {
        bool: {
          filter: [{ terms: { organization_id: organizationIds } }]
        }
      },
      aggs: {
        adjustments: {
          nested: {
            path: 'services.adjustments'
          },
          aggs: {
            by_carc: {
              terms: {
                field: 'services.adjustments.carc_code',
                size: 10
              }
            }
          }
        }
      }
    }

    const docs = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      countServicesByDenialCodeQuery
    )

    // validate output
    const results = OutputEsResponseSchema.safeParse(docs)

    if (!results.success) {
      return null
    }

    /**
     * Return the bucket with the highest doc_count among the specified denial codes.
     */
    function getMostImpactedService(
      buckets: Bucket[],
      // if empty, consider all buckets
      denialCodes: string[]
    ): Bucket | null {
      const denialCodesSet = new Set(denialCodes)
      const filtered = denialCodesSet.size
        ? buckets.filter(b => denialCodesSet.has(b.key))
        : buckets.filter(({ key }) => isNotEmptyString(key))

      if (filtered.length === 0) return null

      filtered.sort((a, b) => b.doc_count - a.doc_count)

      return filtered[0]
    }

    const topDenialServices = getMostImpactedService(
      results.data.aggregations.adjustments.by_carc.buckets,
      DENIAL_CODES_OF_INTEREST
    )

    if (!topDenialServices) {
      return null
    }

    return {
      serviceCode: topDenialServices.key,
      count: topDenialServices?.doc_count
    }
  }

  /**
   * Retrieves the "highest service", which is the first service that holds a potential
   * revenue recovery > X.
   */
  private async handleHighestService(organizationIds: string[]): Promise<{
    claimId: string
    claimEsId: string
    procedureCode: string
    potentialAmount: number
  } | null> {
    const OutputEsResponseSchema = z.object({
      hits: z.object({
        hits: z.array(
          z.object({
            // Elasticsearch document id (the value claim-detail lookups use),
            // distinct from the business `_source.id` shown to users.
            _id: z.string(),
            _source: z.object({
              id: z.string()
            }),
            _inner_hits: z.object({
              top_service_over_200: z.object({
                hits: z.object({
                  hits: z
                    .array(
                      z.object({
                        _source: z.object({
                          payment: z.object({
                            potential_amount: z.number()
                          }),
                          procedure: z.object({
                            type: z.string(),
                            value: z.string()
                          })
                        }),
                        sort: z
                          .array(z.union([z.number(), z.string()]))
                          .optional()
                      })
                    )
                    .min(1)
                })
              })
            })
          })
        )
      })
    })

    const getHighestServiceQuery = {
      size: 1,
      _source: ['id'],
      sort: [
        {
          'services.payment.potential_amount': {
            order: 'desc',
            mode: 'max',
            nested: {
              path: 'services',
              filter: {
                range: {
                  'services.payment.potential_amount': {
                    gte: SERVICE_MINIMAL_POTENTIAL_AMOUNT
                  }
                }
              }
            }
          }
        }
      ],
      query: {
        bool: {
          filter: [
            {
              terms: {
                organization_id: organizationIds
              }
            },
            {
              nested: {
                path: 'services',
                query: {
                  range: {
                    'services.payment.potential_amount': {
                      gte: SERVICE_MINIMAL_POTENTIAL_AMOUNT
                    }
                  }
                },
                inner_hits: {
                  name: 'top_service_over_200',
                  size: 1,
                  sort: [{ 'services.payment.potential_amount': 'desc' }],
                  _source: [
                    'services.id',
                    'services.procedure.type',
                    'services.procedure.value',
                    'services.payment.potential_amount'
                  ]
                }
              }
            }
          ]
        }
      }
    }

    const docs = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      getHighestServiceQuery
    )

    // validate output
    const results = OutputEsResponseSchema.safeParse(docs)

    if (!results.success) {
      return null
    }

    const claim = results.data.hits.hits[0]
    const hit = claim?._inner_hits.top_service_over_200.hits.hits[0]

    if (!claim || !hit) {
      return null
    }

    const data = {
      claimId: claim._source.id,
      claimEsId: claim._id,
      procedureCode: `${hit._source.procedure.type}: ${hit._source.procedure.value}`,
      potentialAmount: hit._source.payment.potential_amount
    }

    return data
  }

  /**
   * Retrieve claims with services having a confidence score > 80.
   */
  private async handleHighConfidenceClaims(organizationIds: string[]): Promise<{
    count: number
  } | null> {
    const OutputEsResponseSchema = z.object({
      hits: z.object({
        total: z.object({
          value: z.number()
        })
      })
    })

    const getHighConfidenceClaims = {
      query: {
        bool: {
          filter: [
            { terms: { organization_id: organizationIds } },
            {
              nested: {
                path: 'services',
                query: {
                  range: {
                    'services.recommendation.confidence_score': {
                      gte: HIGH_CONFIDENCE_SCORE_THRESHOLD,
                      lte: 1
                    }
                  }
                }
              }
            }
          ]
        }
      }
    }

    const docs = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      getHighConfidenceClaims
    )

    // validate output
    const results = OutputEsResponseSchema.safeParse(docs)

    if (!results.success) {
      return null
    }

    return {
      count: results.data.hits.total.value
    }
  }
}
