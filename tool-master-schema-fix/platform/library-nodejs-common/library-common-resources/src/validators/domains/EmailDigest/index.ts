import type { InferZodSchemas } from '../../utils/zod'
import {
  EmailDigestReportsFieldMapping,
  EmailDigestReportsGetListParamsSchema,
  EmailDigestReportsGetResponseSchema,
  EmailDigestReportsPublicImageResponseSchema,
  EmailDigestReportsPublicParamsSchema,
  EmailDigestReportsPublicQuerySchema,
  EmailDigestReportsPublicReportDetailsSchema,
  EmailDigestReportsPublicResponseSchema,
  EmailDigestReportsPublicValidateResponseSchema,
  EmailDigestReportsSendEmailRequestSchema,
  EmailDigestReportsSendEmailResponseSchema
} from './EmailDigestReportsGet'
import { EmailDigestSchedulersDeleteResponseSchema } from './EmailDigestSchedulersDelete'
import {
  EmailDigestSchedulersFieldMapping,
  EmailDigestSchedulersGetListParamsSchema,
  EmailDigestSchedulersGetResponseSchema
} from './EmailDigestSchedulersGet'
import { EmailDigestSchedulersCreateRequestSchema } from './EmailDigestSchedulersPost'
import { EmailDigestSchedulersUpdateRequestSchema } from './EmailDigestSchedulersPut'
import {
  EmailDigestReportDataRequestSchema,
  EmailDigestReportDataResponseSchema,
  EmailDigestReportsSchema,
  EmailDigestWidgetRequestBodySchema
} from './EmailDigestWidgetCommon'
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
import {
  EmailDigestCustomMonthlyPatternEnum,
  EmailDigestCustomUnitEnum,
  EmailDigestExecuteBySchedulerRequestSchema,
  EmailDigestExecuteBySchedulerResponseSchema,
  EmailDigestExecutionResultSchema,
  EmailDigestImageGenerateParamsSchema,
  EmailDigestImageGenerateResultSchema,
  EmailDigestReportDateParamsAuditRequestSchema,
  EmailDigestReportDateParamsAuditResponseSchema,
  EmailDigestReportDateParamsAuditResultSchema,
  EmailDigestReportDateParamsSchema,
  EmailDigestSchedulerFrequencyEnum,
  EmailDigestSchedulerPreviewResponseSchema,
  EmailDigestSchedulerStatusEnum,
  EmailDigestSchedulersParamsSchema,
  EmailDigestSchedulersSchema,
  EmailDigestWidgetPayloadBaseSchema,
  EmailDigestCustomSchedulerFieldKeys as emailDigestCustomSchedulerFieldKeys,
  UserActivityAuthMethodEnumSchema,
  UserActivityEventTypeEnumSchema,
  UserActivityTrackEventSchema
} from './entities'
import { calculateNextSendDate } from './nextSendDate'
import { calculateEmailDigestReportDateParams } from './reportDateParams'
import {
  EMAIL_DIGEST_SCHEDULER_DELIVERY_ERROR_STATUSES,
  getEmailDigestSchedulerDisplayStatus,
  isEmailDigestSchedulerInErrorState,
  shouldHideEmailDigestSchedulerNextSendDate
} from './schedulerStatus'

export const emailDigestDomainValidators = {
  /** Daily Digest */

  EmailDigestReportsSchema,
  EmailDigestSchedulersSchema,
  EmailDigestSchedulersGetListParamsSchema,
  EmailDigestSchedulersGetResponseSchema,
  EmailDigestSchedulersCreateRequestSchema,
  EmailDigestSchedulersUpdateRequestSchema,
  EmailDigestSchedulersDeleteResponseSchema,
  EmailDigestReportsGetListParamsSchema,
  EmailDigestReportsGetResponseSchema,
  EmailDigestReportsPublicParamsSchema,
  EmailDigestReportsPublicQuerySchema,
  EmailDigestReportsPublicReportDetailsSchema,
  EmailDigestReportsPublicResponseSchema,
  EmailDigestReportsPublicValidateResponseSchema,
  EmailDigestReportsPublicImageResponseSchema,
  EmailDigestReportsSendEmailRequestSchema,
  EmailDigestReportsSendEmailResponseSchema,
  EmailDigestSchedulersParamsSchema,
  EmailDigestSchedulerStatusEnum,
  EmailDigestSchedulerFrequencyEnum,
  EmailDigestCustomUnitEnum,
  EmailDigestCustomMonthlyPatternEnum,
  EmailDigestExecuteBySchedulerRequestSchema,
  EmailDigestExecuteBySchedulerResponseSchema,
  EmailDigestExecutionResultSchema,
  EmailDigestImageGenerateParamsSchema,
  EmailDigestImageGenerateResultSchema,
  EmailDigestReportDateParamsSchema,
  EmailDigestReportDateParamsAuditRequestSchema,
  EmailDigestReportDateParamsAuditResultSchema,
  EmailDigestReportDateParamsAuditResponseSchema,
  EmailDigestSchedulerPreviewResponseSchema,
  EmailDigestWidgetPayloadBaseSchema,
  EmailDigestWidgetRequestBodySchema,
  EmailDigestReportDataRequestSchema,
  EmailDigestReportDataResponseSchema,
  UserActivityAuthMethodEnumSchema,
  UserActivityEventTypeEnumSchema,
  UserActivityTrackEventSchema,

  /** Widgets */

  EmailDigestWidgetUserActivityRequestSchema,
  EmailDigestWidgetUserActivityResponseSchema,
  EmailDigestWidgetTopNewDenialClaimsRequestSchema,
  EmailDigestWidgetTopNewDenialClaimsResponseSchema,
  EmailDigestWidgetLastPeriodAtAGlanceRequestSchema,
  EmailDigestWidgetLastPeriodAtAGlanceResponseSchema,
  EmailDigestWidgetKeyUpdatesTopClaimsResolvedRequestSchema,
  EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponseSchema,
  EmailDigestWidgetKeyUpdatesTopDenialInsightsRequestSchema,
  EmailDigestWidgetKeyUpdatesTopDenialInsightsResponseSchema,
  EmailDigestWidgetKeyUpdatesPoliciesChangesRequestSchema,
  EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema
}

