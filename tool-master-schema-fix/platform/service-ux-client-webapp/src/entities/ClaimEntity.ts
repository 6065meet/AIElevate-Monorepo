import type { Schemas } from '@/library-common-resources/schemas'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import {
  isServiceDenied as isServiceDenied_,
  isServicePaid as isServicePaid_
} from '@/library-common-resources/validators/domains/Common/entities/serviceStatus'
import { dateFormatter, isoStringToDateOrNull } from '../libs/helpers/dates'
import { buildAppealComparisonItems, getAppealDiff } from './appealComparison'
import type {
  AppealDataArgument,
  AppealDataItem,
  FileItem,
  GeneratedFileItem
} from './types'
import { isValidPatientId } from './utils'

export type ServiceStatus = 'denied' | 'paid' | 'adjusted'

export type ServiceStatusTranslationKey =
  | 'common.labels.denied'
  | 'common.labels.paid'
  | 'common.labels.adjusted'

const SERVICE_STATUS_TRANSLATION_KEY: Record<
  ServiceStatus,
  ServiceStatusTranslationKey
> = {
  denied: 'common.labels.denied',
  paid: 'common.labels.paid',
  adjusted: 'common.labels.adjusted'
}

/**
 * Encapsulate claim data and logic.
 * It allows having a single source of truth for claim-related operations and display.
 */
export class ClaimEntity {
  private data: ClaimDomain.ClaimDetail
  private _uniqueId: string

  constructor(data: ClaimDomain.ClaimDetail, uniqueId: string) {
    this.data = data
    this._uniqueId = uniqueId
  }

  get uniqueId() {
    return this._uniqueId
  }
  get id() {
    return this.data.id
  }

  get orgId() {
    return this.data.organization_id
  }

  /**
   * Contract id from the pre-computed `contract_id` field on the claim document.
   * Null when missing/empty so the UI can render the empty state. Shares the
   * claims-list derivation so detail and list agree.
   */
  get contractId(): string | null {
    return (
      ClaimsV2Domain.computedFields.resolveClaimContractId(this.data) ?? null
    )
  }

  /**
   * Displayed appeal status, normalized (defaults to 'created' when absent or
   * unrecognized). Shares the claims-list derivation so the detail page agrees
   * with the claims grid's status.
   */
  get appealStatus(): ClaimsV2Domain.ClaimsV2AppealStatus {
    return ClaimsV2Domain.computedFields.resolveClaimAppealStatus(this.data)
  }

  /**
   * Appeal deadline from the pre-computed `appeal_deadline` field, parsed to a
   * Date. Null when missing/empty or unparseable. Shares the claims-list
   * derivation of the underlying value.
   */
  get appealDeadline(): Date | null {
    return isoStringToDateOrNull(
      ClaimsV2Domain.computedFields.resolveClaimAppealDeadline(this.data)
    )
  }

  /**
   * Denied service-line count, from the pre-computed field or counted from
   * services. Shares the claims-list derivation.
   */
  get deniedServicesCount(): number {
    return ClaimsV2Domain.computedFields.resolveClaimDeniedServicesCount(
      this.data
    )
  }

  /**
   * Total service-line count, from the pre-computed field or the services array.
   * Shares the claims-list derivation.
   */
  get servicesCount(): number {
    return ClaimsV2Domain.computedFields.resolveClaimServicesCount(this.data)
  }

  /**
   * Latest adjudication time (the claims-list "Last Updated" value), parsed to a
   * Date. Null when absent or unparseable. Sourced from `updated_at`.
   */
  get lastUpdated(): Date | null {
    return isoStringToDateOrNull(this.data.updated_at)
  }

  get encounter() {
    return this.data.encounter
  }

  get status() {
    return this.data.status
  }

  get summary() {
    return this.data.summary
  }

  /** Full provider name, or null when either name part is missing. Display
   * fallback (e.g. "—") is the component's concern, not the entity's. */
  get providerName(): string | null {
    const { firstname, lastname } = this.data?.provider ?? {}
    if (!firstname || !lastname) {
      return null
    }

    return `${firstname} ${lastname}`
  }

  /** Provider NPI, or null when absent. */
  get providerNpi(): string | null {
    return this.data?.provider?.npi || null
  }

  get patientId(): string | null {
    const id = this.data.patient?.id
    return isValidPatientId(id) ? id : null
  }

  get patientName(): string {
    return `${this.data.patient.firstname} ${this.data.patient.lastname}`
  }

  /** Payer name, or null when unavailable. Display fallback is the component's
   * concern, not the entity's. */
  get payerName(): string | null {
    const name = this.data.payer?.name?.trim()
    return name ? name : null
  }

  get sourceModifiedAt(): string | undefined {
    return this.data.source_modified_at
  }

  get lastUpdatedDisplay(): string {
    return dateFormatter(this.data.source_modified_at).display()
  }

  get checkinDisplay(): string {
    return dateFormatter(this.data.encounter.checkin).displayDateTime()
  }

  get checkoutDisplay(): string {
    return dateFormatter(this.data.encounter.checkout).displayDateTime()
  }

