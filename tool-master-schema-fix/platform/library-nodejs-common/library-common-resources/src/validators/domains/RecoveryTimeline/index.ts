import type { InferZodSchemas } from '../../utils/zod'
import {
  ClaimServiceHitSchema,
  RecoveryTimelineClaimSchema,
  RecoveryTimelineGranularitySchema,
  RecoveryTimelinePointSchema,
  RecoveryTimelineRangeSchema,
  RecoveryTimelineResponseSchema,
  RecoveryTimelineServiceLineSchema,
  RecoveryTimelineSummarySchema
} from './RecoveryTimeline'

const recoveryTimelineDomainValidators = {
  ClaimServiceHitSchema,
  RecoveryTimelineGranularitySchema,
  RecoveryTimelineRangeSchema,
  RecoveryTimelineSummarySchema,
  RecoveryTimelineClaimSchema,
  RecoveryTimelinePointSchema,
  RecoveryTimelineServiceLineSchema,
  RecoveryTimelineResponseSchema
}

export namespace RecoveryTimelineDomain {
  export const validators = recoveryTimelineDomainValidators

  type Validators = InferZodSchemas<typeof recoveryTimelineDomainValidators>

  export type ClaimServiceHit = Validators['ClaimServiceHitSchema']
  export type RecoveryTimelineGranularity =
    Validators['RecoveryTimelineGranularitySchema']
  export type RecoveryTimelineRange = Validators['RecoveryTimelineRangeSchema']
  export type RecoveryTimelineSummary =
    Validators['RecoveryTimelineSummarySchema']
  export type RecoveryTimelineClaim = Validators['RecoveryTimelineClaimSchema']
  export type RecoveryTimelinePoint = Validators['RecoveryTimelinePointSchema']
  export type RecoveryTimelineServiceLine =
    Validators['RecoveryTimelineServiceLineSchema']
  export type RecoveryTimelineResponse =
    Validators['RecoveryTimelineResponseSchema']
}
