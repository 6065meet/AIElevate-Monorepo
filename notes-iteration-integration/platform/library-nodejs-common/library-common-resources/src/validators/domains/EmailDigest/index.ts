import type { InferZodSchemas } from '../../utils/zod'
import {
  EmailDigestReportFieldMapping,
  EmailDigestReportsGetListParamsSchema,
  EmailDigestReportsGetResponseSchema
} from './EmailDigestReportGet'
import {
  EmailDigestSchedulerFieldMapping,
  EmailDigestSchedulersGetListParamsSchema,
  EmailDigestSchedulersGetResponseSchema
} from './EmailDigestSchedulerGet'
import { EmailDigestReportSchema, EmailDigestSchedulerSchema } from './entities'

export const emailDigestDomainValidators = {
  /** Daily Digest */

  EmailDigestReportSchema,
  EmailDigestSchedulerSchema,
  EmailDigestSchedulersGetListParamsSchema,
  EmailDigestSchedulersGetResponseSchema,
  EmailDigestReportsGetListParamsSchema,
  EmailDigestReportsGetResponseSchema
}

export { EmailDigestSchedulerFieldMapping, EmailDigestReportFieldMapping }

export namespace EmailDigestDomain {
  export const validators = emailDigestDomainValidators

  type Validators = InferZodSchemas<typeof emailDigestDomainValidators>

  /** Daily Digest */

  export type EmailDigestReport = Validators['EmailDigestReportSchema']
  export type EmailDigestScheduler = Validators['EmailDigestSchedulerSchema']
  export type EmailDigestSchedulersGetListParams =
    Validators['EmailDigestSchedulersGetListParamsSchema']
  export type EmailDigestSchedulersGetResponse =
    Validators['EmailDigestSchedulersGetResponseSchema']
  export type EmailDigestReportsGetListParams =
    Validators['EmailDigestReportsGetListParamsSchema']
  export type EmailDigestReportsGetResponse =
    Validators['EmailDigestReportsGetResponseSchema']
}
