import type { InferZodSchemas } from '../../utils/zod'
import {
  ProductSetupConfigResponseSchema,
  ProductSetupStatusResponseSchema
} from './ProductSetupGet'
import {
  ProductSetupGatewayRequestSchema,
  ProductSetupRequestSchema,
  ProductSetupResponseSchema
} from './ProductSetupPost'

export const productSetupDomainValidators = {
  ProductSetupGatewayRequestSchema,
  ProductSetupRequestSchema,
  ProductSetupResponseSchema,

  ProductSetupStatusResponseSchema,
  ProductSetupConfigResponseSchema
}
export namespace ProductSetupDomain {
  export const validators = productSetupDomainValidators

  type Validators = InferZodSchemas<typeof productSetupDomainValidators>

  export type ProductSetupGatewayRequest =
    Validators['ProductSetupGatewayRequestSchema']
  export type ProductSetupRequest = Validators['ProductSetupRequestSchema']
  export type ProductSetupResponse = Validators['ProductSetupResponseSchema']
  export type ProductSetupStatusResponse =
    Validators['ProductSetupStatusResponseSchema']
  export type ProductSetupConfigResponse =
    Validators['ProductSetupConfigResponseSchema']
}
