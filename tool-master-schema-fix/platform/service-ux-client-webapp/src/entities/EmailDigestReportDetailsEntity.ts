import type { CalendarDate } from '@internationalized/date'
import type { Nullish } from '@/library-common-resources/types/helpers'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { dateStringToCalendarDate } from '@/src/libs/helpers/dates'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { LastPeriodAtAGlanceChartEntity } from './charts/LastPeriodAtAGlanceChartEntity'
import { PolicyChangeEntity } from './PolicyChangeEntity'
import { TopClaimsResolvedEntity } from './TopClaimsResolvedEntity'
import { TopNewDenialClaimEntity } from './TopNewDenialClaimEntity'

type ReportDetails = EmailDigestDomain.EmailDigestReportsPublicReportDetails
type LastPeriodData = NonNullable<
  NonNullable<ReportDetails['report_data']>['last_period_at_a_glance']
>
type LastPeriodPayload = NonNullable<LastPeriodData['data']>
type UserActivityData = NonNullable<
  NonNullable<ReportDetails['report_data']>['user_activity']
>
type UserActivityPayload = NonNullable<UserActivityData['data']>
type KeyUpdatesTopClaimsData = NonNullable<
  NonNullable<ReportDetails['report_data']>['key_updates_top_claims_resolved']
>
type KeyUpdatesTopClaimsPayload = NonNullable<KeyUpdatesTopClaimsData['data']>
type KeyUpdatesTopDenialInsightsData = NonNullable<
  NonNullable<ReportDetails['report_data']>['key_updates_top_denial_insights']
>
type KeyUpdatesTopDenialInsightsPayload = NonNullable<
  KeyUpdatesTopDenialInsightsData['data']
>
type KeyUpdatesPoliciesChangesData = NonNullable<
  NonNullable<ReportDetails['report_data']>['key_updates_policies_changes']
>
type KeyUpdatesPoliciesChangesPayload = NonNullable<
  KeyUpdatesPoliciesChangesData['data']
>

/**
 * Encapsulates a public email digest report details response and provides
 * typed, formatted accessors for all widgets embedded in report_data.
 */
export class EmailDigestReportDetailsEntity {
  private readonly _data: ReportDetails
  private readonly _i18n: I18nHelpers

  constructor(data: ReportDetails, i18nHelpers: I18nHelpers) {
    this._data = data
    this._i18n = i18nHelpers
  }

  // ---------------------------------------------------------------------------
  // Report-level metadata
  // ---------------------------------------------------------------------------

  get id(): string {
    return this._data.id
  }

  get description(): Nullish<string> {
    return this._data.description ?? null
  }

  get emailTitle(): Nullish<string> {
    return this._data.email_title ?? this._data.description ?? null
  }

  get frequency(): EmailDigestDomain.EmailDigestSchedulerFrequencyEnum | null {
    return this._data.frequency ?? null
  }

  get reportStartDate(): CalendarDate | null {
    return this._parseDateParam(
      this._data.report_date_params?.report_start_date
    )
  }

  get reportEndDate(): CalendarDate | null {
    return this._parseDateParam(this._data.report_date_params?.report_end_date)
  }

  get comparisonStartDate(): CalendarDate | null {
    return this._parseDateParam(
      this._data.report_date_params?.comparison_start_date
    )
  }

  get comparisonEndDate(): CalendarDate | null {
    return this._parseDateParam(
      this._data.report_date_params?.comparison_end_date
    )
  }

  /**
   * Organization IDs used to scope this report.
   * Returns null when the report was generated for all organizations.
   */
  get organizationIds(): readonly string[] | null {
    const ids = this._data.organization_ids
    return ids && ids.length > 0 ? ids : null
  }

  /**
   * Organization names resolved at report generation time.
   * Falls back to organization IDs when names are absent (older reports).
   */
  get organizationNames(): readonly string[] {
    const names = this._data.organization_names
    if (names && names.length > 0) return names
    return this._data.organization_ids ?? []
  }

