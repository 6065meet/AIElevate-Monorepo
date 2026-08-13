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

          const contracts = zocker(ContractDomain.validators.ContractSchema)
            .supply(ISODateTimeStringSchema, () => new Date().toISOString())
            .supply(ISODateStringSchema, () =>
              new Date().toISOString().slice(0, 10)
            )
            .setSeed(this.seed)
            .generateMany(count)

          // Assign realistic payer names
          contracts.forEach((contract, index) => {
            contract.payer = payerNames[index % payerNames.length]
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
  }

  /**
   * Get all generated data.
   */
  getAllData(): {
    contracts: ContractDomain.Contract[]
    payers: ContractDomain.Payer[]
  } {
    return {
      contracts: this._contracts,
      payers: this._payers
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
