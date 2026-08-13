import { claimDatasets } from './claim/datasets'
import { createContractFixtures } from './contracts/ContractFixtures'
import { createTruePayFixtures } from './contracts/TruePayFixtures'
import { organizationDatasets } from './organization/datasets'
import { getIds, random, sampleSize } from './utils'

/**
 * @deprecated Use Fixtures namespace instead.
 */
export const testsFixtures = {
  claim: {
    dataset: claimDatasets
  },
  organization: {
    dataset: organizationDatasets
  }
}

/**
 * Expose fixtures and toolings for tests.
 */
export namespace Fixtures {
  /** @deprecated Use truepayContracts for TruePay ES-structured data */
  export const contracts = createContractFixtures

  /** TruePay fixtures - generates data conforming to TruePay ES schemas */
  export const truepayContracts = createTruePayFixtures

  export const utils = {
    getIds,
    random,
    sampleSize
  }
}
