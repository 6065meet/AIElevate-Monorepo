/**
 * TruePay Fixtures Generator
 *
 * Generates fixture data conforming to the TruePay ES schemas:
 * - truepayContract (contracts index)
 * - truepayPayer (payers index)
 * - contractStandardCharge (contracts_standard_charges index)
 * - contractProvision (contracts_contract_provisions index)
 * - contractModifier (contracts_modifiers index)
 */

import type { z } from 'zod'
import type { Schemas } from '../../../schemas'
import type { FixtureParams } from '../types'
import { getDefaultFixtureOptions, random, sampleSize } from '../utils'

// Enum value arrays - extracted from JSON Schema definitions
const CODE_TYPES = [
  'CPT',
  'HCPCS',
  'ICD',
  'DRG',
  'MS-DRG',
  'R-DRG',
  'S-DRG',
  'APS-DRG',
  'AP-DRG',
  'APR-DRG',
  'TRIS-DRG',
  'APC',
  'NDC',
  'HIPPS',
  'LOCAL',
  'EAPG',
  'CDT',
  'RC',
  'CDM'
] as const

const SETTINGS = ['inpatient', 'outpatient', 'both'] as const

const DRUG_MEASUREMENT_TYPES = [
  'GR',
  'ML',
  'ME',
  'UN',
  'F2',
  'GM',
  'EA'
] as const

const METHODOLOGIES = [
  'case rate',
  'fee schedule',
  'percent of total billed charges',
  'per diem',
  'other'
] as const

// Type aliases for the TruePay entities - using Schemas.validators
export type TruePayContract = z.infer<typeof Schemas.validators.truepayContract>
export type TruePayPayer = z.infer<typeof Schemas.validators.truepayPayer>
export type TruePayStandardCharge = z.infer<
  typeof Schemas.validators.contractStandardCharge
>
export type TruePayProvision = z.infer<
  typeof Schemas.validators.contractProvision
>
export type TruePayModifier = z.infer<
  typeof Schemas.validators.contractModifier
>

// Internal status type for workflow tracking
export type TruePayInternalStatus =
  | 'missingContract'
  | 'uploadInProgress'
  | 'processing'
  | 'draft'
  | 'published'

/**
 * Extended contract with internal status for API workflow
 */
export type TruePayContractWithStatus = TruePayContract & {
  _status?: TruePayInternalStatus
  _uploadUrl?: string
  createdAt?: string
  updatedAt?: string
}

/**
 * Stateful fixture system for TruePay entities.
 * Generates data conforming to the TruePay ES schemas.
 */
export class TruePayFixtures {
  private _contracts: TruePayContractWithStatus[] = []
  private _payers: TruePayPayer[] = []
  private _charges: Map<string, TruePayStandardCharge[]> = new Map()
  private _provisions: Map<string, TruePayProvision[]> = new Map()
  private _modifiers: Map<string, TruePayModifier[]> = new Map()
  private readonly seed: number
  private readonly count: number

  // Static data arrays for realistic fixtures
  private static readonly PAYER_NAMES = [
    'Aetna',
    'United Healthcare',
    'Cigna',
    'Blue Cross Blue Shield',
    'Humana',
    'Kaiser Permanente',
    'Anthem',
    'Centene',
    'Molina Healthcare',
    'WellCare',
    'Medicare',
    'Medicaid',
    'Tricare',
    'CVS Health',
    'Optum'
  ]

  private static readonly HOSPITAL_NAMES = [
    'Medicare Clinic A',
    'Sunshine Medical Center',
    'Riverside Healthcare Group',
    'Citywide Health Services',
    'Northside Medical Associates',
    'Eastside Primary Care',
    'Westwood Family Practice',
    'Coastal Health Network',
    'Valley Healthcare Partners',
    'Metropolitan Medical Group'
  ]

  private static readonly PLAN_NAMES = ['PPO', 'HMO', 'EPO', 'POS']

  private static readonly CODE_TYPES_ARRAY = CODE_TYPES

  private static readonly SETTINGS_ARRAY = SETTINGS

  private static readonly METHODOLOGIES_ARRAY = METHODOLOGIES

  private static readonly DRUG_MEASUREMENT_TYPES_ARRAY = DRUG_MEASUREMENT_TYPES