  get totals(): Schemas.PaymentBreakdown {
    return {
      billed_amount: this.billedAmount,
      allowed_amount: this.allowedAmount,
      paid_amount: this.paidAmount,
      denied_amount: this.deniedAmount,
      potential_amount: this.potentialAmount
    }
  }

  get billedAmount(): number | undefined {
    return this._getPaymentAmount('billed_amount')
  }

  get paidAmount(): number | undefined {
    return this._getPaymentAmount('paid_amount')
  }

  get allowedAmount(): number | undefined {
    return this._getPaymentAmount('allowed_amount')
  }

  get deniedAmount(): number | undefined {
    return this._getPaymentAmount('denied_amount')
  }

  get potentialAmount(): number | undefined {
    return this._getPaymentAmount('potential_amount')
  }

  get services(): Array<Schemas.Service> {
    return this.data.services || []
  }

  isServiceDenied = (svc: Schemas.Service): boolean => isServiceDenied_(svc)

  isServicePaid = (svc: Schemas.Service): boolean => isServicePaid_(svc)

  isServiceAdjusted = (svc: Schemas.Service): boolean => {
    return !this.isServiceDenied(svc) && !this.isServicePaid(svc)
  }

  getServiceStatus = (svc: Schemas.Service): ServiceStatus => {
    if (this.isServiceDenied(svc)) return 'denied'
    if (this.isServicePaid(svc)) return 'paid'
    return 'adjusted'
  }

  getServiceStatusKey = (svc: Schemas.Service): ServiceStatusTranslationKey => {
    return SERVICE_STATUS_TRANSLATION_KEY[this.getServiceStatus(svc)]
  }

  /**
   * Aggregated denial-code items (code + count + description) for this claim,
   * pre-aggregated at ingest (paid services suppressed, '(unknown)' sentinel
   * applied) and stored on the claim document as the canonical `denial_code_items`
   * field. Read directly — no read-time aggregation — so it matches the
   * denial-codes filter, which the pipeline backs with the same stored
   * `denial_code_items.code` subfield.
   */
  get denialCodeItems(): CommonDomain.DenialCodeItem[] {
    return this.data.denial_code_items ?? []
  }

  /**
   * Return the percentage confidence score of the claim.
   */
  get confidenceScore(): number {
    return Math.round((this.data.recommendation?.confidence_score || 0) * 100)
  }

  get recommendationMarkdown(): string {
    return this.data.recommendation?.summary || ''
  }

  get recommendationSummary(): string {
    return this.data.recommendation?.summary || ''
  }

  get recommendationInstructions(): string {
    return this.data.recommendation?.analysis?.instructions || ''
  }

  get recommendationRationale(): string {
    return this.data.recommendation?.analysis?.rationale || ''
  }

  get servicesDenied(): Array<Schemas.Service> {
    return (
      this.data.services?.filter(service => {
        return this.isServiceDenied(service)
      }) || []
    )
  }

  get isDenied(): boolean {
    return this.servicesDenied.length > 0
  }

  recommendationDiff(service: Schemas.Service): AppealDataItem[] {
    return buildAppealComparisonItems(service)
  }

  getAppealDiff(
    original: AppealDataArgument,
    recommendation: AppealDataArgument
  ): AppealDataItem {
    return getAppealDiff(original, recommendation)
  }

  get has837(): boolean {
    return this.data.has837
  }

  get ediFile(): GeneratedFileItem {
    return {
      claimId: this.uniqueId,
      type: 'EDI',
      name: `Claim_${this.id}.edi`,
      filename: `Claim_${this.id}.edi`,
      url: '',
      dateUploaded: this.data.recommendation?.created_at || 'N/A',
      uploadedAt: this.data.recommendation?.created_at || 'N/A',
      content: this.data.recommendation?.x12_837 || null,
      x12_837: this.data.recommendation?.x12_837 || null
    }
  }

  get filesArray(): Array<FileItem> {
    if (this.data.files?.length) {
      return this.data.files.map(file => ({
        ...file,
        // Assertion required: ClaimDomain types file.type as a plain string,
        // while FileItem uses the ClaimsV2 file-type union. The API only emits
        // values from that union; validating here would change runtime behavior.
        type: file.type as FileItem['type'],
        filename: file.name,
        uploadedAt: file.dateUploaded
      }))
    }

    if (this.has837) {
      return [this.ediFile]
    }

    return []
  }

  isUnsolvable(): boolean {
    return this.data.status === 'unsolvable'
  }

  sumAdjustedAmounts(service: Schemas.Service): number | undefined {
    if (!this.isServiceAdjusted(service)) {
      return undefined
    }
    return (
      service.adjustments?.reduce((acc, adj) => {
        return acc + (adj.amount || 0)
      }, 0) || 0
    )
  }

  /**
   * PRIVATE
   */

  private _getPaymentAmount(
    field: keyof Schemas.PaymentBreakdown
  ): number | undefined {
    return this.data.services?.reduce((acc: number | undefined, service) => {
      const amount = service.payment[field]
      if (amount === undefined) {
        return acc
      }
      return (acc || 0) + amount
    }, undefined)
  }

  /**
   * STATIC
   */
}
