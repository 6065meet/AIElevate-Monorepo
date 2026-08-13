import type { InferZodSchemas } from '../../utils/zod'
import {
  CronJobDefinitionSchema,
  CronJobExecutionSchema,
  CronJobRunParamsSchema,
  CronJobRunResponseSchema,
  CronJobScheduleSchema,
  CronJobStatusSchema,
  CronJobsGetResponseSchema,
  TimezoneEnum
} from './entities/CronJobs'
import { LeaderLeaseSchema } from './entities/CronLeaseLeader'

export const cronDomainValidators = {
  /** Cron Jobs */

  CronJobDefinitionSchema,
  CronJobExecutionSchema,
  CronJobScheduleSchema,
  CronJobRunParamsSchema,
  CronJobStatusSchema,
  CronJobsGetResponseSchema,
  CronJobRunResponseSchema,
  TimezoneEnum,

  /** Cron Lease Leader */

  LeaderLeaseSchema
}

export namespace CronDomain {
  export const validators = cronDomainValidators

  type Validators = InferZodSchemas<typeof cronDomainValidators>

  /** Cron Jobs */

  export type CronJobDefinition = Validators['CronJobDefinitionSchema']
  export type CronJobExecution = Validators['CronJobExecutionSchema']
  export type CronJobSchedule = Validators['CronJobScheduleSchema']
  export type CronJobRunParams = Validators['CronJobRunParamsSchema']
  export type CronJobStatus = Validators['CronJobStatusSchema']
  export type CronJobsGetResponse = Validators['CronJobsGetResponseSchema']
  export type CronJobRunResponse = Validators['CronJobRunResponseSchema']
  export type Timezone = Validators['TimezoneEnum']

  /** Cron Lease Leader */

  export type LeaderLease = Validators['LeaderLeaseSchema']
}
