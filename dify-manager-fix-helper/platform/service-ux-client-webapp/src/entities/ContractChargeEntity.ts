import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'

/**
 * Entity class that wraps contract charge data.
 * Provides public accessors to charge properties, acting as a buffer
 * between the raw schema and the front-end code to prevent breaking changes.
 */
export class ContractChargeEntity {
  private data: ContractDomain.ContractCharge

  constructor(data: ContractDomain.ContractCharge) {
    this.data = data
  }

  /**
   * Gets the charge ID
   */
  get id(): string {
    return this.data.id
  }

  /**
   * Gets the code type (CPT, HCPCS, CDT, APC)
   */
  get codeType(): ContractDomain.CodeTypeEnum {
    return this.data.codeType
  }

  /**
   * Gets the code value
   */
  get code(): string {
    return this.data.code
  }

  /**
   * Gets the amount unit (dollar or percentage)
   */
  get amountUnit(): ContractDomain.AmountUnitEnum {
    return this.data.amountUnit
  }

  /**
   * Gets the contracted rate value
   */
  get contractedRate(): number {
    return Number.parseFloat(this._getValue('Contracted Rate')) || 0
  }

  /**
   * Gets the estimated amount value
   */
  get estimatedAmount(): number {
    return Number.parseFloat(this._getValue('Estimated Amount')) || 0
  }

  /**
   * Gets the plan value
   */
  get plan(): string {
    return this._getValue('Plan')
  }

  /**
   * Gets the description value
   */
  get description(): string {
    return this._getValue('Description')
  }

  /**
   * Gets the negotiated algorithm value
   */
  get negotiatedAlgorithm(): string {
    return this._getValue('Negotiated Algorithm')
  }

  /**
   * Gets the errors array if any
   */
  get errors(): ContractDomain.ChargeError[] | undefined {
    return this.data.errors
  }

  /**
   * Gets the raw data
   */
  get raw(): ContractDomain.ContractCharge {
    return this.data
  }

  /**
   * Private helper to extract value by label from the values array
   */
  private _getValue(label: string): string {
    const value = this.data.values.find(v => v.label === label)
    return value?.value ?? '--'
  }
}
