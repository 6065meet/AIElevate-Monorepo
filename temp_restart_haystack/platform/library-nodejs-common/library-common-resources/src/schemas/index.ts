import type { InferZodSchemas } from '../validators/utils/zod'
import * as authenticationConfiguration from './authentications/authentication_configuration'
import * as profile from './authentications/entities/profile'
import * as claimLogEvent from './claim_log_events/claim_log_event'
import * as executionMetadata from './claim_log_events/entities/execution_metadata'
import * as inputOutput from './claim_log_events/entities/input_output'
import * as processData from './claim_log_events/entities/process_data'
import * as claim from './claims/claim'
import * as claimEncounters from './claims/claim_encounters'
import * as claimServices from './claims/claim_services'
import * as adjustment from './claims/entities/adjustment'
import * as analysis from './claims/entities/analysis'
import * as carc from './claims/entities/carc'
import * as citation from './claims/entities/citation'
import * as claimAnalysis from './claims/entities/claim_analysis'
import * as claimRecommendation from './claims/entities/claim_recommendation'
import * as coverage from './claims/entities/coverage'
import * as diagnosis from './claims/entities/diagnosis'
import * as encounter from './claims/entities/encounter'
import * as patient from './claims/entities/patient'
import * as payer from './claims/entities/payer'
import * as paymentBreakdown from './claims/entities/payment_breakdown'
import * as procedure from './claims/entities/procedure'
import * as provider from './claims/entities/provider'
import * as rarc from './claims/entities/rarc'
import * as service from './claims/entities/service'
import * as serviceDates from './claims/entities/service_dates'
import * as serviceRecommendation from './claims/entities/service_recommendation'
import * as serviceRecommendationEnhanced from './claims/entities/service_recommendation_enhanced'
import * as transaction from './claims/entities/transaction'
import * as connection from './connections/connection'
import * as config from './connections/entities/config'
import * as contract from './contracts/contract'
import * as contractStatus from './contracts/entities/contract_status'
import * as emailDigestReports from './email_digest/email_digest_reports'
import * as emailDigestSchedulers from './email_digest/email_digest_schedulers'
import * as executionSnapshot from './execution_snapshots/execution_snapshot'
import * as executionStepStatuses from './execution_steps/entities/execution_step_statuses'
import * as executionStep from './execution_steps/execution_step'
import * as executionStatuses from './executions/entities/execution_statuses'
import * as execution from './executions/execution'
import * as organization from './organizations/organization'
import * as contractModifier from './truepay/contract_modifier'
import * as contractProvision from './truepay/contract_provision'
import * as contractStandardCharge from './truepay/contract_standard_charge'
import * as truepayContract from './truepay/truepay_contract'
import * as truepayPayer from './truepay/truepay_payer'
import * as userActivity from './user_activity/user_activity'
import * as userPreference from './user_preferences/user_preference'
import * as authType from './users/entities/auth_type'
import * as userRole from './users/entities/user_role'
import * as user from './users/user'
import * as uxApiCronJobExecutions from './ux_api_cron/ux_api_cron_job_executions'
import * as uxApiCronJobSchedules from './ux_api_cron/ux_api_cron_job_schedules'
import * as uxApiCronLeaderLease from './ux_api_cron/ux_api_cron_leader_lease'

const allSchemas = {
  ...authenticationConfiguration,
  ...profile,
  ...claimLogEvent,
  ...executionMetadata,
  ...inputOutput,
  ...processData,
  ...claim,
  ...claimEncounters,
  ...claimServices,
  ...adjustment,
  ...analysis,
  ...carc,
  ...citation,
  ...claimAnalysis,
  ...claimRecommendation,
  ...coverage,
  ...diagnosis,
  ...encounter,
  ...patient,
  ...payer,
  ...paymentBreakdown,
  ...procedure,
  ...provider,
  ...rarc,
  ...service,
  ...serviceDates,
  ...serviceRecommendation,
  ...serviceRecommendationEnhanced,
  ...transaction,
  ...connection,
  ...config,
  ...contract,
  ...contractStatus,
  ...emailDigestReports,
  ...emailDigestSchedulers,
  ...executionSnapshot,
  ...executionStepStatuses,
  ...executionStep,
  ...executionStatuses,
  ...execution,
  ...organization,
  ...contractModifier,
  ...contractProvision,
  ...contractStandardCharge,
  ...truepayContract,
  ...truepayPayer,
  ...userActivity,
  ...userPreference,
  ...authType,
  ...userRole,
  ...user,
  ...uxApiCronJobExecutions,
  ...uxApiCronJobSchedules,
  ...uxApiCronLeaderLease
}

export namespace Schemas {
  export const validators = allSchemas

  type Validators = InferZodSchemas<typeof validators>

  export type AuthenticationConfiguration =
    Validators['authenticationConfiguration']
  export type Profile = Validators['profile']
  export type ClaimLogEvent = Validators['claimLogEvent']
  export type ExecutionMetadata = Validators['executionMetadata']
  export type InputOutput = Validators['inputOutput']
  export type ProcessData = Validators['processData']
  export type Claim = Validators['claim']
  export type ClaimEncounters = Validators['claimEncounters']
  export type ClaimServices = Validators['claimServices']
  export type Adjustment = Validators['adjustment']
  export type Analysis = Validators['analysis']
  export type Carc = Validators['carc']
  export type Citation = Validators['citation']
  export type ClaimAnalysis = Validators['claimAnalysis']
  export type ClaimRecommendation = Validators['claimRecommendation']
  export type Coverage = Validators['coverage']
  export type Diagnosis = Validators['diagnosis']
  export type Encounter = Validators['encounter']
  export type Patient = Validators['patient']
  export type Payer = Validators['payer']
  export type PaymentBreakdown = Validators['paymentBreakdown']
  export type Procedure = Validators['procedure']
  export type Provider = Validators['provider']
  export type Rarc = Validators['rarc']
  export type Service = Validators['service']
  export type ServiceDates = Validators['serviceDates']
  export type ServiceRecommendation = Validators['serviceRecommendation']
  export type ServiceRecommendationEnhanced =
    Validators['serviceRecommendationEnhanced']
  export type Transaction = Validators['transaction']
  export type Connection = Validators['connection']
  export type Config = Validators['config']
  export type Contract = Validators['contract']
  export type ContractStatus = Validators['contractStatus']
  export type EmailDigestReports = Validators['emailDigestReports']
  export type EmailDigestSchedulers = Validators['emailDigestSchedulers']
  export type ExecutionSnapshot = Validators['executionSnapshot']
  export type ExecutionStepStatuses = Validators['executionStepStatuses']
  export type ExecutionStep = Validators['executionStep']
  export type ExecutionStatuses = Validators['executionStatuses']
  export type Execution = Validators['execution']
  export type Organization = Validators['organization']
  export type ContractModifier = Validators['contractModifier']
  export type ContractProvision = Validators['contractProvision']
  export type ContractStandardCharge = Validators['contractStandardCharge']
  export type TruepayContract = Validators['truepayContract']
  export type TruepayPayer = Validators['truepayPayer']
  export type UserActivity = Validators['userActivity']
  export type UserPreference = Validators['userPreference']
  export type AuthType = Validators['authType']
  export type UserRole = Validators['userRole']
  export type User = Validators['user']
  export type UxApiCronJobExecutions = Validators['uxApiCronJobExecutions']
  export type UxApiCronJobSchedules = Validators['uxApiCronJobSchedules']
  export type UxApiCronLeaderLease = Validators['uxApiCronLeaderLease']
}
