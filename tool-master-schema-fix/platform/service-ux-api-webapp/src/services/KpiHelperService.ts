import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { DeniedClaimsExpandedResponseSchema } from '@/library-common-resources/validators/domains/Dashboard/DashboardKpiGet'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { buildDateRangeBuckets } from '@/src/lib/elasticSearchDateBuckets'
import { breakdownAggs } from '../constants/kpiContants'
import {
  EsAccountsReceivableBreakdownSchema,
  EsDeniedClaimsByBucketsSchema,
  EsPotentialRevenueBreakdownSchema,
  EsRevenueRecollectionRateBreakdownSchema,
  EsWithByDaySchema,
  EsWithByPayerCarcSchema,
  EsWithByPayerSchema,
  EsWithCarcSchema,
  EsWriteOffRatioBreakdownSchema
} from '../schemas/elasticSearch'

export class KpiHelperService extends BaseEnvironment {
  effectValue(unit: DashboardDomain.Unit, value: number): number {
    // Converts percentage from whole number to decimal
    if (unit === 'percentage') return value / 100
    return value
  }

  formatByDayChartData(
    esResponse: unknown,
    unit: DashboardDomain.Unit
  ): DashboardDomain.ChartData {
    const parsed = EsWithByDaySchema.parse(esResponse)
    const buckets = parsed.aggregations.by_day.buckets

    const data: DashboardDomain.DataSet[] = buckets.map(b => {
      const keyStr =
        typeof b.key_as_string === 'string'
          ? b.key_as_string
          : new Date(b.key ?? 0).toISOString()
      return {
        key: this.normalizeUtcIso(keyStr),
        value: this.effectValue(unit, Number(b.metric.value))
      }
    })

    return { data }
  }

  formatByPayerChartData(
    esResponse: unknown,
    unit: DashboardDomain.Unit
  ): DashboardDomain.ChartDataGroupBy {
    const parsed = EsWithByPayerSchema.parse(esResponse)
    const payerBuckets = parsed.aggregations.by_payer.buckets

    const series: DashboardDomain.LabeledSeries[] = payerBuckets.map(payer => {
      const label = payer.key
      const currentValue = {
        unit,
        value: this.effectValue(unit, Number(payer.metric.value))
      }

      const data: DashboardDomain.DataSet[] = payer.by_day.buckets.map(b => ({
        key: this.normalizeUtcIso(b.key_as_string),
        value: this.effectValue(unit, Number(b.metric.value))
      }))

      return { label, currentValue, data }
    })

    return { data: series }
  }

  formatCarcChartData(esResponse: unknown): DashboardDomain.ChartData {
    const parsed = EsWithCarcSchema.parse(esResponse)
    const buckets =
      parsed.aggregations.by_carc.actionable_services.adjustments.carc.buckets
    const canonicalCounts = new Map(
      parsed.aggregations.canonical_code_counts.buckets.map(bucket => [
        bucket.key,
        bucket.doc_count
      ])
    )

    const data: DashboardDomain.DataSet[] = buckets
      .map(b => {
        const key = (b.key ?? '').trim() === '' ? '(unknown)' : String(b.key)
        const value = Number(b.total_amount.value ?? 0)
        const count = canonicalCounts.get(key) ?? 0
        return { key, value, count }
      })
      // keep only finite values (defensive)
      .filter(d => Number.isFinite(d.value))

    return { data }
  }

  formatByPayerCarcChartData(
    esResponse: unknown,
    unit: DashboardDomain.Unit
  ): DashboardDomain.ChartDataGroupBy {
    const parsed = EsWithByPayerCarcSchema.parse(esResponse)
    const payerBuckets = parsed.aggregations.by_payer.buckets

    const series: DashboardDomain.LabeledSeries[] = payerBuckets.map(payer => {
      const label = payer.key || '(unknown)'
      const canonicalCounts = new Map(
        payer.canonical_code_counts.buckets.map(bucket => [
          bucket.key,
          bucket.doc_count
        ])
      )

      const currentValue: DashboardDomain.Value = {
        unit,
        value: payer.doc_count ?? 0
      }

      const data: DashboardDomain.DataSet[] =
        payer.by_carc.actionable_services.adjustments.carc.buckets.map(b => {
          const key = (b.key ?? '').trim() === '' ? '(unknown)' : String(b.key)
          const valueRaw = Number(b.total_amount.value ?? 0)
          const count = canonicalCounts.get(key) ?? 0

          return {
            key,
            value: this.effectValue(unit, valueRaw),
            count
          }
        })

      return { label, currentValue, data }
    })

    return { data: series }
  }

