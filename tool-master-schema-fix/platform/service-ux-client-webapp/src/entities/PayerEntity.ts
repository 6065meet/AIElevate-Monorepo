import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { ParentPayer } from '@/src/enums/ParentPayer'

/**
 * Payer entity class that wraps ContractDomain.Payer (TruePay Payer) and provides additional computed properties.
 */
export class PayerEntity {
  private readonly rawPayer: ContractDomain.Payer

  constructor(payer: ContractDomain.Payer) {
    this.rawPayer = payer
  }

  /**
   * Get the payer ID
   */
  get id(): string {
    return this.rawPayer.id || this.rawPayer.payer_name
  }

  /**
   * Get the external payer ID (used for matching with claims)
   */
  get externalPayerId(): string {
    return this.rawPayer.external_payer_id
  }

  /**
   * Get the payer name
   */
  get name(): string {
    return this.rawPayer.payer_name
  }

  /**
   * Get the parent payer based on the payer's name.
   * This performs a case-insensitive search for known healthcare provider names.
   * Note: Order matters - more specific checks should come before broader checks
   * to avoid false matches. For example, check for specific BCBS state plans before
   * checking for generic Blue Cross Blue Shield.
   */
  get parentPayer(): ParentPayer {
    return PayerEntity.getParentPayerFromName(this.rawPayer.payer_name)
  }

