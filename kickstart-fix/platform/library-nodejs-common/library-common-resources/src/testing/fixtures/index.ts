import { claimDatasets } from './claim/datasets'
import { createContractFixtures } from './contracts/ContractFixtures'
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
  export const contracts = createContractFixtures

  export const utils = {
    getIds,
    random,
    sampleSize
  }
}
