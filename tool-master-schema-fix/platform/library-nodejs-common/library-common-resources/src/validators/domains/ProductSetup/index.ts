import type { InferZodSchemas } from '../../utils/zod'
import {
  ProductSetupAdminEmailResponseSchema,
  ProductSetupConfigResponseSchema,
  ProductSetupNeedsOnboardingResponseSchema,
  ProductSetupProfileResponseSchema,
  ProductSetupStatusResponseSchema
} from './ProductSetupGet'
import {
  ProductSetupAdminEmailRequestSchema,
  ProductSetupGatewayRequestSchema,
  ProductSetupRequestSchema,
  ProductSetupResponseSchema
} from './ProductSetupPost'

export const productSetupDomainValidators = {
  ProductSetupAdminEmailRequestSchema,
  ProductSetupGatewayRequestSchema,
  ProductSetupRequestSchema,
  ProductSetupResponseSchema,

  ProductSetupStatusResponseSchema,
  ProductSetupConfigResponseSchema,
  ProductSetupProfileResponseSchema,
  ProductSetupNeedsOnboardingResponseSchema,
  ProductSetupAdminEmailResponseSchema
}
export namespace ProductSetupDomain {
  export const validators = productSetupDomainValidators

  type Validators = InferZodSchemas<typeof productSetupDomainValidators>

  export type ProductSetupGatewayRequest =
    Validators['ProductSetupGatewayRequestSchema']
  export type ProductSetupAdminEmailRequest =
    Validators['ProductSetupAdminEmailRequestSchema']
  export type ProductSetupRequest = Validators['ProductSetupRequestSchema']
  export type ProductSetupResponse = Validators['ProductSetupResponseSchema']
  export type ProductSetupStatusResponse =
    Validators['ProductSetupStatusResponseSchema']
  export type ProductSetupConfigResponse =
    Validators['ProductSetupConfigResponseSchema']
  export type ProductSetupProfileResponse =
    Validators['ProductSetupProfileResponseSchema']
  export type ProductSetupNeedsOnboardingResponse =
    Validators['ProductSetupNeedsOnboardingResponseSchema']
  export type ProductSetupAdminEmailResponse =
    Validators['ProductSetupAdminEmailResponseSchema']
}