  private toNum = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : 0

  private bucketOrder = (a: string, b: string): number => a.localeCompare(b)

  formatDeniedClaimsByBucketChartData(
    esResponse: unknown,
    bucketMetadata?: {
      bucketType: string
      bucketRanges: Record<string, { start: string; end: string }>
    }
  ): DashboardDomain.DeniedClaimsExpandedResponse {
    const parsed = EsDeniedClaimsByBucketsSchema.parse(esResponse)
    const payerBuckets = parsed.aggregations.by_payer.buckets ?? []

    // Collect the union of bucket labels across all payers (b1..bN)
    const bucketLabelsSet = new Set<string>()
    for (const p of payerBuckets) {
      const rec = p.by_buckets?.buckets ?? {}
      for (const k of Object.keys(rec)) bucketLabelsSet.add(k)
    }
    const bucketLabels = Array.from(bucketLabelsSet).sort(this.bucketOrder)

    // Build rows for each bucket
    const chartData = {
      ...(bucketMetadata?.bucketType && {
        dateRangeBucketType: bucketMetadata.bucketType
      }),
      data: bucketLabels.map(bucketLabel => {
        const rows = payerBuckets.map(p => {
          const payer = (p.key ?? '').trim() || '(unknown)'
          const b = p.by_buckets?.buckets?.[bucketLabel]

          const amount = this.toNum(b?.sum_denied_amount?.value)
          const denied = b?.denied_claims?.value

          return typeof denied === 'number' && Number.isFinite(denied)
            ? { payer, amount, deniedClaims: denied }
            : { payer, amount }
        })

        const bucketRange = bucketMetadata?.bucketRanges[bucketLabel]
        return {
          bucketLabel,
          ...(bucketRange?.start && {
            bucketLabelStartDate: bucketRange.start
          }),
          ...(bucketRange?.end && { bucketLabelEndDate: bucketRange.end }),
          data: rows
        }
      })
    }

    return DeniedClaimsExpandedResponseSchema.parse({ chartData })
  }

  breakdownPotentialRevenue(
    esResponse: unknown
  ): DashboardDomain.ChartDataGroupBy {
    const parsed = EsPotentialRevenueBreakdownSchema.parse(esResponse)
    const buckets = parsed.aggregations.breakdown.to_claims.payers.buckets
    const total_revenue =
      parsed.aggregations.breakdown.services_total_potential.value
    const total_collected =
      parsed.aggregations.breakdown.services_total_collected.value

    const formattedBuckets = buckets.map(b => ({
      key: b.key,
      value: b.to_services?.total_potential?.value ?? 0
    }))

    const estimated_total_revenue_opportunity: DashboardDomain.LabeledSeries = {
      label: 'estimated_total_revenue_opportunity',
      currentValue: { unit: 'currency', value: total_revenue },
      data: formattedBuckets
    }
    const revenue_collected: DashboardDomain.LabeledSeries = {
      label: 'revenue_collected',
      currentValue: { unit: 'currency', value: total_collected },
      data: []
    }

    return { data: [estimated_total_revenue_opportunity, revenue_collected] }
  }

  breakdownRevenueRecollectionRate(
    esResponse: unknown
  ): DashboardDomain.ChartDataGroupBy {
    const parsed = EsRevenueRecollectionRateBreakdownSchema.parse(esResponse)
    const first_pass_claims = parsed.aggregations.first_pass_claims.doc_count
    const total_claims = parsed.aggregations.total_claims.value

    const output: DashboardDomain.LabeledSeries = {
      label: 'first_pass_resolution_rate',
      currentValue: {
        unit: 'percentage',
        value: total_claims === 0 ? 0 : first_pass_claims / total_claims
      },
      data: []
    }
    return { data: [output] }
  }

