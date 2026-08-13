import { z } from 'zod'

const zNumberLike = z.preprocess(v => {
  if (v == null) return 0
  if (typeof v === 'string' && v.trim() !== '') return Number(v)
  return v
}, z.number())

export const ShardsSchema = z.object({
  total: z.number(),
  successful: z.number(),
  skipped: z.number(),
  failed: z.number()
})

export const HitsMetaHitsSchema = z.looseObject({
  _id: z.string()
})

export const HitsMetaSchema = z.object({
  total: z.object({
    value: z.number(),
    relation: z.enum(['eq', 'gte']).catch('eq')
  }),
  max_score: z.number().nullable().optional(),
  hits: z.array(HitsMetaHitsSchema).optional()
})

export const MetricSchema = z.object({
  value: zNumberLike
})

export const NullableMetricSchema = z.object({
  value: zNumberLike.nullable()
})

export const ServicesAggSchema = z.object({
  doc_count: z.number(),
  metric: MetricSchema
})

export const DayBucketSchema = z.object({
  key_as_string: z.string(),
  key: z.number().optional(),
  doc_count: z.number(),
  services: ServicesAggSchema.optional(),
  metric: MetricSchema
})

export const ByDayAggSchema = z.object({
  buckets: z.array(DayBucketSchema)
})

export const PayerBucketSchema = z.object({
  key: z.string(),
  doc_count: z.number(),
  services_total: ServicesAggSchema.optional(),
  by_day: ByDayAggSchema,
  metric: MetricSchema
})

export const ByPayerAggSchema = z.object({
  doc_count_error_upper_bound: z.number().optional(),
  sum_other_doc_count: z.number().optional(),
  buckets: z.array(PayerBucketSchema)
})

export const NestedServicesBucketSchema = z.object({
  doc_count: z.number().optional(),
  total_potential: MetricSchema.optional(),
  total_billed: MetricSchema.optional()
})

export const PayerBreakdownBucketSchema = z.object({
  key: z.string(),
  doc_count: z.number().optional(),
  to_services: NestedServicesBucketSchema.optional()
})

export const PayersAggSchema = z.object({
  buckets: z.array(PayerBreakdownBucketSchema)
})

export const ToClaimsAggSchema = z.object({
  doc_count: z.number().optional(),
  payers: PayersAggSchema
})

export const PotentialRevenueBreakdownSchema = z.object({
  doc_count: z.number().optional(),
  services_total_potential: MetricSchema,
  services_total_collected: MetricSchema,
  to_claims: ToClaimsAggSchema
})

export const DeniedClaimsBreakdownSchema = z.object({
  buckets: z.array(
    z.object({
      key: z.string(),
      doc_count: z.number()
    })
  )
})

export const ClaimValueBreakdownSchema = z.object({
  doc_count: z.number().optional(),
  services_total: MetricSchema.optional(),
  to_claims: ToClaimsAggSchema
})

export const FirstPassClaimsSchema = z.object({
  doc_count: z.number()
})

export const TotalClaimsSchema = z.object({
  value: z.number()
})

export const CarcBucketSchema = z.object({
  key: z.string(),
  doc_count: z.number().optional(),
  total_amount: z.object({
    value: zNumberLike.nullable().optional()
  }),
  claims_with_this_carc: z
    .object({
      doc_count: z.number().optional()
    })
    .optional()
})

export const CanonicalDenialCodeBucketSchema = z.object({
  key: z.string(),
  doc_count: z.number()
})

export const CanonicalDenialCodeCountsSchema = z.object({
  buckets: z.array(CanonicalDenialCodeBucketSchema)
})

export const ByCarcBlockSchema = z.object({
  doc_count: z.number().optional(),
  actionable_services: z.object({
    doc_count: z.number().optional(),
    adjustments: z.object({
      doc_count: z.number().optional(),
      carc: z.object({
        buckets: z.array(CarcBucketSchema)
      }),
      payer_adj_total: z
        .object({
          value: zNumberLike.nullable().optional()
        })
        .optional()
    })
  })
})

export const ByCarcAggSchema = z.object({
  buckets: z.array(CarcBucketSchema)
})

export const WriteOffRatioBreakdownSchema = z.object({
  doc_count: z.number().optional(),
  by_carc: ByCarcAggSchema
})

export const AccountsReceivableRangeSchema = z.object({
  doc_count: z.number().nullable().optional()
})

export const AccountsReceivableBreakdownSchema = z.object({
  buckets: z.record(z.string(), AccountsReceivableRangeSchema)
})