  // ---------------------------------------------------------------------------
  // last_period_at_a_glance widget
  // ---------------------------------------------------------------------------

  get hasLastPeriodData(): boolean {
    return this._lastPeriodRaw !== null
  }

  get lastPeriodChartEntity(): LastPeriodAtAGlanceChartEntity | null {
    const raw = this._data.report_data?.last_period_at_a_glance
    if (!raw?.data) return null
    return new LastPeriodAtAGlanceChartEntity(raw.data, this._i18n)
  }

  get revenueRecovered(): Nullish<number> {
    return this._lastPeriodRaw?.revenue_recovered?.value ?? null
  }

  get revenueRecoveredTrendValue(): Nullish<number> {
    return this._lastPeriodRaw?.revenue_recovered?.trend.value ?? null
  }

  get revenueRecoveredTrendPercent(): Nullish<number> {
    return this._lastPeriodRaw?.revenue_recovered?.trend.percent ?? null
  }

  get claimsResolved(): Nullish<number> {
    return this._lastPeriodRaw?.claims_resolved.value ?? null
  }

  get claimsResolvedTrendValue(): Nullish<number> {
    return this._lastPeriodRaw?.claims_resolved.trend.value ?? null
  }

  get claimsResolvedTrendPercent(): Nullish<number> {
    return this._lastPeriodRaw?.claims_resolved.trend.percent ?? null
  }

  get averageDenialsPerDay(): Nullish<number> {
    return this._lastPeriodRaw?.average_denials_per_day.value ?? null
  }

  get averageDenialsPerDayTrendValue(): Nullish<number> {
    return this._lastPeriodRaw?.average_denials_per_day.trend.value ?? null
  }

  get averageDenialsPerDayTrendPercent(): Nullish<number> {
    return this._lastPeriodRaw?.average_denials_per_day.trend.percent ?? null
  }

  // ---------------------------------------------------------------------------
  // top_new_denial_claims widget
  // ---------------------------------------------------------------------------

  /** Ordered list of up to 5 top denial claim entities, or empty array when absent. */
  get topNewDenialClaims(): readonly TopNewDenialClaimEntity[] {
    const rows = this._data.report_data?.top_new_denial_claims?.data
    if (!rows?.length) return []
    return rows.map(row => new TopNewDenialClaimEntity(row, this._i18n))
  }

  // ---------------------------------------------------------------------------
  // user_activity widget
  // ---------------------------------------------------------------------------

  get hasUserActivityData(): boolean {
    return this._userActivityRaw !== null
  }

  get userLoginCount(): Nullish<number> {
    return this._userActivityRaw?.user_login?.count ?? null
  }

  get userLoginTrendValue(): Nullish<number> {
    return this._userActivityRaw?.user_login?.trends.value ?? null
  }

  get userLoginTrendPercent(): Nullish<number> {
    return this._userActivityRaw?.user_login?.trends.percent ?? null
  }

  get claimsViewedCount(): Nullish<number> {
    return this._userActivityRaw?.claims_viewed?.count ?? null
  }

  get claimsViewedTrendValue(): Nullish<number> {
    return this._userActivityRaw?.claims_viewed?.trends.value ?? null
  }

  get claimsViewedTrendPercent(): Nullish<number> {
    return this._userActivityRaw?.claims_viewed?.trends.percent ?? null
  }

  get file837DownloadedCount(): Nullish<number> {
    return this._userActivityRaw?.file_837_downloaded?.count ?? null
  }

  get file837DownloadedTrendValue(): Nullish<number> {
    return this._userActivityRaw?.file_837_downloaded?.trends.value ?? null
  }

  get file837DownloadedTrendPercent(): Nullish<number> {
    return this._userActivityRaw?.file_837_downloaded?.trends.percent ?? null
  }

  // ---------------------------------------------------------------------------
  // key_updates_top_claims_resolved widget
  // ---------------------------------------------------------------------------

