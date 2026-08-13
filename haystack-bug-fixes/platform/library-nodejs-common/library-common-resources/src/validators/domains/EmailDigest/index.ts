import type { InferZodSchemas } from '../../utils/zod'
import {
  EmailDigestReportsFieldMapping,
  EmailDigestReportsGetListParamsSchema,
  EmailDigestReportsGetResponseSchema
} from './EmailDigestReportsGet'
import { EmailDigestSchedulersDeleteResponseSchema } from './EmailDigestSchedulersDelete'
import {
  EmailDigestSchedulersFieldMapping,
  EmailDigestSchedulersGetListParamsSchema,
  EmailDigestSchedulersGetResponseSchema
} from './EmailDigestSchedulersGet'
import { EmailDigestSchedulersCreateRequestSchema } from './EmailDigestSchedulersPost'
import { EmailDigestSchedulersUpdateRequestSchema } from './EmailDigestSchedulersPut'
import {
  EmailDigestReportsSchema,
  EmailDigestSchedulerFrequencyEnum,
  EmailDigestSchedulerStatusEnum,
  EmailDigestSchedulersParamsSchema,
  EmailDigestSchedulersSchema
} from './entities'

export const emailDigestDomainValidators = {
  /** Daily Digest */

  EmailDigestReportsSchema,
  EmailDigestSchedulersSchema,
  EmailDigestSchedulersGetListParamsSchema,
  EmailDigestSchedulersGetResponseSchema,
  EmailDigestSchedulersCreateRequestSchema,
  EmailDigestSchedulersUpdateRequestSchema,
  EmailDigestSchedulersDeleteResponseSchema,
  EmailDigestReportsGetListParamsSchema,
  EmailDigestReportsGetResponseSchema,
  EmailDigestSchedulersParamsSchema,
  EmailDigestSchedulerStatusEnum,
  EmailDigestSchedulerFrequencyEnum
}

export { EmailDigestSchedulersFieldMapping, EmailDigestReportsFieldMapping }

export namespace EmailDigestDomain {
  export const validators = emailDigestDomainValidators

  type Validators = InferZodSchemas<typeof emailDigestDomainValidators>

  /** Daily Digest */

  export type EmailDigestReports = Validators['EmailDigestReportsSchema']
  export type EmailDigestSchedulers = Validators['EmailDigestSchedulersSchema']
  export type EmailDigestSchedulersGetListParams =
    Validators['EmailDigestSchedulersGetListParamsSchema']
  export type EmailDigestSchedulersGetResponse =
    Validators['EmailDigestSchedulersGetResponseSchema']
  export type EmailDigestSchedulersCreateRequest =
    Validators['EmailDigestSchedulersCreateRequestSchema']
  export type EmailDigestSchedulersUpdateRequest =
    Validators['EmailDigestSchedulersUpdateRequestSchema']
  export type EmailDigestSchedulersDeleteResponse =
    Validators['EmailDigestSchedulersDeleteResponseSchema']
  export type EmailDigestReportsGetListParams =
    Validators['EmailDigestReportsGetListParamsSchema']
  export type EmailDigestReportsGetResponse =
    Validators['EmailDigestReportsGetResponseSchema']
  export type EmailDigestSchedulersParams =
    Validators['EmailDigestSchedulersParamsSchema']
  export type EmailDigestSchedulerStatusEnum =
    Validators['EmailDigestSchedulerStatusEnum']
  export type EmailDigestSchedulerFrequencyEnum =
    Validators['EmailDigestSchedulerFrequencyEnum']
}