  private static readonly US_STATES = [
    'AL',
    'AK',
    'AZ',
    'AR',
    'CA',
    'CO',
    'CT',
    'DE',
    'FL',
    'GA',
    'HI',
    'ID',
    'IL',
    'IN',
    'IA',
    'KS',
    'KY',
    'LA',
    'ME',
    'MD',
    'MA',
    'MI',
    'MN',
    'MS',
    'MO',
    'MT',
    'NE',
    'NV',
    'NH',
    'NJ',
    'NM',
    'NY',
    'NC',
    'ND',
    'OH',
    'OK',
    'OR',
    'PA',
    'RI',
    'SC',
    'SD',
    'TN',
    'TX',
    'UT',
    'VT',
    'VA',
    'WA',
    'WV',
    'WI',
    'WY'
  ]

  private static readonly CHARGE_DESCRIPTIONS = [
    'Appendectomy, open',
    'MRI brain without contrast',
    'Major hip and knee joint replacement or reattachment of lower extremity without mcc',
    'Intensive care unit, per diem',
    'Behavioral health; residential (hospital residential treatment program), without room and board, per diem',
    'Observation room services',
    'Emergency department visit, moderate complexity',
    'Chest X-ray, 2 views',
    'Complete blood count (CBC)',
    'Basic metabolic panel',
    'Echocardiogram',
    'CT scan of abdomen and pelvis with contrast',
    'Physical therapy evaluation',
    'Occupational therapy evaluation',
    'Speech therapy evaluation'
  ]

  private static readonly PROVISION_DESCRIPTIONS = [
    'Standard reimbursement terms for outpatient services',
    'Emergency room visit coverage with co-pay requirements',
    'Specialist consultation with prior authorization required',
    'Laboratory services covered at 80% after deductible',
    'Diagnostic imaging services subject to network restrictions',
    'Physical therapy limited to 20 visits per calendar year',
    'Mental health services with separate deductible structure',
    'Preventive care services covered at 100%',
    'Maternity care bundled payment arrangement',
    'Surgical procedures with case rate methodology'
  ]

  private static readonly MODIFIER_TEMPLATES = [
    {
      code: '50',
      description: 'Bilateral procedure',
      rate: '150% of single procedure rate'
    },
    {
      code: '62',
      description: 'Co-surgeon',
      rate: '62.5% of single procedure rate for each co-surgeon'
    },
    {
      code: '50|62',
      description: 'Bilateral procedure with co-surgeon',
      rate: '93.75% of single procedure rate for each co-surgeon'
    },
    {
      code: '59',
      description: 'Distinct procedural service',
      rate: '100% of the amount for distinct services'
    },
    {
      code: '25',
      description: 'Significant, separately identifiable E/M service',
      rate: '100% for separate E/M services'
    }
  ]

  constructor(params?: FixtureParams) {
    const { seed, count } = getDefaultFixtureOptions(params ?? {})
    this.seed = seed
    this.count = count
  }

  /**
   * Simple seeded random number generator for deterministic fixtures
   */
  private seededRandom(index: number): number {
    const x = Math.sin(this.seed + index) * 10000
    return x - Math.floor(x)
  }

  /**
   * Pick item from array using seeded random
   */
  private pick<T>(arr: readonly T[], index: number): T {
    return arr[Math.floor(this.seededRandom(index) * arr.length)]
  }

  /**
   * Generate a UUID-like string
   */
  private generateId(prefix: string, index: number): string {
    const hash = Math.abs(
      Math.floor(this.seededRandom(index * 1000) * 0xffffffff)
    )
      .toString(16)
      .padStart(8, '0')
    return `${prefix}-${hash}-${index.toString().padStart(4, '0')}`
  }