  breakdownAccountsReceivable(
    esResponse: unknown
  ): DashboardDomain.ChartDataGroupBy {
    const parsed = EsAccountsReceivableBreakdownSchema.parse(esResponse)
    const buckets = parsed.aggregations.breakdown.buckets

    const formattedBuckets = Object.entries(buckets).map(([key, obj]) => ({
      key,
      value: obj.doc_count ?? 0
    }))

    const total: number = Object.values(buckets).reduce(
      (sum, b) => sum + (b.doc_count ?? 0),
      0
    )

    const output: DashboardDomain.LabeledSeries = {
      label: 'aging_buckets',
      currentValue: { unit: 'count', value: total },
      data: formattedBuckets
    }

    return { data: [output] }
  }

  breakdownWriteOffRatio(
    esResponse: unknown
  ): DashboardDomain.ChartDataGroupBy {
    const parsed = EsWriteOffRatioBreakdownSchema.parse(esResponse)
    const buckets = parsed.aggregations.breakdown.by_carc.buckets

    const formattedBuckets = buckets.map(b => ({
      key: b.key,
      value: b.total_amount.value ?? 0
    }))

    const total: number = buckets.reduce(
      (sum, b) => sum + (b.total_amount.value ?? 0),
      0
    )

    const denied_dollars_written_off: DashboardDomain.LabeledSeries = {
      label: 'denied_dollars_written_off',
      currentValue: { unit: 'currency', value: total },
      data: []
    }

    const carc_codes: DashboardDomain.LabeledSeries = {
      label: 'carc_codes',
      currentValue: { unit: 'currency', value: total },
      data: formattedBuckets
    }

    return { data: [denied_dollars_written_off, carc_codes] }
  }

  formatBreakdownData(
    esResponse: unknown,
    kpi: DashboardDomain.Kpi
  ): DashboardDomain.ChartDataGroupBy {
    switch (kpi) {
      case 'potential_revenue':
        return this.breakdownPotentialRevenue(esResponse)
      case 'revenue_recollection_rate':
        return this.breakdownRevenueRecollectionRate(esResponse)
      case 'accounts_receivable':
        return this.breakdownAccountsReceivable(esResponse)
      case 'write_off_ratio':
        return this.breakdownWriteOffRatio(esResponse)
      default:
        return {
          data: [
            {
              label: 'not_available',
              currentValue: { unit: 'count', value: 0 },
              data: []
            }
          ]
        }
    }
  }

  getBreakdownAggs(key: DashboardDomain.Kpi) {
    return breakdownAggs[key]
  }

  async buildFilters(
    organizationIds: string[],
    dateRange: { start: string; end: string }
  ) {
    return {
      bool: {
        filter: [
          { terms: { organization_id: organizationIds } },
          {
            range: {
              source_modified_at: {
                gte: dateRange.start,
                lte: dateRange.end
              }
            }
          }
        ]
      }
    }
  }

