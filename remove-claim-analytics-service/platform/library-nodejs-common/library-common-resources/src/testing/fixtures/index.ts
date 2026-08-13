import { claimDatasets } from './claim/datasets'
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
  export const utils = {
    getIds,
    random,
    sampleSize
  }
}
