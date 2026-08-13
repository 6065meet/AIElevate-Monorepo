import type { Schemas } from '@/library-common-resources/schemas'
import {
  isDefined,
  isNotEmptyString
} from '@/library-common-resources/utils/predicates'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { EMPTY_VALUE_DISPLAY } from '@/service-design-system'
import { dateFormatter } from '../libs/helpers/dates'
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

  get encounter() {
    return this.data.encounter
  }

  get status() {
    return this.data.status
  }

  get summary() {
    return this.data.summary
  }

  get providerName(): string {
    if (!this.data?.provider?.firstname || !this.data?.provider?.lastname) {
      return EMPTY_VALUE_DISPLAY
    } else {
      return `${this.data.provider.firstname} ${this.data.provider.lastname}`
    }
  }

  get providerNpi(): string {
    return this.data?.provider?.npi || EMPTY_VALUE_DISPLAY
  }

  get patientId(): string | null {
    const id = this.data.patient?.id
    return isValidPatientId(id) ? id : null
  }

  get patientName(): string {
    return `${this.data.patient.firstname} ${this.data.patient.lastname}`
  }

  get payer(): string {
    return this.data.payer?.name || EMPTY_VALUE_DISPLAY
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

  isServiceDenied = (svc: Schemas.Service): boolean => {
    // A service is considered denied if it has a denied amount > 0
    return (svc?.payment?.denied_amount || 0) > 0
  }

  isServicePaid = (svc: Schemas.Service): boolean => {
    return !this.isServiceDenied(svc) && (svc.payment?.paid_amount || 0) > 0
  }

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

  get mostFrequentDenialCodes(): Record<string, number> {
    return this.servicesDenied
      .flatMap(service => this.extractDenialCodes(service.adjustments || []))
      .reduce(
        (acc, code) => {
          if (code === undefined) {
            return acc
          }
          acc[code] = (acc[code] || 0) + 1
          return acc
        },
        {} as Record<string, number>
      )
  }

  extractDenialCodes(adjustments: Schemas.Adjustment[]): string[] {
    return adjustments
      .flatMap(adjustment => [adjustment.carc_code, adjustment.rarc_code])
      .filter(code => isDefined(code) && isNotEmptyString(code))
  }

  recommendationDiff(service: Schemas.Service): AppealDataItem[] {
    if (!service.recommendation) {
      return []
    }

    const diagnosisDiffMap = new Map<string, Array<AppealDataArgument>>()

    service.diagnosis?.forEach(d => {
      if (!d?.value) {
        return
      }

      diagnosisDiffMap.set(d.value, [d, undefined])
    })

    service.recommendation.diagnosis?.forEach(d => {
      if (!d?.value) {
        return
      }

      const existing = diagnosisDiffMap.get(d.value)
      if (existing) {
        diagnosisDiffMap.set(d.value, [existing[0], d])
      } else {
        diagnosisDiffMap.set(d.value, [undefined, d])
      }
    })

    const procedureDiff = this.getAppealDiff(
      service.procedure,
      service.recommendation.procedure
    )
    const diagnosisDiffArr = Array.from(diagnosisDiffMap.values()).map(
      ([original, recommendation]) => {
        return this.getAppealDiff(original, recommendation)
      }
    )

    return [procedureDiff, ...diagnosisDiffArr]
  }

  getAppealDiff(
    original: AppealDataArgument,
    recommendation: AppealDataArgument
  ): AppealDataItem {
    const addedCondition = !original && !!recommendation
    const removedCondition = !!original && !recommendation
    const unchangedCondition =
      !!original && !!recommendation && original.value === recommendation.value

    if (addedCondition) {
      return {
        type: recommendation?.type || '',
        value: recommendation?.value,
        originalValue: null,
        description: recommendation?.description,
        changeType: 'added'
      }
    }

    if (removedCondition) {
      return {
        type: original?.type || '',
        value: null,
        originalValue: original?.value,
        description: original?.description,
        changeType: 'removed'
      }
    }

    if (unchangedCondition) {
      return {
        type: recommendation?.type || original?.type || '',
        value: original.value,
        originalValue: original.value,
        description: recommendation?.description || original?.description,
        changeType: 'none'
      }
    }

    return {
      type: recommendation?.type || original?.type || '',
      value: recommendation?.value,
      originalValue: original?.value,
      description: recommendation?.description || original?.description,
      changeType: 'modified'
    }
  }

  get has837(): boolean {
    return this.data.has837
  }

  get ediFile(): GeneratedFileItem {
    return {
      claimId: this.uniqueId,
      type: 'EDI',
      filename: `Claim_${this.id}.edi`,
      url: '',
      uploadedAt: this.data.recommendation?.created_at || 'N/A',
      x12_837: this.data.recommendation?.x12_837 || null
    }
  }

  get filesArray(): Array<FileItem> {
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