  async buildAggs(
    esfield: string,
    dateRange: { start: string; end: string },
    operation: DashboardDomain.Operation,
    kpi: DashboardDomain.Kpi,
    series?: DashboardDomain.DashboardKpiGetRequest['series'],
    breakdown?: boolean
  ) {
    const isNested = esfield.startsWith('services.')

    let base = isNested
      ? {
          services_total: {
            nested: { path: 'services' },
            aggs: {
              metric: { [operation]: { field: esfield } }
            }
          }
        }
      : {
          metric: { [operation]: { field: esfield } }
        }

    base = breakdown ? { ...base, ...this.getBreakdownAggs(kpi) } : base

    const byDay = isNested
      ? {
          date_histogram: {
            field: 'source_modified_at',
            calendar_interval: 'day',
            min_doc_count: 0,
            extended_bounds: { min: dateRange.start, max: dateRange.end }
          },
          aggs: {
            services: {
              nested: { path: 'services' },
              aggs: { metric: { [operation]: { field: esfield } } }
            },
            metric: {
              bucket_script: {
                buckets_path: { v: 'services>metric' },
                gap_policy: 'insert_zeros',
                script: 'params.v == null ? 0 : params.v'
              }
            }
          }
        }
      : {
          date_histogram: {
            field: 'source_modified_at',
            calendar_interval: 'day',
            min_doc_count: 0,
            extended_bounds: { min: dateRange.start, max: dateRange.end }
          },
          aggs: { metric: { [operation]: { field: esfield } } }
        }
    // if series is empty, return flat chart
    if (this.isEmptyPlainObject(series)) return { ...base, by_day: byDay }

    // if series has groupBy = payer, return grouped chart
    if (series?.groupBy && series.groupBy === 'payer') {
      const order = isNested
        ? { 'services_total>metric': 'desc' }
        : { metric: 'desc' }

      const payerAggs = isNested
        ? {
            services_total: {
              nested: { path: 'services' },
              aggs: { metric: { [operation]: { field: esfield } } }
            },
            metric: {
              bucket_script: {
                buckets_path: { v: 'services_total>metric' },
                gap_policy: 'insert_zeros',
                script: 'params.v == null ? 0 : params.v'
              }
            },
            by_day: byDay
          }
        : {
            metric: { [operation]: { field: esfield } },
            by_day: byDay
          }

      return isNested
        ? {
            ...base,
            by_payer: {
              terms: {
                field: 'payer.name',
                size: 1000,
                order,
                missing: '(unknown)'
              },
              aggs: payerAggs
            }
          }
        : {
            ...base,
            by_payer: {
              terms: {
                field: 'payer.name',
                size: 1000,
                order,
                missing: '(unknown)'
              },
              aggs: payerAggs
            }
          }
    }

    return base
  }

