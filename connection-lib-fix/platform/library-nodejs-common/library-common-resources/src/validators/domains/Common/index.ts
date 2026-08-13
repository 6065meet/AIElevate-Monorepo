import type { InferZodSchemas } from '../../utils/zod'
import {
  DefaultReqHeadersSchema,
  RouteErrorSchema,
  RouteErrorStatusSchema,
  ServiceAiDataCreateOrUpdateResponseSchema,
  ServiceAiDataDeleteResponseSchema
} from './entities'

export const commonDomainValidators = {
  DefaultReqHeadersSchema,
  RouteErrorSchema,
  RouteErrorStatusSchema,

  ServiceAiDataCreateOrUpdateResponseSchema,
  ServiceAiDataDeleteResponseSchema
}

export const connectionDomainTypeguards = {
  commonDomainValidators
}

export namespace CommonDomain {
  export const validators = commonDomainValidators

  type Validators = InferZodSchemas<typeof commonDomainValidators>

  export type RouteError = Validators['RouteErrorSchema']
  export type DefaultReqHeaders = Validators['DefaultReqHeadersSchema']
  export type RouteErrorStatus = Validators['RouteErrorStatusSchema']

  export type ServiceAiDataCreateOrUpdateResponse =
    Validators['ServiceAiDataCreateOrUpdateResponseSchema']
  export type ServiceAiDataDeleteResponse =
    Validators['ServiceAiDataDeleteResponseSchema']
}
