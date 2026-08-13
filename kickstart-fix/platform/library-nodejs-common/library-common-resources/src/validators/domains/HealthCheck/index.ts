import type { InferZodSchemas } from '../../utils/zod'
import {
  HeathCheckStatusGetRequestSchema,
  HeathCheckStatusGetResponseSchema
} from './HealthCheckStatusGet'

export const healthCheckValidators = {
  HeathCheckStatusGetRequestSchema,
  HeathCheckStatusGetResponseSchema
}

export namespace HeathCheckDomain {
  export const validators = healthCheckValidators

  type Validators = InferZodSchemas<typeof healthCheckValidators>

  export type HeathCheckStatusGetRequest =
    Validators['HeathCheckStatusGetRequestSchema']
  export type HeathCheckStatusGetResponse =
    Validators['HeathCheckStatusGetResponseSchema']
}
