import type { InferZodSchemas } from '../../utils/zod'
import {
  ConnectionCreateRequestSchema,
  ConnectionCreateResponseSchema
} from './ConnectionCreate'
import { ConnectionDeleteResponseSchema } from './ConnectionDelete'
import {
  ConnectionGetOneRequestSchema,
  ConnectionGetRequestSchema,
  ConnectionGetResponseSchema,
  ConnectionsGetResponseSchema
} from './ConnectionGet'
import {
  ConnectionSupportedGetRequestSchema,
  ConnectionSupportedGetResponseSchema
} from './ConnectionSupportedGet'
import {
  ConnectionPartialTestBodySchema,
  ConnectionPartialTestParamsSchema,
  ConnectionTestRequestSchema,
  ConnectionTestResponseSchema
} from './ConnectionTest'
import {
  ConnectionUpdateRequestSchema,
  ConnectionUpdateResponseSchema
} from './ConnectionUpdate'
import {
  BaseConnectionDataSchema,
  ConnectionConfigSchema,
  ConnectionConfigUpdateSchema,
  ConnectionDataResponseSchema,
  ConnectionDataSchema,
  ConnectionFrequencySchema,
  ConnectionOrgTestParamsSchema,
  ConnectionParamsSchema,
  ConnectionResponseSchema,
  ConnectionSchema,
  ConnectionTypeSchema,
  ConnectionUpdateDataSchema,
  SMBConfigSchema,
  SMBConfigUpdateSchema,
  SQLConfigSchema,
  SQLConfigUpdateSchema
} from './entities'
import { ensureConnectionFrequency } from './typeguard'

export const connectionDomainValidators = {
  ConnectionGetRequestSchema,
  ConnectionGetOneRequestSchema,
  ConnectionGetResponseSchema,
  ConnectionsGetResponseSchema,

  ConnectionCreateRequestSchema,
  ConnectionCreateResponseSchema,

  ConnectionUpdateRequestSchema,
  ConnectionUpdateResponseSchema,

  ConnectionDeleteResponseSchema,

  ConnectionTestRequestSchema,
  ConnectionTestResponseSchema,
  ConnectionPartialTestParamsSchema,
  ConnectionPartialTestBodySchema,

  ConnectionSupportedGetRequestSchema,
  ConnectionSupportedGetResponseSchema,

  BaseConnectionDataSchema,
  ConnectionSchema,
  ConnectionFrequencySchema,
  ConnectionTypeSchema,
  ConnectionDataSchema,
  ConnectionUpdateDataSchema,
  ConnectionResponseSchema,
  ConnectionDataResponseSchema,
  ConnectionParamsSchema,
  ConnectionOrgTestParamsSchema,
  ConnectionConfigSchema,
  ConnectionConfigUpdateSchema,
  SQLConfigSchema,
  SQLConfigUpdateSchema,
  SMBConfigSchema,
  SMBConfigUpdateSchema
}

export const connectionDomainTypeguards = {
  ensureConnectionFrequency
}

export namespace ConnectionDomain {
  export const validators = connectionDomainValidators
  export const typeguards = connectionDomainTypeguards

  type Validators = InferZodSchemas<typeof connectionDomainValidators>

  export type ConnectionGetRequest = Validators['ConnectionGetRequestSchema']
  export type ConnectionGetOneRequest =
    Validators['ConnectionGetOneRequestSchema']
  export type ConnectionGetResponse = Validators['ConnectionGetResponseSchema']
  export type ConnectionsGetResponse =
    Validators['ConnectionsGetResponseSchema']

  export type ConnectionCreateRequest =
    Validators['ConnectionCreateRequestSchema']
  export type ConnectionCreateResponse =
    Validators['ConnectionCreateResponseSchema']

  export type ConnectionUpdateRequest =
    Validators['ConnectionUpdateRequestSchema']
  export type ConnectionUpdateResponse =
    Validators['ConnectionUpdateResponseSchema']

  export type ConnectionDeleteResponse =
    Validators['ConnectionDeleteResponseSchema']

  export type ConnectionTestRequest = Validators['ConnectionTestRequestSchema']
  export type ConnectionTestResponse =
    Validators['ConnectionTestResponseSchema']
  export type ConnectionPartialTestParams =
    Validators['ConnectionPartialTestParamsSchema']
  export type ConnectionPartialTestBody =
    Validators['ConnectionPartialTestBodySchema']

  export type ConnectionSupportedGetRequest =
    Validators['ConnectionSupportedGetRequestSchema']
  export type ConnectionSupportedGetResponse =
    Validators['ConnectionSupportedGetResponseSchema']

  export type Connection = Validators['ConnectionSchema']
  export type ConnectionFrequency = Validators['ConnectionFrequencySchema']
  export type ConnectionType = Validators['ConnectionTypeSchema']
  export type ConnectionData = Validators['ConnectionDataSchema']
  export type ConnectionUpdateData = Validators['ConnectionUpdateDataSchema']
  export type ConnectionResponse = Validators['ConnectionResponseSchema']
  export type ConnectionDataResponse =
    Validators['ConnectionDataResponseSchema']
  export type ConnectionParams = Validators['ConnectionParamsSchema']
  export type ConnectionOrgTestParams =
    Validators['ConnectionOrgTestParamsSchema']
  export type ConnectionConfig = Validators['ConnectionConfigSchema']
  export type ConnectionConfigUpdate =
    Validators['ConnectionConfigUpdateSchema']
  export type SQLConfig = Validators['SQLConfigSchema']
  export type SQLConfigUpdate = Validators['SQLConfigUpdateSchema']
  export type SMBConfig = Validators['SMBConfigSchema']
  export type SMBConfigUpdate = Validators['SMBConfigUpdateSchema']
}