export const AggregationsSchema = z.object({
  services_total: ServicesAggSchema.optional(),
  by_day: ByDayAggSchema.optional(),
  by_payer: ByPayerAggSchema.optional(),
  breakdown: z
    .union([
      PotentialRevenueBreakdownSchema,
      DeniedClaimsBreakdownSchema,
      ClaimValueBreakdownSchema,
      AccountsReceivableBreakdownSchema,
      WriteOffRatioBreakdownSchema
    ])
    .optional(),
  first_pass_claims: FirstPassClaimsSchema.optional(),
  total_claims: TotalClaimsSchema.optional(),
  metric: MetricSchema.optional()
})

export const EsSearchResponseSchema = z.looseObject({
  took: z.number(),
  timed_out: z.boolean(),
  _shards: ShardsSchema,
  hits: HitsMetaSchema,
  aggregations: AggregationsSchema.optional()
})

export const EsWithByDaySchema = z.object({
  aggregations: z.object({
    by_day: ByDayAggSchema
  })
})

export const EsWithByPayerSchema = z.object({
  aggregations: z.object({
    by_payer: ByPayerAggSchema
  })
})

export const EsPotentialRevenueBreakdownSchema = z.object({
  aggregations: z.object({
    breakdown: PotentialRevenueBreakdownSchema
  })
})

export const EsRevenueRecollectionRateBreakdownSchema = z.object({
  aggregations: z.object({
    first_pass_claims: FirstPassClaimsSchema,
    total_claims: TotalClaimsSchema
  })
})

export const EsAccountsReceivableBreakdownSchema = z.object({
  aggregations: z.object({
    breakdown: AccountsReceivableBreakdownSchema
  })
})

export const EsWriteOffRatioBreakdownSchema = z.object({
  aggregations: z.object({
    breakdown: WriteOffRatioBreakdownSchema
  })
})

// Elasticsearch Query Schemas
export const WildcardQuerySchema = z.object({
  wildcard: z.record(
    z.string(),
    z.object({
      value: z.string(),
      case_insensitive: z.boolean().optional()
    })
  )
})

export const BoolQuerySchema = z.object({
  bool: z.object({
    must: z.array(z.any()).optional(),
    should: z.array(z.any()).optional(),
    filter: z.array(z.any()).optional(),
    must_not: z.array(z.any()).optional(),
    minimum_should_match: z.union([z.string(), z.number()]).optional()
  })
})

// Multi-match query schema for cross-field searches
export const MultiMatchQuerySchema = z.object({
  multi_match: z.object({
    query: z.string(),
    fields: z.array(z.string()),
    type: z
      .enum([
        'best_fields',
        'most_fields',
        'cross_fields',
        'phrase',
        'phrase_prefix',
        'bool_prefix'
      ])
      .optional(),
    operator: z.enum(['and', 'or']).optional(),
    minimum_should_match: z.union([z.string(), z.number()]).optional(),
    fuzziness: z.union([z.string(), z.number()]).optional(),
    analyzer: z.string().optional(),
    boost: z.number().optional()
  })
})

// Nested query schema for nested fields
export const NestedQuerySchema = z.object({
  nested: z.object({
    path: z.string(),
    query: z.any(), // Can contain any query type
    score_mode: z.enum(['avg', 'sum', 'min', 'max', 'none']).optional()
  })
})

// Union type for all search query types
export const SearchQuerySchema = z.union([
  WildcardQuerySchema,
  BoolQuerySchema,
  MultiMatchQuerySchema,
  NestedQuerySchema
])

export const EsWithCarcSchema = z.object({
  aggregations: z.object({
    by_carc: ByCarcBlockSchema,
    canonical_code_counts: CanonicalDenialCodeCountsSchema
  })
})

export const PayerWithByCarcBucketSchema = z.object({
  key: z.string(),
  doc_count: z.number().optional(),
  by_carc: ByCarcBlockSchema,
  canonical_code_counts: CanonicalDenialCodeCountsSchema
})

export const ByPayerCarcAggSchema = z.object({
  doc_count_error_upper_bound: z.number().optional(),
  sum_other_doc_count: z.number().optional(),
  buckets: z.array(PayerWithByCarcBucketSchema)
})

export const EsWithByPayerCarcSchema = z.object({
  aggregations: z.object({
    by_payer: ByPayerCarcAggSchema
  })
})

export const DeniedClaimsInnerBucketSchema = z.object({
  doc_count: z.number().optional(),
  denied_claims: MetricSchema.optional(),
  sum_denied_amount: MetricSchema.optional()
})

export const DeniedClaimsBucketsMapSchema = z.object({
  buckets: z.record(z.string(), DeniedClaimsInnerBucketSchema)
})

export const DeniedClaimsPayerBucketSchema = z.object({
  key: z.string(),
  doc_count: z.number().optional(),
  payer_denied_claims: MetricSchema.optional(),
  payer_sum_denied_amount: MetricSchema.optional(),
  by_buckets: DeniedClaimsBucketsMapSchema
})