  async simpleEsQuery(
    body: DashboardDomain.DashboardKpiGetRequest,
    esfield: string, // field used for calculation
    unit: DashboardDomain.Unit, //unit of calculation
    kpi: DashboardDomain.Kpi
  ): Promise<DashboardDomain.DashboardKpiGetResponse> {
    try {
      const { dateRange, organizationIds, series, operation, breakdown } = body
      const orgIds = organizationIds || []
      const startDate = dateRange.start
      const endDate = dateRange.end
      const calcOperation = operation

      const filters = await this.buildFilters(orgIds, {
        start: startDate,
        end: endDate
      })

      const aggs = await this.buildAggs(
        esfield,
        { start: startDate, end: endDate },
        calcOperation,
        kpi,
        series,
        breakdown
      )

      const query = {
        size: 0,
        query: filters,
        aggs
      }

      const results = await this.environment.dataService.searchRawDocuments(
        this.appConfigEntity.getEsIndex('claims'),
        query
      )

      let chartData:
        | DashboardDomain.ChartData
        | DashboardDomain.ChartDataGroupBy
        | undefined

      if (series) {
        chartData =
          series.groupBy === 'payer'
            ? this.formatByPayerChartData(results, unit)
            : this.formatByDayChartData(results, unit)
      }

      const metricValue: number = esfield.startsWith('services.')
        ? (results.aggregations?.services_total.metric.value ?? 0)
        : (results.aggregations?.metric.value ?? 0)

      const currentValue: DashboardDomain.Value = {
        unit: unit,
        value: this.effectValue(unit, metricValue)
      }

      const finalResults: DashboardDomain.DashboardKpiGetResponse = {
        currentValue,
        ...(series ? { chartData } : {}),
        ...(breakdown
          ? { breakdownData: this.formatBreakdownData(results, kpi) }
          : {})
      }

      return finalResults
    } catch (error) {
      this.logger.error({
        message: 'Error in KPI helper service',
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async totalClaims(
    body: DashboardDomain.DashboardKpiGetRequest,
    kpi: DashboardDomain.Kpi
  ): Promise<DashboardDomain.DashboardKpiGetResponse> {
    const { dateRange, organizationIds, series, breakdown } = body
    const orgIds = organizationIds || []
    const startDate = dateRange.start
    const endDate = dateRange.end

    const base = { metric: { value_count: { field: 'id' } } }
    const byDay = {
      date_histogram: {
        field: 'source_modified_at',
        calendar_interval: 'day',
        min_doc_count: 0,
        extended_bounds: { min: startDate, max: endDate }
      },
      aggs: base
    }

    let seriesAggs: Record<string, unknown>

    if (series) {
      if (this.isEmptyPlainObject(series)) {
        seriesAggs = { ...base, by_day: byDay }
      } else if (series.groupBy === 'payer') {
        seriesAggs = {
          ...base,
          by_payer: {
            terms: {
              field: 'payer.name',
              size: 1000,
              order: { metric: 'desc' },
              missing: '(unknown)'
            },
            aggs: { ...base, by_day: byDay }
          }
        }
      } else seriesAggs = {}
    } else seriesAggs = {}

    seriesAggs = breakdown
      ? { ...seriesAggs, ...this.getBreakdownAggs(kpi) }
      : seriesAggs

    const filters = await this.buildFilters(orgIds, {
      start: dateRange.start,
      end: dateRange.end
    })

    const query = {
      size: 0,
      query: {
        bool: {
          filter: [
            ...filters.bool.filter,
            {
              nested: {
                path: 'services',
                query: {
                  range: {
                    'services.payment.denied_amount': { gt: 0 }
                  }
                }
              }
            }
          ]
        }
      },
      ...{ aggs: seriesAggs }
    }

    const results = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      query
    )

    let chartData:
      | DashboardDomain.ChartData
      | DashboardDomain.ChartDataGroupBy
      | undefined

    if (series) {
      chartData =
        series.groupBy === 'payer'
          ? this.formatByPayerChartData(results, 'count')
          : this.formatByDayChartData(results, 'count')
    }

    const totalValue: number = results.hits.total.value ?? 0

    const currentValue: DashboardDomain.Value = {
      unit: 'count',
      value: totalValue
    }

    const finalResults: DashboardDomain.DashboardKpiGetResponse = {
      currentValue,
      ...(series ? { chartData } : {}),
      ...(breakdown
        ? { breakdownData: this.formatBreakdownData(results, kpi) }
        : {})
    }

    return finalResults
  }

  private normalizeUtcIso(s: string): string {
    return s.endsWith('.000Z') ? `${s.slice(0, -5)}Z` : s
  }

  private isEmptyPlainObject(v: unknown): v is Record<string, never> {
    return (
      v != null &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      Object.getPrototypeOf(v) === Object.prototype &&
      Object.keys(v as object).length === 0
    )
  }

  async denialCodes(
    body: DashboardDomain.DenialCodeRequest
  ): Promise<DashboardDomain.DenialCodeResponse> {
    const { dateRange, organizationIds, series, topN } = body
    const orgIds = organizationIds || []
    const startDate = dateRange.start
    const endDate = dateRange.end

    // A service is paid only when it has a positive paid amount and no positive
    // denied amount. Paid services must not contribute adjustment amounts to
    // this KPI.
    const actionableServiceFilter = {
      bool: {
        should: [
          { range: { 'services.payment.denied_amount': { gt: 0 } } },
          {
            bool: {
              must_not: [
                { range: { 'services.payment.paid_amount': { gt: 0 } } }
              ]
            }
          }
        ],
        minimum_should_match: 1
      }
    }

    // One adjustment may carry both a flat CARC and a flat RARC. Attribute its
    // amount to both codes so either code can be ranked and drilled into. Claim
    // counts are sourced separately from the canonical denial_code_items field.
    const denialCodeScript = {
      source: `
        def codes = new ArrayList();
        if (doc.containsKey('services.adjustments.carc_code')) {
          for (def rawCode : doc['services.adjustments.carc_code']) {
            def code = rawCode.toString().trim();
            if (!code.isEmpty() && !codes.contains(code)) {
              codes.add(code);
            }
          }
        }
        if (doc.containsKey('services.adjustments.rarc_code')) {
          for (def rawCode : doc['services.adjustments.rarc_code']) {
            def code = rawCode.toString().trim();
            if (!code.isEmpty() && !codes.contains(code)) {
              codes.add(code);
            }
          }
        }
        if (codes.isEmpty()) {
          codes.add('(unknown)');
        }
        return codes;
      `,
      lang: 'painless'
    }

    const base = {
      by_carc: {
        nested: { path: 'services' },
        aggs: {
          actionable_services: {
            filter: actionableServiceFilter,
            aggs: {
              adjustments: {
                nested: { path: 'services.adjustments' },
                aggs: {
                  carc: {
                    terms: {
                      script: denialCodeScript,
                      size: topN,
                      shard_size: topN * 10,
                      order: { total_amount: 'desc' }
                    },
                    aggs: {
                      total_amount: {
                        sum: { field: 'services.adjustments.amount' }
                      }
                    }
                  },
                  payer_adj_total: {
                    sum: { field: 'services.adjustments.amount' }
                  }
                }
              }
            }
          }
        }
      }
    }

    // Claim Flow filters this same canonical claim-level field. Requesting the
    // complete, bounded denial-code vocabulary makes the count lookup exact for
    // every top-amount bar, even when a code is not among the most frequent.
    const canonicalCodeCounts = {
      canonical_code_counts: {
        terms: {
          field: 'denial_code_items.code',
          size: 10_000,
          shard_size: 10_000
        }
      }
    }

    let seriesAggs: Record<string, unknown>

    if (this.isEmptyPlainObject(series)) {
      seriesAggs = { ...base, ...canonicalCodeCounts }
    } else if (series.groupBy === 'payer') {
      seriesAggs = {
        by_payer: {
          terms: {
            field: 'payer.name',
            size: topN,
            shard_size: topN * 10,
            order: {
              'by_carc>actionable_services>adjustments>payer_adj_total': 'desc'
            },
            missing: '(unknown)'
          },
          aggs: { ...base, ...canonicalCodeCounts }
        }
      }
    } else seriesAggs = {}

    const filters = await this.buildFilters(orgIds, {
      start: startDate,
      end: endDate
    })

    const query = {
      size: 0,
      query: filters,
      aggs: seriesAggs
    }

    const results = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      query
    )

    const chartData =
      series.groupBy === 'payer'
        ? this.formatByPayerCarcChartData(results, 'count')
        : this.formatCarcChartData(results)

    return { chartData }
  }

  async deniedClaimsExpanded(
    body: DashboardDomain.DeniedClaimsExpandedRequest
  ): Promise<DashboardDomain.DeniedClaimsExpandedResponse> {
    const { dateRange, organizationIds } = body
    const orgIds = organizationIds || []
    const startDate = dateRange.start
    const endDate = dateRange.end

    const { buckets, bucketType, bucketMetadata } = buildDateRangeBuckets(
      dateRange,
      'source_modified_at'
    )

    const filters = await this.buildFilters(orgIds, {
      start: startDate,
      end: endDate
    })

    const query = {
      size: 0,
      query: filters,
      aggs: {
        by_payer: {
          terms: {
            field: 'payer.name',
            size: 5,
            shard_size: 50,
            order: { payer_sum_denied_amount: 'desc' },
            missing: '(unknown)'
          },
          aggs: {
            payer_denied_claims: { value_count: { field: 'id' } },
            payer_sum_denied_amount: {
              sum: { field: 'service_totals.denied_amount' }
            },
            by_buckets: {
              filters: {
                filters: buckets
              },
              aggs: {
                denied_claims: { value_count: { field: 'id' } },
                sum_denied_amount: {
                  sum: { field: 'service_totals.denied_amount' }
                }
              }
            }
          }
        }
      }
    }

    const results = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      query
    )

    return this.formatDeniedClaimsByBucketChartData(results, {
      bucketType,
      bucketRanges: bucketMetadata
    })
  }
}