  /**
   * Contracts API - TruePay ES structure
   */
  get contracts() {
    return {
      /**
       * Generate and return a list of contracts in TruePay ES format.
       */
      list: (params?: {
        orgIds?: string[]
        count?: number
        regenerate?: boolean
      }): TruePayContractWithStatus[] => {
        if (params?.regenerate || this._contracts.length === 0) {
          const count = params?.count ?? this.count
          const contracts: TruePayContractWithStatus[] = []

          // Generate payers first if not already done
          if (this._payers.length === 0) {
            this.payers.list({ count: 15 })
          }

          for (let i = 0; i < count; i++) {
            const hospitalName = this.pick(TruePayFixtures.HOSPITAL_NAMES, i)
            const payerName = this.pick(TruePayFixtures.PAYER_NAMES, i)
            const state = this.pick(TruePayFixtures.US_STATES, i + 100)

            // Determine status based on index
            const statusIndex = i % 5
            const status: TruePayContract['status'] =
              statusIndex < 2
                ? 'active'
                : statusIndex < 3
                  ? 'draft'
                  : statusIndex < 4
                    ? 'expired'
                    : 'inactive'

            // Determine internal status
            let internalStatus: TruePayInternalStatus
            let uploadUrl: string | undefined

            if (
              status === 'active' ||
              status === 'inactive' ||
              status === 'expired'
            ) {
              internalStatus = 'published'
            } else {
              // Draft can have various internal states
              const draftStatusIndex = i % 5
              internalStatus =
                draftStatusIndex === 0
                  ? 'missingContract'
                  : draftStatusIndex === 1
                    ? 'uploadInProgress'
                    : draftStatusIndex === 2
                      ? 'processing'
                      : draftStatusIndex === 3
                        ? 'draft'
                        : 'published'

              if (internalStatus === 'missingContract') {
                uploadUrl = `/contracts/${this.generateId('contract', i)}/upload`
              }
            }

            const now = new Date()
            const startDate = new Date(now.getFullYear() - (i % 3), i % 12, 1)
            const endDate = new Date(
              now.getFullYear() + 1 + (i % 2),
              (i + 6) % 12,
              28
            )

            const contract: TruePayContractWithStatus = {
              id: this.generateId('contract', i),
              contract_name: `${payerName} - ${hospitalName} Contract`,
              organization_ids: params?.orgIds
                ? sampleSize(
                    params.orgIds,
                    random(1, Math.min(3, params.orgIds.length))
                  )
                : [`org-${i % 10}`],
              effective_date_start: startDate.toISOString().slice(0, 10),
              effective_date_end: endDate.toISOString().slice(0, 10),
              status,
              cms: {
                hospital_name: hospitalName,
                hospital_address: [
                  `${100 + i} Healthcare Blvd`,
                  `Suite ${(i % 50) + 100}`
                ],
                hospital_location: [
                  ['Springfield', 'Riverside', 'Lakewood', 'Hillcrest'][i % 4],
                  state
                ],
                last_updated_on: now.toISOString().slice(0, 10),
                version: `v${1 + (i % 5)}.0`,
                license_information: {
                  license_number: `LIC-${state}-${10000 + i}`,
                  state
                }
              },
              _status: internalStatus,
              _uploadUrl: uploadUrl,
              createdAt: new Date(now.getTime() - i * 86400000).toISOString(),
              updatedAt: now.toISOString()
            }

            contracts.push(contract)
          }

          this._contracts = contracts
        }

        if (params?.orgIds && params.orgIds.length > 0) {
          const orgIds = params.orgIds
          this._contracts.forEach(contract => {
            contract.organization_ids = sampleSize(
              orgIds,
              random(1, Math.min(3, orgIds.length))
            )
          })
        }

        return this._contracts
      },

      byId: (id: string): TruePayContractWithStatus | undefined => {
        if (this._contracts.length === 0) {
          this.contracts.list()
        }
        return this._contracts.find(c => c.id === id)
      },

      random: (): TruePayContractWithStatus | undefined => {
        if (this._contracts.length === 0) {
          this.contracts.list()
        }
        return sampleSize(this._contracts, 1)[0]
      },

      sample: (count: number): TruePayContractWithStatus[] => {
        if (this._contracts.length === 0) {
          this.contracts.list()
        }
        return sampleSize(this._contracts, count)
      },

      filter: (
        predicate: (contract: TruePayContractWithStatus) => boolean
      ): TruePayContractWithStatus[] => {
        if (this._contracts.length === 0) {
          this.contracts.list()
        }
        return this._contracts.filter(predicate)
      },

      byOrganizationId: (orgId: string): TruePayContractWithStatus[] => {
        return this.contracts.filter(
          c => c.organization_ids?.includes(orgId) ?? false
        )
      },

      byStatus: (
        status: 'active' | 'draft' | 'expired' | 'inactive'
      ): TruePayContractWithStatus[] => {
        return this.contracts.filter(c => c.status === status)
      }
    }
  }

