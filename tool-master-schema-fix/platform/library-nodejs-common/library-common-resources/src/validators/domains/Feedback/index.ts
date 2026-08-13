import { z } from 'zod'
import type { InferZodSchemas } from '../../utils/zod'

/**
 * Sentiment of the feedback being submitted. Superset of v1's `up`/`down`
 * to support upcoming non-thumbs UIs (e.g. surveys).
 */
export const FeedbackTypeEnumSchema = z.enum([
  'positive',
  'negative',
  'neutral'
])

/**
 * Identifies the record (or page) the feedback is about. Discriminated on
 * `type` so the matching identifier(s) are required at the type level.
 */
export const FeedbackTargetSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('claim'),
    claimId: z.string().min(1, 'claimId is required'),
    encounterId: z.string().min(1).optional()
  }),
  z.object({
    type: z.literal('encounter'),
    encounterId: z.string().min(1, 'encounterId is required')
  }),
  z.object({
    type: z.literal('service'),
    serviceId: z.string().min(1, 'serviceId is required'),
    claimId: z.string().min(1).optional(),
    encounterId: z.string().min(1).optional()
  }),
  z.object({
    type: z.literal('page'),
    pageKey: z.string().min(1, 'pageKey is required')
  }),
  z.object({
    type: z.literal('other'),
    referenceType: z.string().min(1, 'referenceType is required'),
    referenceId: z.string().min(1).optional()
  })
])

/**
 * Identifies the product feature the feedback is about. The matching
 * `metadata` variant in `FeedbackMetadataSchema` shares this enum value
 * as its discriminator, so adding a new feature requires adding the matching
 * metadata variant in the same change.
 */
export const FeedbackFeatureEnumSchema = z.enum([
  'claim_flow_recommendation',
  'claim_flow_summary',
  'encounter_summary',
  'kpi_card',
  'report_export',
  'general',
  'other'
])

/**
 * Permissive forward-compatibility bag attached to every metadata variant.
 * Values are explicitly `unknown` so callers cannot accidentally inject
 * untyped data into the typed feature-specific fields.
 */
const extrasSchema = z.record(z.string(), z.unknown()).optional()

/**
 * Per-feature metadata schemas. The `feature` discriminator lives only on
 * the top-level request schema (see `FeedbackCreateRequestSchema`) so
 * callers cannot accidentally desync the two values.
 */
const ClaimFlowRecommendationMetadataSchema = z.object({
  recommendationId: z.string().min(1, 'recommendationId is required'),
  /**
   * Snapshot of the recommendation copy the user actually saw at the time
   * of submission. Captured directly on the schema (not in `extras`) so
   * downstream analysis never has to retro-resolve what was displayed.
   */
  recommendationText: z.string().min(1, 'recommendationText is required'),
  /**
   * Optional human-friendly title accompanying the recommendation (for
   * example the action card heading). Captured for the same reason.
   */
  recommendationTitle: z.string().min(1).optional(),
  serviceId: z.string().min(1).optional(),
  recommendationKind: z.string().min(1).optional(),
  extras: extrasSchema
})

const ClaimFlowSummaryMetadataSchema = z.object({
  claimId: z.string().min(1, 'claimId is required'),
  /** Snapshot of the claim summary copy the user was responding to. */
  summaryText: z.string().min(1, 'summaryText is required'),
  extras: extrasSchema
})

const EncounterSummaryMetadataSchema = z.object({
  encounterId: z.string().min(1, 'encounterId is required'),
  /** Snapshot of the encounter summary copy the user was responding to. */
  summaryText: z.string().min(1, 'summaryText is required'),
  extras: extrasSchema
})

const KpiCardMetadataSchema = z.object({
  kpiKey: z.string().min(1, 'kpiKey is required'),
  dateRange: z
    .object({
      from: z.string().min(1),
      to: z.string().min(1)
    })
    .optional(),
  extras: extrasSchema
})

const ReportExportMetadataSchema = z.object({
  reportType: z.string().min(1, 'reportType is required'),
  reportId: z.string().min(1).optional(),
  extras: extrasSchema
})

const GeneralMetadataSchema = z.object({
  extras: extrasSchema
})

const OtherMetadataSchema = z.object({
  label: z.string().min(1, 'label is required'),
  extras: extrasSchema
})

/**
 * Convenience union of every per-feature metadata shape, useful for
 * downstream consumers (logging, indexers) that need to type a value
 * pulled off a parsed request.
 */
export const FeedbackMetadataSchema = z.union([
  ClaimFlowRecommendationMetadataSchema,
  ClaimFlowSummaryMetadataSchema,
  EncounterSummaryMetadataSchema,
  KpiCardMetadataSchema,
  ReportExportMetadataSchema,
  GeneralMetadataSchema,
  OtherMetadataSchema
])

