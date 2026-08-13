import z from 'zod'
import { Schemas } from '../../../schemas'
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