  /** Total recovered amount across all resolved claims, or null when absent. */
  get totalRecoveredAmount(): Nullish<number> {
    return this._keyUpdatesTopClaimsRaw?.total_recovered_amount ?? null
  }

  /** Formatted total recovered amount, e.g. "$500K". */
  get totalRecoveredAmountFormatted(): Nullish<string> {
    const amount = this.totalRecoveredAmount
    if (amount == null) return null
    return this._i18n.t('common.unitsShort.currency', { count: amount })
  }

  /** Ordered list of up to 3 top resolved claim entities, or empty array when absent. */
  get topClaimsResolved(): readonly TopClaimsResolvedEntity[] {
    const rows = this._keyUpdatesTopClaimsRaw?.top_claims_resolved
    if (!rows?.length) return []
    return rows.map(row => new TopClaimsResolvedEntity(row, this._i18n))
  }

  // ---------------------------------------------------------------------------
  // key_updates_top_denial_insights widget
  // ---------------------------------------------------------------------------

  /** Total denial count for the top denial insights widget, or null when absent. */
  get topDenialInsightsTotalDenials(): Nullish<number> {
    return this._keyUpdatesTopDenialInsightsRaw?.total_denials ?? null
  }

  /** Payer name with the most denied claims, or null when absent. */
  get topDenialInsightsPayerName(): Nullish<string> {
    return (
      this._keyUpdatesTopDenialInsightsRaw?.payer_with_most_denied_claims
        ?.payer_name ?? null
    )
  }

  /** Denial code with the most denied claims, or null when absent. */
  get topDenialInsightsCode(): Nullish<string> {
    return (
      this._keyUpdatesTopDenialInsightsRaw?.code_with_most_denied_claims
        ?.code ?? null
    )
  }

  // ---------------------------------------------------------------------------
  // key_updates_policies_changes widget
  // ---------------------------------------------------------------------------

  /** Total count of new policy changes (new + updated), or null when absent. */
  get policiesChangesTotalNewChanges(): Nullish<number> {
    return this._keyUpdatesPoliciesChangesRaw?.total_new_changes ?? null
  }

  /** Count of newly added policies, or null when absent. */
  get policiesChangesNewPoliciesCount(): Nullish<number> {
    return this._keyUpdatesPoliciesChangesRaw?.new_policies_count ?? null
  }

  /** Count of updated policies, or null when absent. */
  get policiesChangesUpdatedCount(): Nullish<number> {
    return this._keyUpdatesPoliciesChangesRaw?.policies_updated_count ?? null
  }

  /** Ordered list of policy change entities, or empty array when absent. */
  get policiesChanges(): readonly PolicyChangeEntity[] {
    return (this._keyUpdatesPoliciesChangesRaw?.policies ?? []).map(
      policy => new PolicyChangeEntity(policy)
    )
  }

  // ---------------------------------------------------------------------------
  // Private
  // ---------------------------------------------------------------------------

  private get _lastPeriodRaw(): LastPeriodPayload | null {
    return this._data.report_data?.last_period_at_a_glance?.data ?? null
  }

  private get _userActivityRaw(): UserActivityPayload | null {
    return this._data.report_data?.user_activity?.data ?? null
  }

  private get _keyUpdatesTopClaimsRaw(): KeyUpdatesTopClaimsPayload | null {
    return this._data.report_data?.key_updates_top_claims_resolved?.data ?? null
  }

  private get _keyUpdatesTopDenialInsightsRaw(): KeyUpdatesTopDenialInsightsPayload | null {
    return this._data.report_data?.key_updates_top_denial_insights?.data ?? null
  }

  private get _keyUpdatesPoliciesChangesRaw(): KeyUpdatesPoliciesChangesPayload | null {
    return this._data.report_data?.key_updates_policies_changes?.data ?? null
  }

  private _parseDateParam(raw: Nullish<string>): CalendarDate | null {
    if (!raw) return null
    try {
      return dateStringToCalendarDate(raw)
    } catch {
      return null
    }
  }
}