  /**
   * Payers API - TruePay ES structure
   */
  get payers() {
    return {
      list: (params?: {
        count?: number
        regenerate?: boolean
      }): TruePayPayer[] => {
        if (params?.regenerate || this._payers.length === 0) {
          const count = params?.count ?? Math.min(15, this.count)
          const payers: TruePayPayer[] = []

          for (let i = 0; i < count; i++) {
            const payerName =
              TruePayFixtures.PAYER_NAMES[
                i % TruePayFixtures.PAYER_NAMES.length
              ]
            payers.push({
              id: this.generateId('payer', i),
              payer_id: this.generateId('payer-ext', i),
              payer_name: payerName
            })
          }

          this._payers = payers
        }

        return this._payers
      },

      byId: (id: string): TruePayPayer | undefined => {
        if (this._payers.length === 0) {
          this.payers.list()
        }
        return this._payers.find(p => p.id === id || p.payer_id === id)
      },

      random: (): TruePayPayer | undefined => {
        if (this._payers.length === 0) {
          this.payers.list()
        }
        return sampleSize(this._payers, 1)[0]
      },

      sample: (count: number): TruePayPayer[] => {
        if (this._payers.length === 0) {
          this.payers.list()
        }
        return sampleSize(this._payers, count)
      }
    }
  }

  /**
   * Standard Charges API - TruePay ES structure
   * Generates data conforming to CMS price transparency requirements with conditional validations
   */
  get charges() {
    return {
      list: (params: {
        contractId: string
        regenerate?: boolean
      }): TruePayStandardCharge[] => {
        const { contractId, regenerate = false } = params
        const count = 500 // Always generate full set for caching

        if (regenerate || !this._charges.has(contractId)) {
          const charges: TruePayStandardCharge[] = []

          // Ensure payers exist
          if (this._payers.length === 0) {
            this.payers.list()
          }

          for (let i = 0; i < count; i++) {
            const codeType = this.pick(TruePayFixtures.CODE_TYPES_ARRAY, i)
            const setting = this.pick(TruePayFixtures.SETTINGS_ARRAY, i + 50)
            const methodology = this.pick(
              TruePayFixtures.METHODOLOGIES_ARRAY,
              i + 100
            )
            const payer = this.pick(this._payers, i + 150)
            const planName = this.pick(TruePayFixtures.PLAN_NAMES, i + 200)
            const description = this.pick(
              TruePayFixtures.CHARGE_DESCRIPTIONS,
              i
            )

            // Generate code based on type
            const code = this.generateCode(codeType as string, i)

            // Base charge amounts
            const grossCharge =
              1000 + (i % 100) * 150 + this.seededRandom(i) * 500
            const discountedCash =
              grossCharge * (0.7 + this.seededRandom(i + 1) * 0.1)

            // Payer-specific pricing
            const hasDollarCharge = i % 3 !== 2 // 2/3 have dollar charge
            const hasPercentage = i % 5 === 0 // 1/5 use percentage
            const hasAlgorithm = i % 7 === 0 // Some use algorithm

            const standardChargeDollar = hasDollarCharge
              ? grossCharge * (0.6 + this.seededRandom(i + 2) * 0.2)
              : undefined
            const standardChargePercentage = hasPercentage
              ? 55 + (i % 30)
              : undefined
            const standardChargeAlgorithm = hasAlgorithm
              ? `${codeType} base rate multiplied by relative weight`
              : undefined

            // Conditional: min/max required if dollar charge exists
            const minimumCharge = standardChargeDollar
              ? standardChargeDollar * 0.85
              : undefined
            const maximumCharge = standardChargeDollar
              ? standardChargeDollar * 1.15
              : undefined

            // Conditional: estimated amount required if percentage/algorithm without dollar
            const needsEstimate =
              (hasPercentage || hasAlgorithm) && !hasDollarCharge
            const estimatedAmount = needsEstimate
              ? grossCharge * (0.5 + this.seededRandom(i + 3) * 0.2)
              : undefined

            // Conditional: drug info required for NDC codes
            const isNdc = codeType === 'NDC'
            const drugUnitOfMeasurement = isNdc
              ? String(1 + (i % 10))
              : undefined
            const drugTypeOfMeasurement = isNdc
              ? this.pick(TruePayFixtures.DRUG_MEASUREMENT_TYPES_ARRAY, i)
              : undefined

            // Conditional: additional notes required if methodology is "other"
            const additionalPayerNotes =
              methodology === 'other'
                ? 'Custom pricing arrangement - see contract for details'
                : i % 4 === 0
                  ? 'Rate applies for standard procedures'
                  : undefined

            const charge: TruePayStandardCharge = {
              id: `charge-${contractId}-${i}`,
              contract_id: contractId,
              description,
              code_type: codeType,
              code,
              setting,
              payer_id: payer.payer_id,
              plan_name: planName,
              methodology,
              gross_charge: Math.round(grossCharge * 100) / 100,
              discounted_cash: Math.round(discountedCash * 100) / 100,
              ...(standardChargeDollar !== undefined && {
                standard_charge_dollar:
                  Math.round(standardChargeDollar * 100) / 100
              }),
              ...(standardChargePercentage !== undefined && {
                standard_charge_percentage: standardChargePercentage
              }),
              ...(standardChargeAlgorithm !== undefined && {
                standard_charge_algorithm: standardChargeAlgorithm
              }),
              ...(minimumCharge !== undefined && {
                minimum_charge: Math.round(minimumCharge * 100) / 100
              }),
              ...(maximumCharge !== undefined && {
                maximum_charge: Math.round(maximumCharge * 100) / 100
              }),
              ...(estimatedAmount !== undefined && {
                estimated_amount: Math.round(estimatedAmount * 100) / 100
              }),
              ...(drugUnitOfMeasurement !== undefined && {
                drug_unit_of_measurement: drugUnitOfMeasurement
              }),
              ...(drugTypeOfMeasurement !== undefined && {
                drug_type_of_measurement: drugTypeOfMeasurement
              }),
              ...(additionalPayerNotes !== undefined && {
                additional_payer_notes: additionalPayerNotes
              }),
              ...(i % 10 === 0 && { modifiers: ['50', '62'] })
            }

            charges.push(charge)
          }

          this._charges.set(contractId, charges)
        }

        return this._charges.get(contractId) ?? []
      },

      byId: (params: {
        contractId: string
        chargeId: string
      }): TruePayStandardCharge | undefined => {
        const charges = this.charges.list({ contractId: params.contractId })
        return charges.find(c => c.id === params.chargeId)
      },

      sample: (params: {
        contractId: string
        count: number
      }): TruePayStandardCharge[] => {
        const charges = this.charges.list({ contractId: params.contractId })
        return sampleSize(charges, params.count)
      },

      filter: (params: {
        contractId: string
        predicate: (charge: TruePayStandardCharge) => boolean
      }): TruePayStandardCharge[] => {
        const charges = this.charges.list({ contractId: params.contractId })
        return charges.filter(params.predicate)
      }
    }
  }

