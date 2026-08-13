import z from 'zod'
import { Schemas } from '../../../schemas'
import { DateRangeSchema } from '../../utils/dates'
import {
  EmailDigestWidgetKeyUpdatesPoliciesChangesRequestSchema,
  EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema
} from './EmailDigestWidgetKeyUpdatesPoliciesChanges'
import {
  EmailDigestWidgetKeyUpdatesTopClaimsResolvedRequestSchema,
  EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponseSchema
} from './EmailDigestWidgetKeyUpdatesTopClaimsResolved'
import {
  EmailDigestWidgetKeyUpdatesTopDenialInsightsRequestSchema,
  EmailDigestWidgetKeyUpdatesTopDenialInsightsResponseSchema
} from './EmailDigestWidgetKeyUpdatesTopDenialInsights'
import {
  EmailDigestWidgetLastPeriodAtAGlanceRequestSchema,
  EmailDigestWidgetLastPeriodAtAGlanceResponseSchema
} from './EmailDigestWidgetLastPeriodAtAGlance'
import {
  EmailDigestWidgetTopNewDenialClaimsRequestSchema,
  EmailDigestWidgetTopNewDenialClaimsResponseSchema
} from './EmailDigestWidgetTopNewDenialClaims'
import {
  EmailDigestWidgetUserActivityRequestSchema,
  EmailDigestWidgetUserActivityResponseSchema
} from './EmailDigestWidgetUserActivity'
import { EmailDigestWidgetPayloadBaseSchema } from './entities'

/**
 * Union of all supported widget request payloads.
 */
export const EmailDigestWidgetRequestBodySchema = z.union([
  EmailDigestWidgetUserActivityRequestSchema,
  EmailDigestWidgetTopNewDenialClaimsRequestSchema,
  EmailDigestWidgetLastPeriodAtAGlanceRequestSchema,
  EmailDigestWidgetKeyUpdatesTopClaimsResolvedRequestSchema,
  EmailDigestWidgetKeyUpdatesTopDenialInsightsRequestSchema,
  EmailDigestWidgetKeyUpdatesPoliciesChangesRequestSchema
])

export const EmailDigestReportDataSchema = z.object({
  user_activity: EmailDigestWidgetUserActivityResponseSchema.optional(),
  top_new_denial_claims:
    EmailDigestWidgetTopNewDenialClaimsResponseSchema.optional(),
  last_period_at_a_glance:
    EmailDigestWidgetLastPeriodAtAGlanceResponseSchema.optional(),
  key_updates_top_claims_resolved:
    EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponseSchema.optional(),
  key_updates_top_denial_insights:
    EmailDigestWidgetKeyUpdatesTopDenialInsightsResponseSchema.optional(),
  key_updates_policies_changes:
    EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema.optional()
})

export const EmailDigestReportsSchema =
  Schemas.validators.emailDigestReports.extend({
    report_data: EmailDigestReportDataSchema.optional()
  })

export const EmailDigestReportDataRequestSchema =
  EmailDigestWidgetPayloadBaseSchema.extend({
    comparisonDateRange: DateRangeSchema
  })

// For the report-data endpoint we require all widget keys to be present,
// while still deriving from the shared base schema to avoid key duplication.
export const EmailDigestFullReportDataSchema =
  EmailDigestReportDataSchema.required()

// Reuse the report document shape, but enforce the endpoint contract that
// report_data is present and includes the full widget key set.
export const EmailDigestReportDataResponseSchema =
  EmailDigestReportsSchema.pick({
    report_data: true
  }).extend({
    report_data: EmailDigestFullReportDataSchema
  })
