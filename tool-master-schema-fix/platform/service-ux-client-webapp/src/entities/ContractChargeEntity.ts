import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'

/**
 * Entity class that wraps contract charge data.
 * Now uses TruePay schema directly from the backend (snake_case fields).
 * Provides public accessors to charge properties, acting as a buffer
 * between the raw schema and the front-end code to prevent breaking changes.
 */
export class ContractChargeEntity {
  private data: ContractDomain.ContractStandardCharge

  constructor(data: ContractDomain.ContractStandardCharge) {
    this.data = data
  }

  /**
   * Gets the charge ID
   */
  get id() {
    return this.data.id ?? JSON.stringify(this.data)
  }

  /**
   * Gets the code type (CPT, HCPCS, CDT, APC, etc.)
   */
  get codeType() {
    return this.data.code_type
  }

  /**
   * Gets the code value
   */
  get code() {
    return this.data.code
  }

  /**
   * Gets the methodology/negotiated algorithm
   */
  get methodology() {
    return this.data.methodology
  }

  /**
   * Gets the contracted rate value (standard_charge_dollar)
   */
  get contractedRate() {
    return this.data.standard_charge_dollar
  }

  /**
   * Gets the estimated amount value
   */
  get estimatedAmount() {
    return this.data.estimated_amount
  }

  /**
   * Gets the plan type (now an enum: PPO, HMO, EPO, POS)
   */
  get plan() {
    return this.data.plan_type
  }

  /**
   * Gets the description value
   */
  get description() {
    return this.data.description
  }

  /**
   * Gets the negotiated algorithm value (free-text, maps to standard_charge_algorithm).
   * Note: intentionally does NOT map to `methodology` (which is the enum-typed field).
   * "Negotiated Algorithm" in the UI refers to the free-text algorithm description field.
   */
  get negotiatedAlgorithm() {
    return this.standardChargeAlgorithm
  }

  /**
   * Gets the payer ID (references the internal payer store ID)
   */
  get payerId() {
    return this.data.payer_id
  }

  /**
   * Gets the payer name (from the charge's payer_name field)
   */
  get payerName() {
    return this.data.payer_name
  }

  /**
   * Returns true when the charge has incomplete payer context.
   * A charge is considered "unknown payer" when EITHER payer_id or payer_name
   * is absent — both must be present to fully identify and display the payer.
   */
  get isUnknownPayer(): boolean {
    return !this.data.payer_id || !this.data.payer_name
  }

  /**
   * Returns true when "Go to Contract" navigation is not possible.
   * Requires both a contractId to navigate to and a resolvable payer.
   */
  get isGoToContractDisabled(): boolean {
    return !this.data.contract_id || this.isUnknownPayer
  }

  /**
   * Gets the gross charge
   */
  get grossCharge() {
    return this.data.gross_charge
  }

  /**
   * Gets the discounted cash price
   */
  get discountedCash() {
    return this.data.discounted_cash
  }

  /**
   * Gets the minimum charge
   */
  get minimumCharge() {
    return this.data.minimum_charge
  }

  /**
   * Gets the maximum charge
   */
  get maximumCharge() {
    return this.data.maximum_charge
  }

  /**
   * Gets the contract ID reference
   */
  get contractId() {
    return this.data.contract_id
  }

  /**
   * Gets the contract name
   */
  get contractName() {
    return this.data.contract_name
  }

  /**
   * Gets the care setting (inpatient/outpatient/both)
   */
  get setting() {
    return this.data.setting
  }

  /**
   * Gets the standard charge percentage
   */
  get standardChargePercentage() {
    return this.data.standard_charge_percentage
  }

  /**
   * Gets the standard charge algorithm
   */
  get standardChargeAlgorithm() {
    return this.data.standard_charge_algorithm
  }

  /**
   * Gets the drug unit of measurement
   */
  get drugUnitOfMeasurement() {
    return this.data.drug_unit_of_measurement
  }

  /**
   * Gets the drug type of measurement
   */
  get drugTypeOfMeasurement() {
    return this.data.drug_type_of_measurement
  }

  /**
   * Gets the additional generic notes
   */
  get additionalGenericNotes() {
    return this.data.additional_generic_notes
  }

  /**
   * Gets the additional payer-specific notes
   */
  get additionalPayerNotes() {
    return this.data.additional_payer_notes
  }

  /**
   * Gets the modifier codes
   */
  get modifiers() {
    return this.data.modifiers
  }

  /**
   * Gets the raw data
   */
  get raw() {
    return this.data
  }
}
