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
   * Helper method to find a value in the values array by label
   */
  private findValueByLabel(labelMatch: string): string | null | undefined {
    const value = this.data.values.find(v =>
      v.label.toLowerCase().includes(labelMatch.toLowerCase())
    )
    return value?.value
  }

  /**
   * Helper method to find a numeric value in the values array by label
   */
  private findNumericValueByLabel(
    labelMatch: string
  ): number | null | undefined {
    const value = this.findValueByLabel(labelMatch)
    if (value === null || value === undefined) return value
    const parsed = parseFloat(value)
    return Number.isNaN(parsed) ? undefined : parsed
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
  get codeType() {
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
  get amountUnit() {
    return this.data.amountUnit
  }

  /**
   * Gets the contracted rate value (from "Standard Charge" in values array)
   */
  get contractedRate() {
    return this.findNumericValueByLabel('standard charge')
  }

  /**
   * Gets the estimated amount value (from "Estimated Amount" in values array)
   */
  get estimatedAmount() {
    return this.findNumericValueByLabel('estimated amount')
  }

  /**
   * Gets the plan value (from "Plan" in values array)
   */
  get plan() {
    return this.findValueByLabel('plan')
  }

  /**
   * Gets the description value (from "Description" in values array)
   */
  get description() {
    return this.findValueByLabel('description')
  }

  /**
   * Gets the negotiated algorithm value (from "Methodology" in values array)
   */
  get negotiatedAlgorithm() {
    return this.findValueByLabel('methodology')
  }

  /**
   * Gets the errors array if any
   */
  get errors() {
    return this.data.errors
  }

  /**
   * Gets the raw data
   */
  get raw(): ContractDomain.ContractCharge {
    return this.data
  }
}
