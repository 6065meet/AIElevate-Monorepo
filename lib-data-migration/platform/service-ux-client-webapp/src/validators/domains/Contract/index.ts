import type { InferZodSchemas } from '@/library-common-resources/validators/utils/zod'
import { PayerSchema } from './entities'
import { PayersGetRequestSchema, PayersGetResponseSchema } from './PayersGet'

const contractDomainValidators = {
  /** Payers */
  PayersGetRequestSchema,
  PayersGetResponseSchema,

  /** Entities */
  PayerSchema
}

export namespace ContractDomainLocal {
  export const validators = contractDomainValidators

  type Validators = InferZodSchemas<typeof contractDomainValidators>

  export type PayersGetRequest = Validators['PayersGetRequestSchema']
  export type PayersGetResponse = Validators['PayersGetResponseSchema']

  export type Payer = Validators['PayerSchema']
}
