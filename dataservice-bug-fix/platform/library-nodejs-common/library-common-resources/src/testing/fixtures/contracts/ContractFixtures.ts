import { zocker } from 'zocker'
import { ContractDomain } from '../../../validators/domains/Contract'
import {
  ISODateStringSchema,
  ISODateTimeStringSchema
} from '../../../validators/utils/dates'
import type { FixtureParams } from '../types'
import { getDefaultFixtureOptions, random, sampleSize } from '../utils'

/**
 * Stateful fixture system for contracts with generated data storage.
 */
export class ContractFixtures {
  private _contracts: ContractDomain.Contract[] = []
  private _payers: ContractDomain.Payer[] = []
  private _charges: Map<string, ContractDomain.ContractCharge[]> = new Map()
  private _provisions: Map<string, ContractDomain.ContractProvision[]> =
    new Map()
  private _modifiers: Map<string, ContractDomain.ContractModifier[]> = new Map()
  private readonly seed: number
  private readonly count: number

  constructor(params?: FixtureParams) {
    const { seed, count } = getDefaultFixtureOptions(params ?? {})
    this.seed = seed
    this.count = count
  }

  /**
   * Contracts API
   */
  get contracts() {
    return {
      /**
       * Generate and return a list of contracts.
       * If already generated, returns cached contracts.
       */
      list: (params?: {
        orgIds?: string[]
        count?: number
        regenerate?: boolean
      }): ContractDomain.Contract[] => {
        if (params?.regenerate || this._contracts.length === 0) {
          const count = params?.count ?? this.count

          // Common insurance payer names for more realistic test data
          const payerNames = [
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

          const providerNames = [
            'Medicare Clinic A',
            'Medicare Clinic B',
            'Sunshine Medical Center',
            'Riverside Healthcare Group',
            'Citywide Health Services',
            'Northside Medical Associates',
            'Eastside Primary Care',
            'Westwood Family Practice',
            'Coastal Health Network',
            'Valley Healthcare Partners',
            'Metropolitan Medical Group',
            'Community Health Alliance',
            'Regional Care Center',
            'Summit Healthcare Providers',
            'Heritage Medical Practice'
          ]

          const contracts = zocker(ContractDomain.validators.ContractSchema)
            .supply(ISODateTimeStringSchema, () => new Date().toISOString())
            .supply(ISODateStringSchema, () =>
              new Date().toISOString().slice(0, 10)
            )
            .setSeed(this.seed)
            .generateMany(count)

          // Assign realistic payer and provider names
          contracts.forEach((contract, index) => {
            contract.payer = payerNames[index % payerNames.length]
            contract.provider = providerNames[index % providerNames.length]

            // Make data more realistic based on _status
            // 1) _uploadUrl should only show on "missingContract" status
            // 2) If upload is NOT required (not missingContract), then it should have data (not processing)

            // Distribute internal statuses realistically
            const internalStatuses: ContractDomain.ContractInternalStatusEnum[] =
              [
                'missingContract', // ~10% - needs upload
                'uploadInProgress', // ~5% - currently uploading
                'processing', // ~5% - just uploaded, being processed
                'draft', // ~40% - processed and editable
                'published' // ~40% - finalized and in use
              ]
            const statusWeights = [1, 1, 1, 4, 4] // Proportional distribution
            const weightedIndex = Math.floor(
              (index * 11) % statusWeights.reduce((a, b) => a + b, 0)
            )

            let cumulativeWeight = 0
            let selectedStatus: ContractDomain.ContractInternalStatusEnum =
              'draft'
            for (let i = 0; i < internalStatuses.length; i++) {
              cumulativeWeight += statusWeights[i]
              if (weightedIndex < cumulativeWeight) {
                selectedStatus = internalStatuses[i]
                break
              }
            }

            // Adjust _status based on public status
            // If status is 'active' or 'inactive', contract must be published (can't require upload)
            // If status is 'draft', it can have various internal states
            if (
              contract.status === 'active' ||
              contract.status === 'inactive' ||
              contract.status === 'expired'
            ) {
              // Active/inactive/expired contracts must be published - no upload needed
              contract._status = 'published'
              contract._uploadUrl = undefined
            } else if (contract.status === 'draft') {
              // Draft contracts can have any internal status
              contract._status = selectedStatus

              // Only include _uploadUrl if internal status is missingContract
              if (contract._status === 'missingContract') {
                contract._uploadUrl = `/contracts/${contract.id}/upload`
              } else {
                contract._uploadUrl = undefined
              }
            }
          })

          if (params?.orgIds && params.orgIds.length > 0) {
            const orgIds = params.orgIds
            contracts.forEach(contract => {
              contract.organizationIds = sampleSize(
                orgIds,
                random(1, Math.min(3, orgIds.length))
              )
            })
          }

          this._contracts = contracts
        }

        return this._contracts
      },

      /**
       * Get a contract by ID from the generated list.
       * Generates contracts if not already generated.
       */
      byId: (id: string): ContractDomain.Contract | undefined => {
        if (this._contracts.length === 0) {
          this.contracts.list()
        }
        return this._contracts.find(c => c.id === id)
      },

      /**
       * Get a random contract from the generated list.
       */
      random: (): ContractDomain.Contract | undefined => {
        if (this._contracts.length === 0) {
          this.contracts.list()
        }
        return sampleSize(this._contracts, 1)[0]
      },

      /**
       * Get multiple random contracts from the generated list.
       */
      sample: (count: number): ContractDomain.Contract[] => {
        if (this._contracts.length === 0) {
          this.contracts.list()
        }
        return sampleSize(this._contracts, count)
      },

      /**
       * Filter contracts by criteria.
       */
      filter: (
        predicate: (contract: ContractDomain.Contract) => boolean
      ): ContractDomain.Contract[] => {
        if (this._contracts.length === 0) {
          this.contracts.list()
        }
        return this._contracts.filter(predicate)
      },

      /**
       * Get contracts by organization ID.
       */
      byOrganizationId: (orgId: string): ContractDomain.Contract[] => {
        return this.contracts.filter(c => c.organizationIds?.includes(orgId))
      },

      /**
       * Get contracts by status.
       */
      byStatus: (
        status: 'active' | 'draft' | 'expired' | 'inactive'
      ): ContractDomain.Contract[] => {
        return this.contracts.filter(c => c.status === status)
      }
    }
  }

  /**
   * Payers API
   */
  get payers() {
    return {
      /**
       * Generate and return a list of payers.
       * If already generated, returns cached payers.
       */
      list: (params?: {
        count?: number
        regenerate?: boolean
      }): ContractDomain.Payer[] => {
        if (params?.regenerate || this._payers.length === 0) {
          const count = params?.count ?? this.count
          const payers = zocker(ContractDomain.validators.PayerSchema)
            .setSeed(this.seed)
            .generateMany(count)

          this._payers = payers
        }

        return this._payers
      },

      /**
       * Get a payer by ID from the generated list.
       * Generates payers if not already generated.
       */
      byId: (id: string): ContractDomain.Payer | undefined => {
        if (this._payers.length === 0) {
          this.payers.list()
        }
        return this._payers.find(p => p.id === id)
      },

      /**
       * Get a random payer from the generated list.
       */
      random: (): ContractDomain.Payer | undefined => {
        if (this._payers.length === 0) {
          this.payers.list()
        }
        return sampleSize(this._payers, 1)[0]
      },

      /**
       * Get multiple random payers from the generated list.
       */
      sample: (count: number): ContractDomain.Payer[] => {
        if (this._payers.length === 0) {
          this.payers.list()
        }
        return sampleSize(this._payers, count)
      },

      /**
       * Filter payers by criteria.
       */
      filter: (
        predicate: (payer: ContractDomain.Payer) => boolean
      ): ContractDomain.Payer[] => {
        if (this._payers.length === 0) {
          this.payers.list()
        }
        return this._payers.filter(predicate)
      },

      /**
       * Get payer by name.
       */
      byName: (name: string): ContractDomain.Payer | undefined => {
        return this.payers.filter(p => p.name === name)[0]
      }
    }
  }

  /**
   * Charges API
   */
  get charges() {
    return {
      /**
       * Generate and return a list of charges for a specific contract.
       * If already generated for this contract, returns cached charges.
       */
      list: (params: {
        contractId: string
        count?: number
        regenerate?: boolean
      }): ContractDomain.ContractCharge[] => {
        const { contractId, count = 500, regenerate = false } = params

        if (regenerate || !this._charges.has(contractId)) {
          // Dynamically get all possible code types from the Zod enum schema
          const codeTypes = ContractDomain.validators.CodeTypeEnumSchema.options
          const codes = ['470', '175869', '123', '456', '789', 'G0008', 'D0120']
          const plans = ['PPO', 'HMO', 'EPO', 'POS']
          const descriptions = [
            'Lorem ipsum dolor sit amet consectetur',
            'The adjusted base rate calculation',
            'https://www.cms.gov/medicare/payment',
            'Standard charge for procedure',
            '--'
          ]
          const algorithms = [
            'MS-DRG',
            'https://www.cms.gov/...',
            'The adjusted base...',
            '--'
          ]

          const charges: ContractDomain.ContractCharge[] = []

          for (let i = 0; i < count; i++) {
            const codeType = codeTypes[i % codeTypes.length]
            const code = codes[i % codes.length]
            const isPercent = i % 7 === 0
            const amountUnit: ContractDomain.AmountUnitEnum = isPercent
              ? 'percentage'
              : 'dollar'

            const contractedRate = 20000.0 + (i % 100) * 100
            const estimatedAmount = isPercent
              ? 23145.98 + (i % 50) * 10
              : 22243.34 + (i % 50) * 10

            charges.push({
              id: `charge-${contractId}-${i}`,
              amountUnit,
              codeType,
              code,
              values: [
                {
                  label: 'Contracted Rate',
                  value: contractedRate.toString(),
                  valueType: 'amount'
                },
                {
                  label: 'Estimated Amount',
                  value: estimatedAmount.toString(),
                  valueType: 'amount'
                },
                {
                  label: 'Plan',
                  value: plans[i % plans.length],
                  valueType: 'string'
                },
                {
                  label: 'Description',
                  value: descriptions[i % descriptions.length],
                  valueType: 'string'
                },
                {
                  label: 'Negotiated Algorithm',
                  value: algorithms[i % algorithms.length],
                  valueType: 'string'
                }
              ]
            })
          }

          this._charges.set(contractId, charges)
        }

        return this._charges.get(contractId) ?? []
      },

      /**
       * Get a charge by ID from a contract's charges.
       */
      byId: (params: {
        contractId: string
        chargeId: string
      }): ContractDomain.ContractCharge | undefined => {
        const charges = this.charges.list({ contractId: params.contractId })
        return charges.find(c => c.id === params.chargeId)
      },

      /**
       * Get random charges from a contract.
       */
      sample: (params: {
        contractId: string
        count: number
      }): ContractDomain.ContractCharge[] => {
        const charges = this.charges.list({ contractId: params.contractId })
        return sampleSize(charges, params.count)
      },

      /**
       * Filter charges by criteria.
       */
      filter: (params: {
        contractId: string
        predicate: (charge: ContractDomain.ContractCharge) => boolean
      }): ContractDomain.ContractCharge[] => {
        const charges = this.charges.list({ contractId: params.contractId })
        return charges.filter(params.predicate)
      }
    }
  }

  /**
   * Provisions API
   */
  get provisions() {
    return {
      /**
       * Generate and return a list of provisions for a specific contract.
       * If already generated for this contract, returns cached provisions.
       */
      list: (params: {
        contractId: string
        count?: number
        regenerate?: boolean
      }): ContractDomain.ContractProvision[] => {
        const { contractId, count = 100, regenerate = false } = params

        if (regenerate || !this._provisions.has(contractId)) {
          const plans: ContractDomain.PlanTypeEnum[] = [
            'PPO',
            'HMO',
            'EPO',
            'POS'
          ]
          const descriptions = [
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

          const provisions: ContractDomain.ContractProvision[] = []

          // Get the contract to use its payer
          const contract = this.contracts.byId(contractId)
          const payer = contract?.payer ?? 'Unknown Payer'

          for (let i = 0; i < count; i++) {
            provisions.push({
              id: `provision-${contractId}-${i}`,
              payer,
              plan: plans[i % plans.length],
              description: descriptions[i % descriptions.length]
            })
          }

          this._provisions.set(contractId, provisions)
        }

        return this._provisions.get(contractId) ?? []
      },

      /**
       * Get a provision by ID from a contract's provisions.
       */
      byId: (params: {
        contractId: string
        provisionId: string
      }): ContractDomain.ContractProvision | undefined => {
        const provisions = this.provisions.list({
          contractId: params.contractId
        })
        return provisions.find(p => p.id === params.provisionId)
      },

      /**
       * Get random provisions from a contract.
       */
      sample: (params: {
        contractId: string
        count: number
      }): ContractDomain.ContractProvision[] => {
        const provisions = this.provisions.list({
          contractId: params.contractId
        })
        return sampleSize(provisions, params.count)
      },

      /**
       * Filter provisions by criteria.
       */
      filter: (params: {
        contractId: string
        predicate: (provision: ContractDomain.ContractProvision) => boolean
      }): ContractDomain.ContractProvision[] => {
        const provisions = this.provisions.list({
          contractId: params.contractId
        })
        return provisions.filter(params.predicate)
      }
    }
  }

  /**
   * Modifiers API
   */
  get modifiers() {
    return {
      /**
       * Generate and return a list of modifiers for a specific contract.
       * If already generated for this contract, returns cached modifiers.
       */
      list: (params: {
        contractId: string
        count?: number
        regenerate?: boolean
      }): ContractDomain.ContractModifier[] => {
        const { contractId, count = 75, regenerate = false } = params

        if (regenerate || !this._modifiers.has(contractId)) {
          const plans: ContractDomain.PlanTypeEnum[] = [
            'PPO',
            'HMO',
            'EPO',
            'POS'
          ]
          const payers = [
            'Platform Health Insurance',
            'Region Health Insurance',
            'Aetna',
            'United Healthcare',
            'Blue Cross Blue Shield',
            'Cigna',
            'Humana'
          ]

          // Realistic modifier data based on medical billing standards
          const modifierTemplates = [
            {
              modifier:
                'Major hip and knee joint replacement or reattachment of lower extremity without mcc',
              licenseNumber: '50',
              reimbursementRates: {
                PPO: '93.75%',
                HMO: '87%',
                EPO: '90%',
                POS: '88.5%'
              },
              descriptionTemplate:
                '{rate} of the amount for the item or service to which this combination of modifiers is appended'
            },
            {
              modifier: 'Co-surgeon',
              licenseNumber: '62',
              reimbursementRates: {
                PPO: '93.75%',
                HMO: '87%',
                EPO: '91%',
                POS: '89%'
              },
              descriptionTemplate:
                '{rate} of the amount for the item or service to which this combination of modifiers is appended for each co-surgeon'
            },
            {
              modifier: 'Bilateral procedure with co-surgeon',
              licenseNumber: '50 | 62',
              reimbursementRates: {
                PPO: '93.75%',
                HMO: '93.75%',
                EPO: '92%',
                POS: '90.5%'
              },
              descriptionTemplate:
                '{rate} of the amount for the item or service to which this combination of modifiers is appended for each co-surgeon'
            }
          ]

          const modifiers: ContractDomain.ContractModifier[] = []

          // Generate modifiers based on templates, respecting the count parameter
          let modifierIndex = 0
          outerLoop: for (const template of modifierTemplates) {
            for (const payer of payers) {
              for (const plan of plans) {
                if (modifierIndex >= count) {
                  break outerLoop
                }

                const rate =
                  template.reimbursementRates[
                    plan as keyof typeof template.reimbursementRates
                  ]
                modifiers.push({
                  id: `modifier-${contractId}-${modifierIndex}`,
                  modifier: template.modifier,
                  licenseNumber: template.licenseNumber,
                  payer,
                  plan,
                  description: template.descriptionTemplate.replace(
                    '{rate}',
                    rate
                  )
                })
                modifierIndex++
              }
            }
          }

          this._modifiers.set(contractId, modifiers)
        }

        return this._modifiers.get(contractId) ?? []
      },

      /**
       * Get a modifier by ID from a contract's modifiers.
       */
      byId: (params: {
        contractId: string
        modifierId: string
      }): ContractDomain.ContractModifier | undefined => {
        const modifiers = this.modifiers.list({
          contractId: params.contractId
        })
        return modifiers.find(m => m.id === params.modifierId)
      },

      /**
       * Get random modifiers from a contract.
       */
      sample: (params: {
        contractId: string
        count: number
      }): ContractDomain.ContractModifier[] => {
        const modifiers = this.modifiers.list({
          contractId: params.contractId
        })
        return sampleSize(modifiers, params.count)
      },

      /**
       * Filter modifiers by criteria.
       */
      filter: (params: {
        contractId: string
        predicate: (modifier: ContractDomain.ContractModifier) => boolean
      }): ContractDomain.ContractModifier[] => {
        const modifiers = this.modifiers.list({
          contractId: params.contractId
        })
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
    contracts: ContractDomain.Contract[]
    payers: ContractDomain.Payer[]
    charges: Map<string, ContractDomain.ContractCharge[]>
    provisions: Map<string, ContractDomain.ContractProvision[]>
    modifiers: Map<string, ContractDomain.ContractModifier[]>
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
 * Create a new stateful contract fixtures instance.
 * This provides a consistent API to generate and retrieve contracts and payers.
 *
 * @example
 * ```ts
 * const fixtures = Fixtures.contracts({ seed: 1 })
 *
 * // Generate contracts
 * const allContracts = fixtures.contracts.list({ orgIds: ['org1', 'org2'] })
 *
 * // Get specific contract by ID
 * const contract = fixtures.contracts.byId('contract-id')
 *
 * // Get payers
 * const payers = fixtures.payers.list()
 * ```
 */
export function createContractFixtures(
  params?: FixtureParams
): ContractFixtures {
  return new ContractFixtures(params)
}
