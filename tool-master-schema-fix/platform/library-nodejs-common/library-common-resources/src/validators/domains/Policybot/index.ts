import type { InferZodSchemas } from '../../utils/zod'
import {
  PolicybotCompanyContextSchema,
  PolicybotCompanyResponseSchema,
  PolicybotPlanContextSchema,
  PolicybotPlanResponseSchema,
  PolicybotResponseSchema
} from './PolicybotGet'
import {
  ContractHitSourceSchema,
  PayerHitSourceSchema
} from './TruepayHitSources'

export const policyBotDomainValidators = {
  PolicybotResponseSchema,
  PolicybotPlanResponseSchema,
  PolicybotCompanyResponseSchema,
  PolicybotCompanyContextSchema,
  PolicybotPlanContextSchema,
  ContractHitSourceSchema,
  PayerHitSourceSchema
}

export namespace PolicybotDomain {
  export const validators = policyBotDomainValidators

  type Validators = InferZodSchemas<typeof policyBotDomainValidators>

  export type PolicybotResponse = Validators['PolicybotResponseSchema']
  export type PolicybotPlanResponse = Validators['PolicybotPlanResponseSchema']
  export type PolicybotCompanyResponse =
    Validators['PolicybotCompanyResponseSchema']
  export type PolicybotCompanyContext =
    Validators['PolicybotCompanyContextSchema']
  export type PolicybotPlanContext = Validators['PolicybotPlanContextSchema']
  export type ContractHitSource = Validators['ContractHitSourceSchema']
  export type PayerHitSource = Validators['PayerHitSourceSchema']
}