export {
  EmailDigestSchedulersFieldMapping,
  EmailDigestReportsFieldMapping,
  emailDigestCustomSchedulerFieldKeys as EmailDigestCustomSchedulerFieldKeys,
  calculateEmailDigestReportDateParams,
  calculateNextSendDate,
  EMAIL_DIGEST_SCHEDULER_DELIVERY_ERROR_STATUSES,
  isEmailDigestSchedulerInErrorState,
  getEmailDigestSchedulerDisplayStatus,
  shouldHideEmailDigestSchedulerNextSendDate
}

export namespace EmailDigestDomain {
  export const validators = emailDigestDomainValidators

  type Validators = InferZodSchemas<typeof emailDigestDomainValidators>

  /** Daily Digest */

  export type EmailDigestReports = Validators['EmailDigestReportsSchema']
  export type EmailDigestSchedulers = Validators['EmailDigestSchedulersSchema']
  export type EmailDigestSchedulersGetListParams =
    Validators['EmailDigestSchedulersGetListParamsSchema']
  export type EmailDigestSchedulersGetResponse =
    Validators['EmailDigestSchedulersGetResponseSchema']
  export type EmailDigestSchedulersCreateRequest =
    Validators['EmailDigestSchedulersCreateRequestSchema']
  export type EmailDigestSchedulersUpdateRequest =
    Validators['EmailDigestSchedulersUpdateRequestSchema']
  export type EmailDigestSchedulersDeleteResponse =
    Validators['EmailDigestSchedulersDeleteResponseSchema']
  export type EmailDigestReportsGetListParams =
    Validators['EmailDigestReportsGetListParamsSchema']
  export type EmailDigestReportsGetResponse =
    Validators['EmailDigestReportsGetResponseSchema']
  export type EmailDigestReportsPublicParams =
    Validators['EmailDigestReportsPublicParamsSchema']
  export type EmailDigestReportsPublicQuery =
    Validators['EmailDigestReportsPublicQuerySchema']
  export type EmailDigestReportsPublicReportDetails =
    Validators['EmailDigestReportsPublicReportDetailsSchema']
  export type EmailDigestReportsPublicResponse =
    Validators['EmailDigestReportsPublicResponseSchema']
  export type EmailDigestReportsPublicValidateResponse =
    Validators['EmailDigestReportsPublicValidateResponseSchema']
  export type EmailDigestReportsPublicImageResponse =
    Validators['EmailDigestReportsPublicImageResponseSchema']
  export type EmailDigestReportsSendEmailRequest =
    Validators['EmailDigestReportsSendEmailRequestSchema']
  export type EmailDigestReportsSendEmailResponse =
    Validators['EmailDigestReportsSendEmailResponseSchema']
  export type EmailDigestSchedulersParams =
    Validators['EmailDigestSchedulersParamsSchema']
  export type EmailDigestSchedulerStatusEnum =
    Validators['EmailDigestSchedulerStatusEnum']
  export type EmailDigestSchedulerFrequencyEnum =
    Validators['EmailDigestSchedulerFrequencyEnum']
  export type EmailDigestExecuteBySchedulerRequest =
    Validators['EmailDigestExecuteBySchedulerRequestSchema']
  export type EmailDigestExecuteBySchedulerResponse =
    Validators['EmailDigestExecuteBySchedulerResponseSchema']
  export type EmailDigestExecutionResult =
    Validators['EmailDigestExecutionResultSchema']
  export type EmailDigestImageGenerateParams =
    Validators['EmailDigestImageGenerateParamsSchema']
  export type EmailDigestImageGenerateResult =
    Validators['EmailDigestImageGenerateResultSchema']
  export type EmailDigestReportDateParams =
    Validators['EmailDigestReportDateParamsSchema']
  export type EmailDigestReportDateParamsAuditRequest =
    Validators['EmailDigestReportDateParamsAuditRequestSchema']
  export type EmailDigestReportDateParamsAuditResult =
    Validators['EmailDigestReportDateParamsAuditResultSchema']
  export type EmailDigestReportDateParamsAuditResponse =
    Validators['EmailDigestReportDateParamsAuditResponseSchema']
  export type EmailDigestSchedulerPreviewResponse =
    Validators['EmailDigestSchedulerPreviewResponseSchema']
  export type EmailDigestWidgetPayloadBase =
    Validators['EmailDigestWidgetPayloadBaseSchema']
  export type EmailDigestWidgetRequestBody =
    Validators['EmailDigestWidgetRequestBodySchema']
  export type EmailDigestReportDataRequest =
    Validators['EmailDigestReportDataRequestSchema']
  export type EmailDigestReportDataResponse =
    Validators['EmailDigestReportDataResponseSchema']
  export type EmailDigestCustomUnit = Validators['EmailDigestCustomUnitEnum']
  export type EmailDigestCustomMonthlyPattern =
    Validators['EmailDigestCustomMonthlyPatternEnum']
  export const EmailDigestCustomSchedulerFieldKeys =
    emailDigestCustomSchedulerFieldKeys
  export const calculateReportDateParams = calculateEmailDigestReportDateParams
  export const schedulerDeliveryErrorStatuses =
    EMAIL_DIGEST_SCHEDULER_DELIVERY_ERROR_STATUSES
  export const isSchedulerInErrorState = isEmailDigestSchedulerInErrorState
  export const getSchedulerDisplayStatus = getEmailDigestSchedulerDisplayStatus
  export const shouldHideSchedulerNextSendDate =
    shouldHideEmailDigestSchedulerNextSendDate
  export type EmailDigestCustomSchedulerFieldKey =
    (typeof emailDigestCustomSchedulerFieldKeys)[number]
  export type UserActivityEventType =
    Validators['UserActivityEventTypeEnumSchema']
  export type UserActivityAuthMethod =
    Validators['UserActivityAuthMethodEnumSchema']
  export type UserActivityTrackEvent =
    Validators['UserActivityTrackEventSchema']