  /**
   * Derives the parent payer from a payer name string using case-insensitive pattern matching.
   * Note: Order matters — more specific checks come before broader ones.
   * Can be called without a full PayerEntity instance, enabling icon rendering from a name alone.
   */
  static getParentPayerFromName(payerName: string): ParentPayer {
    const nameLower = payerName.toLowerCase()

    // Check for specific BCBS state plans first (before generic BCBS)
    if (
      nameLower.includes('empire') &&
      (nameLower.includes('bcbs') || nameLower.includes('blue'))
    ) {
      return 'empire-bcbs'
    }
    if (
      nameLower.includes('excellus') &&
      (nameLower.includes('bcbs') || nameLower.includes('blue'))
    ) {
      return 'excellus-bcbs'
    }
    if (
      nameLower.includes('horizon') &&
      (nameLower.includes('bcbs') || nameLower.includes('blue'))
    ) {
      return 'horizon-bcbs'
    }
    if (
      nameLower.includes('independence') &&
      (nameLower.includes('blue') || nameLower.includes('cross'))
    ) {
      return 'independence-blue-cross'
    }
    if (nameLower.includes('florida') && nameLower.includes('blue')) {
      return 'florida-blue'
    }
    if (nameLower.includes('carefirst')) {
      return 'carefirst'
    }
    if (nameLower.includes('highmark')) {
      return 'highmark'
    }
    if (nameLower.includes('wellmark')) {
      return 'wellmark'
    }
    if (nameLower.includes('premera')) {
      return 'premera'
    }
    if (nameLower.includes('regence')) {
      return 'regence'
    }
    if (
      (nameLower.includes('illinois') || nameLower.includes('il')) &&
      nameLower.includes('bcbs')
    ) {
      return 'bcbs-illinois'
    }
    if (
      (nameLower.includes('massachusetts') || nameLower.includes('ma')) &&
      nameLower.includes('bcbs')
    ) {
      return 'bcbs-massachusetts'
    }
    if (
      (nameLower.includes('michigan') || nameLower.includes('mi')) &&
      nameLower.includes('bcbs')
    ) {
      return 'bcbs-michigan'
    }
    if (
      (nameLower.includes('north carolina') || nameLower.includes('nc')) &&
      nameLower.includes('bcbs')
    ) {
      return 'bcbs-north-carolina'
    }
    if (
      (nameLower.includes('tennessee') || nameLower.includes('tn')) &&
      nameLower.includes('bcbs')
    ) {
      return 'bcbs-tennessee'
    }
    if (nameLower.includes('blue shield') && nameLower.includes('california')) {
      return 'blue-shield-california'
    }

    // Check for Anthem (before generic BCBS, since "Anthem Blue Cross Blue Shield" contains both)
    if (nameLower.includes('anthem')) {
      return 'anthem'
    }

    // Check for Elevance Health (formerly Anthem)
    if (nameLower.includes('elevance')) {
      return 'elevance-health'
    }

    // Check for generic Blue Cross Blue Shield (after all specific variants)
    if (
      (nameLower.includes('blue') && nameLower.includes('cross')) ||
      (nameLower.includes('blue') && nameLower.includes('shield')) ||
      nameLower.includes('bcbs')
    ) {
      return 'blue-cross-blue-shield'
    }

    // Check for Aetna
    if (nameLower.includes('aetna')) {
      return 'aetna'
    }

    // Check for Aflac
    if (nameLower.includes('aflac')) {
      return 'aflac'
    }

    // Check for Alignment Healthcare
    if (nameLower.includes('alignment')) {
      return 'alignment-healthcare'
    }

    // Check for Allstate
    if (nameLower.includes('allstate')) {
      return 'allstate'
    }

    // Check for Ambetter
    if (nameLower.includes('ambetter')) {
      return 'ambetter'
    }

    // Check for AmeriHealth Caritas
    if (nameLower.includes('amerihealth') && nameLower.includes('caritas')) {
      return 'amerihealth-caritas'
    }

    // Check for Ameritas
    if (nameLower.includes('ameritas')) {
      return 'ameritas'
    }

    // Check for Bright Health
    if (nameLower.includes('bright') && nameLower.includes('health')) {
      return 'bright-health'
    }

    // Check for CareSource
    if (nameLower.includes('caresource')) {
      return 'caresource'
    }

    // Check for Centene
    if (nameLower.includes('centene')) {
      return 'centene'
    }

    // Check for Cigna
    if (nameLower.includes('cigna')) {
      return 'cigna'
    }

    // Check for Clover Health
    if (nameLower.includes('clover')) {
      return 'clover-health'
    }

    // Check for Colonial Life
    if (nameLower.includes('colonial') && nameLower.includes('life')) {
      return 'colonial-life'
    }

    // Check for Community Health Choice
    if (nameLower.includes('community health choice')) {
      return 'community-health-choice'
    }

    // Check for CVS Health
    if (nameLower.includes('cvs')) {
      return 'cvs-health'
    }

    // Check for Delta Dental
    if (nameLower.includes('delta') && nameLower.includes('dental')) {
      return 'delta-dental'
    }

    // Check for Devoted Health
    if (nameLower.includes('devoted')) {
      return 'devoted-health'
    }

    // Check for EyeMed
    if (nameLower.includes('eyemed')) {
      return 'eyemed'
    }

    // Check for Geico
    if (nameLower.includes('geico')) {
      return 'geico'
    }

    // Check for Geisinger
    if (nameLower.includes('geisinger')) {
      return 'geisinger'
    }

    // Check for Guardian
    if (nameLower.includes('guardian')) {
      return 'guardian'
    }

    // Check for Health Net
    if (nameLower.includes('health net') || nameLower.includes('healthnet')) {
      return 'health-net'
    }

    // Check for HMSA
    if (nameLower.includes('hmsa')) {
      return 'hmsa'
    }

    // Check for Humana
    if (nameLower.includes('humana')) {
      return 'humana'
    }

    // Check for Intermountain
    if (nameLower.includes('intermountain')) {
      return 'intermountain'
    }

    // Check for Kaiser
    if (nameLower.includes('kaiser')) {
      return 'kaiser'
    }

    // Check for Lincoln Financial
    if (
      nameLower.includes('lincoln') &&
      (nameLower.includes('financial') || nameLower.includes('life'))
    ) {
      return 'lincoln-financial'
    }

    // Check for Medicaid
    if (nameLower.includes('medicaid')) {
      return 'medicaid'
    }

    // Check for Medicare
    if (nameLower.includes('medicare')) {
      return 'medicare'
    }

    // Check for MetLife
    if (nameLower.includes('metlife') || nameLower.includes('met life')) {
      return 'metlife'
    }

    // Check for Molina Healthcare
    if (nameLower.includes('molina')) {
      return 'molina-healthcare'
    }

    // Check for Mutual of Omaha
    if (
      nameLower.includes('mutual of omaha') ||
      nameLower.includes('mutualofomaha')
    ) {
      return 'mutual-of-omaha'
    }

    // Check for New York Life
    if (nameLower.includes('new york life')) {
      return 'new-york-life'
    }

    // Check for Oscar Health
    if (nameLower.includes('oscar')) {
      return 'oscar-health'
    }

    // Check for Principal
    if (nameLower.includes('principal')) {
      return 'principal'
    }

    // Check for Progressive
    if (nameLower.includes('progressive')) {
      return 'progressive'
    }

    // Check for Prudential
    if (nameLower.includes('prudential')) {
      return 'prudential'
    }

    // Check for State Farm
    if (nameLower.includes('state farm') || nameLower.includes('statefarm')) {
      return 'state-farm'
    }

    // Check for Transamerica
    if (nameLower.includes('transamerica')) {
      return 'transamerica'
    }

    // Check for Tricare
    if (nameLower.includes('tricare')) {
      return 'tricare'
    }

    // Check for United Healthcare (match 'united healthcare', 'unitedhealthcare', or 'uhc')
    if (
      nameLower.includes('united healthcare') ||
      nameLower.includes('unitedhealthcare') ||
      nameLower.includes('uhc')
    ) {
      return 'united-healthcare'
    }

    // Check for UPMC
    if (nameLower.includes('upmc')) {
      return 'upmc'
    }

    // Check for VSP Vision
    if (nameLower.includes('vsp')) {
      return 'vsp-vision'
    }

    // Check for Wellcare
    if (nameLower.includes('wellcare')) {
      return 'wellcare'
    }
    // Check for Optum - paid by United Healthcare
    if (nameLower.includes('optum')) {
      return 'united-healthcare'
    }

    // Default to unknown if no match found
    return 'unknown'
  }

  /**
   * Get the raw ContractDomain.Payer data
   */
  get raw(): ContractDomain.Payer {
    return this.rawPayer
  }

  /**
   * STATIC
   */

  /**
   * Static method to get a distinct list of parent payers from a list of payers
   */
  static getDistinctParentPayers(payers: PayerEntity[]): ParentPayer[] {
    const parentPayersSet = new Set<ParentPayer>()

    for (const payer of payers) {
      parentPayersSet.add(payer.parentPayer)
    }

    return Array.from(parentPayersSet).sort()
  }

  /**
   * Static method to group payers by their parent payer
   */
  static groupByParentPayer(
    payers: PayerEntity[]
  ): Map<ParentPayer, PayerEntity[]> {
    const grouped = new Map<ParentPayer, PayerEntity[]>()

    for (const payer of payers) {
      const parentPayer = payer.parentPayer
      if (!grouped.has(parentPayer)) {
        grouped.set(parentPayer, [])
      }
      grouped.get(parentPayer)?.push(payer)
    }

    return grouped
  }
}
