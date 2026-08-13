import type { InferZodSchemas } from '../../utils/zod'
import {
  ContractsGetRequestSchema,
  ContractsGetResponseSchema
} from './ContractsGet'
import { ContractSchema, ContractStatusEnumSchema } from './entities'

const contractDomainValidators = {
  /** Contract */
  ContractsGetRequestSchema,
  ContractsGetResponseSchema,

  /** Entities */
  ContractSchema,
  ContractStatusEnumSchema
}

export namespace ContractDomain {
  export const validators = contractDomainValidators

  type Validators = InferZodSchemas<typeof contractDomainValidators>

  export type ContractsGetRequest = Validators['ContractsGetRequestSchema']
  export type ContractsGetResponse = Validators['ContractsGetResponseSchema']

  export type Contract = Validators['ContractSchema']
  export type ContractStatusEnum = Validators['ContractStatusEnumSchema']
}