  /** Widgets */

  export type EmailDigestWidgetUserActivityRequest =
    Validators['EmailDigestWidgetUserActivityRequestSchema']
  export type EmailDigestWidgetUserActivityResponse =
    Validators['EmailDigestWidgetUserActivityResponseSchema']
  export type EmailDigestWidgetTopNewDenialClaimsRequest =
    Validators['EmailDigestWidgetTopNewDenialClaimsRequestSchema']
  export type EmailDigestWidgetTopNewDenialClaimsResponse =
    Validators['EmailDigestWidgetTopNewDenialClaimsResponseSchema']
  export type EmailDigestWidgetLastPeriodAtAGlanceRequest =
    Validators['EmailDigestWidgetLastPeriodAtAGlanceRequestSchema']
  export type EmailDigestWidgetLastPeriodAtAGlanceResponse =
    Validators['EmailDigestWidgetLastPeriodAtAGlanceResponseSchema']
  export type EmailDigestWidgetKeyUpdatesTopClaimsResolvedRequest =
    Validators['EmailDigestWidgetKeyUpdatesTopClaimsResolvedRequestSchema']
  export type EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponse =
    Validators['EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponseSchema']
  export type EmailDigestWidgetKeyUpdatesTopDenialInsightsRequest =
    Validators['EmailDigestWidgetKeyUpdatesTopDenialInsightsRequestSchema']
  export type EmailDigestWidgetKeyUpdatesTopDenialInsightsResponse =
    Validators['EmailDigestWidgetKeyUpdatesTopDenialInsightsResponseSchema']
  export type EmailDigestWidgetKeyUpdatesPoliciesChangesRequest =
    Validators['EmailDigestWidgetKeyUpdatesPoliciesChangesRequestSchema']
  export type EmailDigestWidgetKeyUpdatesPoliciesChangesResponse =
    Validators['EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema']
  export type PolicyChangeResponse = NonNullable<
    EmailDigestWidgetKeyUpdatesPoliciesChangesResponse['data']
  >['policies'][number]
  export interface PolicyChange extends PolicyChangeResponse {
    sortEpoch: number
  }
}
