import type { InferZodSchemas } from '../../utils/zod'
import { FeatureFlagRecordSchema } from './entities'
import { FeatureFlagGetRequestSchema } from './FeatureFlagGet'

export const featureFlagDomainValidators = {
  FeatureFlagRecordSchema,

  FeatureFlagGetRequestSchema
}

export namespace FeatureFlagDomain {
  export const validators = featureFlagDomainValidators

  type Validators = InferZodSchemas<typeof featureFlagDomainValidators>

  export type FeatureFlagRecord = Validators['FeatureFlagRecordSchema']

  export type FeatureFlagGetRequest = Validators['FeatureFlagGetRequestSchema']
  export type FeatureFlag = keyof FeatureFlagGetRequest
}