  /**
   * Generate a realistic billing code based on code type
   */
  private generateCode(codeType: string, index: number): string {
    switch (codeType) {
      case 'CPT':
        return String(10000 + ((index * 7) % 90000))
      case 'HCPCS':
        return `${['G', 'J', 'Q', 'S'][index % 4]}${1000 + ((index * 3) % 9000)}`
      case 'NDC':
        return `${10000 + (index % 90000)}-${1000 + (index % 9000)}-${10 + (index % 90)}`
      case 'MS-DRG':
      case 'DRG':
        return String(1 + (index % 999))
      case 'RC':
        return String(100 + (index % 900))
      case 'ICD':
        return `${['A', 'B', 'C', 'D', 'E', 'F'][index % 6]}${10 + (index % 90)}.${index % 10}`
      default:
        return `${codeType}-${1000 + (index % 9000)}`
    }
  }

  /**
   * Provisions API - TruePay ES structure
   */
  get provisions() {
    return {
      list: (params: {
        contractId: string
        count?: number
        regenerate?: boolean
      }): TruePayProvision[] => {
        const { contractId, count = 100, regenerate = false } = params

        if (regenerate || !this._provisions.has(contractId)) {
          const provisions: TruePayProvision[] = []

          // Ensure payers exist
          if (this._payers.length === 0) {
            this.payers.list()
          }

          for (let i = 0; i < count; i++) {
            const payer = this.pick(this._payers, i)
            const planName = this.pick(TruePayFixtures.PLAN_NAMES, i + 50)
            const description = this.pick(
              TruePayFixtures.PROVISION_DESCRIPTIONS,
              i
            )

            const provision: TruePayProvision = {
              id: `provision-${contractId}-${i}`,
              contract_id: contractId,
              payer_id: payer.payer_id,
              plan_name: planName,
              description
            }

            provisions.push(provision)
          }

          this._provisions.set(contractId, provisions)
        }

        return this._provisions.get(contractId) ?? []
      },

      byId: (params: {
        contractId: string
        provisionId: string
      }): TruePayProvision | undefined => {
        const provisions = this.provisions.list({
          contractId: params.contractId
        })
        return provisions.find(p => p.id === params.provisionId)
      },

      sample: (params: {
        contractId: string
        count: number
      }): TruePayProvision[] => {
        const provisions = this.provisions.list({
          contractId: params.contractId
        })
        return sampleSize(provisions, params.count)
      },

      filter: (params: {
        contractId: string
        predicate: (provision: TruePayProvision) => boolean
      }): TruePayProvision[] => {
        const provisions = this.provisions.list({
          contractId: params.contractId
        })
        return provisions.filter(params.predicate)
      }
    }
  }