export const DeniedClaimsByPayerAggSchema = z.object({
  doc_count_error_upper_bound: z.number().optional(),
  sum_other_doc_count: z.number().optional(),
  buckets: z.array(DeniedClaimsPayerBucketSchema)
})

export const EsDeniedClaimsByBucketsSchema = z.object({
  aggregations: z.object({
    by_payer: DeniedClaimsByPayerAggSchema
  })
})

export const ClaimSearchHitSourceSchema = z.object({
  claim_id: z.union([z.number(), z.string()]).optional(),
  internal_claim_id: z.union([z.number(), z.string()]).optional(),
  id: z.union([z.number(), z.string()]).optional(),
  service_totals: z
    .object({
      potential_amount: z.union([z.number(), z.string()]).optional(),
      paid_amount: z.union([z.number(), z.string()]).optional()
    })
    .optional(),
  services: z
    .array(
      z.object({
        adjustments: z
          .array(
            z.object({
              carc_code: z.string().optional(),
              rarc_code: z.string().optional()
            })
          )
          .optional()
      })
    )
    .optional()
})

export const TopDenialInsightsAggregationsSchema = z.object({
  total_denials: z.object({ value: z.number().optional() }).optional(),
  top_payer_valid: z
    .object({
      top_payer: z
        .object({
          buckets: z
            .array(
              z.object({
                key: z.string().optional(),
                payer_name: z
                  .object({
                    buckets: z.array(z.object({ key: z.string().optional() }))
                  })
                  .optional()
              })
            )
            .optional()
        })
        .optional()
    })
    .optional(),
  services_nested: z
    .object({
      adjustments_nested: z
        .object({
          carc_codes: z
            .object({
              buckets: z
                .array(
                  z.object({
                    key: z.string().optional(),
                    doc_count: z.number().optional()
                  })
                )
                .optional()
            })
            .optional(),
          rarc_codes: z
            .object({
              buckets: z
                .array(
                  z.object({
                    key: z.string().optional(),
                    doc_count: z.number().optional()
                  })
                )
                .optional()
            })
            .optional()
        })
        .optional()
    })
    .optional()
})

export const LastPeriodAtAGlanceAggregationsSchema = z.object({
  claims_resolved: z.object({ doc_count: z.number().optional() }).optional(),
  denied_claims: z.object({ doc_count: z.number().optional() }).optional(),
  revenue_recovered: z.object({ value: z.number().optional() }).optional(),
  by_day: z
    .object({
      buckets: z
        .array(
          z.object({
            key_as_string: z.string().optional(),
            key: z.number().optional(),
            revenue_recovered: z
              .object({ value: z.number().optional() })
              .optional()
          })
        )
        .optional()
    })
    .optional()
})

export type EsSearchResponse = z.infer<typeof EsSearchResponseSchema>
export type EsByDay = z.infer<typeof EsWithByDaySchema>
export type EsByPayer = z.infer<typeof EsWithByPayerSchema>
export type EsByCarc = z.infer<typeof EsWithCarcSchema>
export type EsByPayerCarc = z.infer<typeof EsWithByPayerCarcSchema>
export type WildcardQuery = z.infer<typeof WildcardQuerySchema>
export type BoolQuery = z.infer<typeof BoolQuerySchema>
export type MultiMatchQuery = z.infer<typeof MultiMatchQuerySchema>
export type NestedQuery = z.infer<typeof NestedQuerySchema>
export type SearchQuery = z.infer<typeof SearchQuerySchema>
export type HitsMetaHitsSchema = z.infer<typeof HitsMetaHitsSchema>
export type EsDeniedClaimsByBuckets = z.infer<
  typeof EsDeniedClaimsByBucketsSchema
>
export type ClaimSearchHitSource = z.infer<typeof ClaimSearchHitSourceSchema>
export type TopDenialInsightsAggregations = z.infer<
  typeof TopDenialInsightsAggregationsSchema
>
export type LastPeriodAtAGlanceAggregations = z.infer<
  typeof LastPeriodAtAGlanceAggregationsSchema
>

// Denial codes filter options schemas
export const DenialCodeBucketSchema = z.object({
  key: z.string(),
  doc_count: z.number()
})

export const DenialCodesTermsAggSchema = z.object({
  buckets: z.array(DenialCodeBucketSchema)
})

export const DenialCodesNestedAggSchema = z.object({
  doc_count: z.number().optional(),
  unique_carc_codes: DenialCodesTermsAggSchema
})

export const EsDenialCodesFilterSchema = z.object({
  aggregations: z.object({
    denial_codes: DenialCodesNestedAggSchema
  })
})

export type EsDenialCodesFilter = z.infer<typeof EsDenialCodesFilterSchema>