/**
 * Optional client-supplied browser context (locale, viewport, etc.). Server
 * captures user-agent / IP / client hints / `referer` from headers
 * separately; this is for values headers cannot provide.
 *
 * Note: the page the user submitted from is intentionally NOT carried in
 * the request body. The middleware reads it from the `Referer` header so
 * callers cannot misreport the page (for example by leaving a stale
 * `pageContext` value when reusing a store across routes).
 */
export const FeedbackClientContextSchema = z.object({
  viewport: z
    .object({
      width: z.number().int().nonnegative(),
      height: z.number().int().nonnegative()
    })
    .optional(),
  devicePixelRatio: z.number().positive().optional(),
  locale: z.string().min(1).optional(),
  timezone: z.string().min(1).optional(),
  colorScheme: z.enum(['light', 'dark']).optional(),
  appVersion: z.string().min(1).optional()
})

/**
 * Fields shared by every request variant. Factored out so each per-feature
 * variant only has to declare its own `feature` literal and `metadata`
 * shape — eliminating the chance of the top-level `feature` and a nested
 * `metadata.feature` drifting apart.
 *
 * `submittedAt` is intentionally absent: the server records `receivedAt`
 * when the event is logged, which is sufficient for ordering/auditing.
 */
const feedbackBaseRequestFields = {
  feedbackType: FeedbackTypeEnumSchema,
  target: FeedbackTargetSchema,
  organizationIds: z.array(z.string().min(1)).optional(),
  comment: z.string().max(2000).optional(),
  client: FeedbackClientContextSchema.optional()
} as const

/**
 * Request body for `POST /feedback`.
 *
 * Discriminated on `feature` at the top level so per-feature `metadata`
 * shapes are required and validated automatically without callers having
 * to repeat the feature value inside `metadata`.
 *
 * Refinement: when `feedbackType` is `negative`, a non-empty `comment` is
 * required.
 */
export const FeedbackCreateRequestSchema = z
  .discriminatedUnion('feature', [
    z.object({
      ...feedbackBaseRequestFields,
      feature: z.literal('claim_flow_recommendation'),
      metadata: ClaimFlowRecommendationMetadataSchema
    }),
    z.object({
      ...feedbackBaseRequestFields,
      feature: z.literal('claim_flow_summary'),
      metadata: ClaimFlowSummaryMetadataSchema
    }),
    z.object({
      ...feedbackBaseRequestFields,
      feature: z.literal('encounter_summary'),
      metadata: EncounterSummaryMetadataSchema
    }),
    z.object({
      ...feedbackBaseRequestFields,
      feature: z.literal('kpi_card'),
      metadata: KpiCardMetadataSchema
    }),
    z.object({
      ...feedbackBaseRequestFields,
      feature: z.literal('report_export'),
      metadata: ReportExportMetadataSchema
    }),
    z.object({
      ...feedbackBaseRequestFields,
      feature: z.literal('general'),
      metadata: GeneralMetadataSchema
    }),
    z.object({
      ...feedbackBaseRequestFields,
      feature: z.literal('other'),
      metadata: OtherMetadataSchema
    })
  ])
  .superRefine((data, ctx) => {
    if (data.feedbackType === 'negative') {
      const trimmed = data.comment?.trim() ?? ''
      if (trimmed.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Comment is required when feedbackType is "negative"',
          path: ['comment']
        })
      }
    }
  })

/**
 * Enumerated status values returned by `POST /feedback`.
 *
 * Kept as an enum (rather than a free-form `message`) so the front-end can
 * map the status to a translation key and render localized copy. Add new
 * statuses here as the endpoint grows new outcome variants.
 */
export const FeedbackResponseStatusEnumSchema = z.enum(['success'])

export const FeedbackCreateResponseSchema = z.object({
  status: FeedbackResponseStatusEnumSchema
})

export const feedbackDomainValidators = {
  FeedbackTypeEnumSchema,
  FeedbackFeatureEnumSchema,
  FeedbackResponseStatusEnumSchema,
  FeedbackTargetSchema,
  FeedbackMetadataSchema,
  FeedbackClientContextSchema,
  FeedbackCreateRequestSchema,
  FeedbackCreateResponseSchema
}

export namespace FeedbackDomain {
  export const validators = feedbackDomainValidators

  type Validators = InferZodSchemas<typeof feedbackDomainValidators>

  export type FeedbackType = Validators['FeedbackTypeEnumSchema']
  export type FeedbackFeature = Validators['FeedbackFeatureEnumSchema']
  export type FeedbackResponseStatus =
    Validators['FeedbackResponseStatusEnumSchema']
  export type FeedbackTarget = Validators['FeedbackTargetSchema']
  export type FeedbackMetadata = Validators['FeedbackMetadataSchema']
  export type FeedbackClientContext = Validators['FeedbackClientContextSchema']
  export type FeedbackCreateRequest = Validators['FeedbackCreateRequestSchema']
  export type FeedbackCreateResponse =
    Validators['FeedbackCreateResponseSchema']
}