  /**
   * Modifiers API - TruePay ES structure
   */
  get modifiers() {
    return {
      list: (params: {
        contractId: string
        count?: number
        regenerate?: boolean
      }): TruePayModifier[] => {
        const { contractId, count = 75, regenerate = false } = params

        if (regenerate || !this._modifiers.has(contractId)) {
          const modifiers: TruePayModifier[] = []

          // Ensure payers exist
          if (this._payers.length === 0) {
            this.payers.list()
          }

          let modifierIndex = 0
          outerLoop: for (const template of TruePayFixtures.MODIFIER_TEMPLATES) {
            for (const payer of this._payers.slice(0, 7)) {
              for (const planName of TruePayFixtures.PLAN_NAMES) {
                if (modifierIndex >= count) {
                  break outerLoop
                }

                const modifier: TruePayModifier = {
                  id: `modifier-${contractId}-${modifierIndex}`,
                  contract_id: contractId,
                  modifier_code: template.code,
                  modifier_description: template.description,
                  license_number: template.code.includes('|')
                    ? template.code
                    : undefined,
                  payer_id: payer.payer_id,
                  plan_name: planName,
                  payer_modifier_description: `${template.rate} for ${planName} plan`
                }

                modifiers.push(modifier)
                modifierIndex++
              }
            }
          }

          this._modifiers.set(contractId, modifiers)
        }

        return this._modifiers.get(contractId) ?? []
      },

      byId: (params: {
        contractId: string
        modifierId: string
      }): TruePayModifier | undefined => {
        const modifiers = this.modifiers.list({ contractId: params.contractId })
        return modifiers.find(m => m.id === params.modifierId)
      },

      sample: (params: {
        contractId: string
        count: number
      }): TruePayModifier[] => {
        const modifiers = this.modifiers.list({ contractId: params.contractId })
        return sampleSize(modifiers, params.count)
      },

      filter: (params: {
        contractId: string
        predicate: (modifier: TruePayModifier) => boolean
      }): TruePayModifier[] => {
        const modifiers = this.modifiers.list({ contractId: params.contractId })
        return modifiers.filter(params.predicate)
      }
    }
  }

  /**
   * Get the contract template text.
   */
  get template() {
    return 'This a dummy contract template text.'
  }

  /**
   * Reset all cached data.
   */
  reset(): void {
    this._contracts = []
    this._payers = []
    this._charges.clear()
    this._provisions.clear()
    this._modifiers.clear()
  }

  /**
   * Get all generated data.
   */
  getAllData(): {
    contracts: TruePayContractWithStatus[]
    payers: TruePayPayer[]
    charges: Map<string, TruePayStandardCharge[]>
    provisions: Map<string, TruePayProvision[]>
    modifiers: Map<string, TruePayModifier[]>
  } {
    return {
      contracts: this._contracts,
      payers: this._payers,
      charges: this._charges,
      provisions: this._provisions,
      modifiers: this._modifiers
    }
  }
}

/**
 * Create a new stateful TruePay fixtures instance.
 * Generates data conforming to TruePay ES schemas.
 *
 * @example
 * ```ts
 * const fixtures = createTruePayFixtures({ seed: 1 })
 *
 * // Generate contracts (TruePay ES format)
 * const contracts = fixtures.contracts.list({ orgIds: ['org1', 'org2'] })
 *
 * // Get payers (TruePay ES format)
 * const payers = fixtures.payers.list()
 *
 * // Get charges for a contract
 * const charges = fixtures.charges.list({ contractId: 'contract-123' })
 * ```
 */
export function createTruePayFixtures(params?: FixtureParams): TruePayFixtures {
  return new TruePayFixtures(params)
}
