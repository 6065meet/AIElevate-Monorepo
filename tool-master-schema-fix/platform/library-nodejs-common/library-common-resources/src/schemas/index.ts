import type { InferZodSchemas } from '../validators/utils/zod'
import * as authenticationsAuthenticationConfiguration from './authentications/authentication_configuration'
import * as authenticationsEntitiesProfile from './authentications/entities/profile'
import * as authenticationsSamlIdentityProvider from './authentications/saml_identity_provider'
import * as claimLogEventsClaimLogEvent from './claim_log_events/claim_log_event'
import * as claimLogEventsEntitiesExecutionMetadata from './claim_log_events/entities/execution_metadata'
import * as claimLogEventsEntitiesInputOutput from './claim_log_events/entities/input_output'
import * as claimLogEventsEntitiesProcessData from './claim_log_events/entities/process_data'
import * as claimsClaim from './claims/claim'
import * as claimsClaimEncounters from './claims/claim_encounters'
import * as claimsClaimServices from './claims/claim_services'
import * as claimsEntitiesAdjustment from './claims/entities/adjustment'
import * as claimsEntitiesAnalysis from './claims/entities/analysis'
import * as claimsEntitiesCarc from './claims/entities/carc'
import * as claimsEntitiesCitation from './claims/entities/citation'
import * as claimsEntitiesClaimAnalysis from './claims/entities/claim_analysis'
import * as claimsEntitiesClaimRecommendation from './claims/entities/claim_recommendation'
import * as claimsEntitiesCoverage from './claims/entities/coverage'
import * as claimsEntitiesDiagnosis from './claims/entities/diagnosis'
import * as claimsEntitiesEncounter from './claims/entities/encounter'
import * as claimsEntitiesPatient from './claims/entities/patient'
import * as claimsEntitiesPayer from './claims/entities/payer'
import * as claimsEntitiesPaymentBreakdown from './claims/entities/payment_breakdown'
import * as claimsEntitiesProcedure from './claims/entities/procedure'
import * as claimsEntitiesProvider from './claims/entities/provider'
import * as claimsEntitiesRarc from './claims/entities/rarc'
import * as claimsEntitiesService from './claims/entities/service'
import * as claimsEntitiesServiceDates from './claims/entities/service_dates'
import * as claimsEntitiesServiceRecommendation from './claims/entities/service_recommendation'
import * as claimsEntitiesServiceRecommendationEnhanced from './claims/entities/service_recommendation_enhanced'
import * as claimsEntitiesTransaction from './claims/entities/transaction'
import * as connectionsConnection from './connections/connection'
import * as connectionsEntitiesApiAuth from './connections/entities/api_auth'
import * as connectionsEntitiesApiAuthApiKey from './connections/entities/api_auth_api_key'
import * as connectionsEntitiesApiAuthBasic from './connections/entities/api_auth_basic'
import * as connectionsEntitiesApiAuthBearer from './connections/entities/api_auth_bearer'
import * as connectionsEntitiesApiAuthNone from './connections/entities/api_auth_none'
import * as connectionsEntitiesApiAuthOauth2ClientCredentials from './connections/entities/api_auth_oauth2_client_credentials'
import * as connectionsEntitiesApiConfig from './connections/entities/api_config'
import * as connectionsEntitiesApiResponseAssertion from './connections/entities/api_response_assertion'
import * as connectionsEntitiesApiTestConfig from './connections/entities/api_test_config'
import * as connectionsEntitiesConfig from './connections/entities/config'
import * as connectionsEntitiesElasticsearchApiKey from './connections/entities/elasticsearch_api_key'
import * as connectionsEntitiesElasticsearchConfig from './connections/entities/elasticsearch_config'
import * as connectionsEntitiesMongodbConfig from './connections/entities/mongodb_config'
import * as connectionsEntitiesSmbConfig from './connections/entities/smb_config'
import * as connectionsEntitiesSqlConfig from './connections/entities/sql_config'
import * as contractsContract from './contracts/contract'
import * as contractsEntitiesContractStatus from './contracts/entities/contract_status'
import * as dbPostgresSeedDataAuthenticationConfigurations from './db/postgres/seed_data/authentication_configurations'
import * as dbPostgresSeedDataConnectionConfigurations from './db/postgres/seed_data/connection_configurations'
import * as dbPostgresSeedDataEhrVendors from './db/postgres/seed_data/ehr_vendors'
import * as dbPostgresSeedDataMedicalCodesMedicalCodesPart1 from './db/postgres/seed_data/medical_codes/medical_codes_part1'
import * as dbPostgresSeedDataMedicalCodesMedicalCodesPart2 from './db/postgres/seed_data/medical_codes/medical_codes_part2'
import * as dbPostgresSeedDataMedicalCodesMedicalCodesPart3 from './db/postgres/seed_data/medical_codes/medical_codes_part3'
import * as dbPostgresSeedDataMedicalCodesMedicalCodesPart4 from './db/postgres/seed_data/medical_codes/medical_codes_part4'
import * as dbPostgresSeedDataMedicalCodesMedicalCodesPart5 from './db/postgres/seed_data/medical_codes/medical_codes_part5'
import * as dbPostgresSeedDataMedicalCodesMedicalCodesPart6 from './db/postgres/seed_data/medical_codes/medical_codes_part6'
import * as dbPostgresSeedDataMedicalCodesMedicalCodesPart7 from './db/postgres/seed_data/medical_codes/medical_codes_part7'
import * as dbPostgresSeedDataMedicalCodesMedicalCodesPart8 from './db/postgres/seed_data/medical_codes/medical_codes_part8'
import * as dbPostgresSeedDataMedicalCodesMedicalCodesPart9 from './db/postgres/seed_data/medical_codes/medical_codes_part9'
import * as dbPostgresSeedDataMedicalCodesMedicalCodesPart10 from './db/postgres/seed_data/medical_codes/medical_codes_part10'
import * as dbPostgresSeedDataOnboardingSteps from './db/postgres/seed_data/onboarding_steps'
import * as dbPostgresSeedDataRoles from './db/postgres/seed_data/roles'
import * as dbPostgresSeedDataSecuritySettings from './db/postgres/seed_data/security_settings'
import * as dbPostgresSeedDataTools from './db/postgres/seed_data/tools'
import * as dbPostgresSeedDataTruepayPayers from './db/postgres/seed_data/truepay_payers'
import * as emailDigestEmailDigestReports from './email_digest/email_digest_reports'
import * as emailDigestEmailDigestSchedulers from './email_digest/email_digest_schedulers'
import * as executionSnapshotsExecutionSnapshot from './execution_snapshots/execution_snapshot'
import * as executionStepsEntitiesExecutionStepStatuses from './execution_steps/entities/execution_step_statuses'
import * as executionStepsExecutionStep from './execution_steps/execution_step'
import * as executionsEntitiesExecutionStatuses from './executions/entities/execution_statuses'
import * as executionsExecution from './executions/execution'
import * as masterSchemaEntitiesClinicalNote from './master_schema/entities/clinical_note'
import * as masterSchemaEntitiesDap from './master_schema/entities/dap'
import * as masterSchemaEntitiesHopi from './master_schema/entities/hopi'
import * as masterSchemaEntitiesLoop2000A from './master_schema/entities/loop2000a'
import * as masterSchemaEntitiesLoop2000B from './master_schema/entities/loop2000b'
import * as masterSchemaEntitiesLoop2000BPatient from './master_schema/entities/loop2000b/patient'
import * as masterSchemaEntitiesLoop2000BPayer from './master_schema/entities/loop2000b/payer'
import * as masterSchemaEntitiesLoop2000BSubscriber from './master_schema/entities/loop2000b/subscriber'
import * as masterSchemaEntitiesLoop2300 from './master_schema/entities/loop2300'
import * as masterSchemaEntitiesLoop2300Provider from './master_schema/entities/loop2300/provider'
import * as masterSchemaEntitiesLoop2300ServiceFacility from './master_schema/entities/loop2300/service_facility'
import * as masterSchemaEntitiesOrder from './master_schema/entities/order'
import * as masterSchemaEntitiesPatientEncounter from './master_schema/entities/patient_encounter'
import * as masterSchemaEntitiesPhysicalExam from './master_schema/entities/physical_exam'
import * as masterSchemaEntitiesPolicyBotEnrichment from './master_schema/entities/policy_bot_enrichment'
import * as masterSchemaEntitiesServiceLine from './master_schema/entities/service_line'
import * as masterSchemaEntitiesServiceLineCarc from './master_schema/entities/service_line/carc'
import * as masterSchemaEntitiesServiceLineDiagnosisCode from './master_schema/entities/service_line/diagnosis_code'
import * as masterSchemaEntitiesServiceLineRarc from './master_schema/entities/service_line/rarc'
import * as masterSchemaEntitiesServiceLineRemittance from './master_schema/entities/service_line/remittance'
import * as masterSchemaEntitiesServiceLineSubmission from './master_schema/entities/service_line/submission'
import * as masterSchemaMasterSchema from './master_schema/master_schema'
import * as masterSchemaXFieldDiscoveryVocabularySchema from './master_schema/x-field-discovery-vocabulary.schema'
import * as organizationsOrganization from './organizations/organization'
import * as truepayContractModifier from './truepay/contract_modifier'
import * as truepayContractProvision from './truepay/contract_provision'
import * as truepayContractStandardCharge from './truepay/contract_standard_charge'
import * as truepayTruepayContract from './truepay/truepay_contract'
import * as truepayTruepayPayer from './truepay/truepay_payer'
import * as userActivityUserActivity from './user_activity/user_activity'
import * as userPreferencesUserPreference from './user_preferences/user_preference'
import * as usersEntitiesAuthType from './users/entities/auth_type'
import * as usersEntitiesUserRole from './users/entities/user_role'
import * as usersUser from './users/user'
import * as uxApiCronUxApiCronJobExecutions from './ux_api_cron/ux_api_cron_job_executions'
import * as uxApiCronUxApiCronJobSchedules from './ux_api_cron/ux_api_cron_job_schedules'
import * as uxApiCronUxApiCronLeaderLease from './ux_api_cron/ux_api_cron_leader_lease'

const allSchemas = {
  authenticationConfiguration:
    authenticationsAuthenticationConfiguration.authenticationConfiguration,
  profile: authenticationsEntitiesProfile.profile,
  samlIdentityProvider:
    authenticationsSamlIdentityProvider.samlIdentityProvider,
  claimLogEvent: claimLogEventsClaimLogEvent.claimLogEvent,
  executionMetadata: claimLogEventsEntitiesExecutionMetadata.executionMetadata,
  inputOutput: claimLogEventsEntitiesInputOutput.inputOutput,
  processData: claimLogEventsEntitiesProcessData.processData,
  claim: claimsClaim.claim,
  claimEncounters: claimsClaimEncounters.claimEncounters,
  claimServices: claimsClaimServices.claimServices,
  adjustment: claimsEntitiesAdjustment.adjustment,
  analysis: claimsEntitiesAnalysis.analysis,
  claimsEntitiesCarc: claimsEntitiesCarc.carc,
  citation: claimsEntitiesCitation.citation,
  claimAnalysis: claimsEntitiesClaimAnalysis.claimAnalysis,
  claimRecommendation: claimsEntitiesClaimRecommendation.claimRecommendation,
  coverage: claimsEntitiesCoverage.coverage,
  diagnosis: claimsEntitiesDiagnosis.diagnosis,
  encounter: claimsEntitiesEncounter.encounter,
  claimsEntitiesPatient: claimsEntitiesPatient.patient,
  claimsEntitiesPayer: claimsEntitiesPayer.payer,
  paymentBreakdown: claimsEntitiesPaymentBreakdown.paymentBreakdown,
  procedure: claimsEntitiesProcedure.procedure,
  claimsEntitiesProvider: claimsEntitiesProvider.provider,
  claimsEntitiesRarc: claimsEntitiesRarc.rarc,
  service: claimsEntitiesService.service,
  serviceDates: claimsEntitiesServiceDates.serviceDates,
  serviceRecommendation:
    claimsEntitiesServiceRecommendation.serviceRecommendation,
  serviceRecommendationEnhanced:
    claimsEntitiesServiceRecommendationEnhanced.serviceRecommendationEnhanced,
  transaction: claimsEntitiesTransaction.transaction,
  connection: connectionsConnection.connection,
  apiAuth: connectionsEntitiesApiAuth.apiAuth,
  apiAuthApiKey: connectionsEntitiesApiAuthApiKey.apiAuthApiKey,
  apiAuthBasic: connectionsEntitiesApiAuthBasic.apiAuthBasic,
  apiAuthBearer: connectionsEntitiesApiAuthBearer.apiAuthBearer,
  apiAuthNone: connectionsEntitiesApiAuthNone.apiAuthNone,
  apiAuthOauth2ClientCredentials:
    connectionsEntitiesApiAuthOauth2ClientCredentials.apiAuthOauth2ClientCredentials,
  apiConfig: connectionsEntitiesApiConfig.apiConfig,
  apiResponseAssertion:
    connectionsEntitiesApiResponseAssertion.apiResponseAssertion,
  apiTestConfig: connectionsEntitiesApiTestConfig.apiTestConfig,
  config: connectionsEntitiesConfig.config,
  elasticsearchApiKey:
    connectionsEntitiesElasticsearchApiKey.elasticsearchApiKey,
  elasticsearchConfig:
    connectionsEntitiesElasticsearchConfig.elasticsearchConfig,
  mongodbConfig: connectionsEntitiesMongodbConfig.mongodbConfig,
  smbConfig: connectionsEntitiesSmbConfig.smbConfig,
  sqlConfig: connectionsEntitiesSqlConfig.sqlConfig,
  contract: contractsContract.contract,
  contractStatus: contractsEntitiesContractStatus.contractStatus,
  authenticationConfigurations:
    dbPostgresSeedDataAuthenticationConfigurations.authenticationConfigurations,
  connectionConfigurations:
    dbPostgresSeedDataConnectionConfigurations.connectionConfigurations,
  ehrVendors: dbPostgresSeedDataEhrVendors.ehrVendors,
  medicalCodesPart1:
    dbPostgresSeedDataMedicalCodesMedicalCodesPart1.medicalCodesPart1,
  medicalCodesPart10:
    dbPostgresSeedDataMedicalCodesMedicalCodesPart10.medicalCodesPart10,
  medicalCodesPart2:
    dbPostgresSeedDataMedicalCodesMedicalCodesPart2.medicalCodesPart2,
  medicalCodesPart3:
    dbPostgresSeedDataMedicalCodesMedicalCodesPart3.medicalCodesPart3,
  medicalCodesPart4:
    dbPostgresSeedDataMedicalCodesMedicalCodesPart4.medicalCodesPart4,
  medicalCodesPart5:
    dbPostgresSeedDataMedicalCodesMedicalCodesPart5.medicalCodesPart5,
  medicalCodesPart6:
    dbPostgresSeedDataMedicalCodesMedicalCodesPart6.medicalCodesPart6,
  medicalCodesPart7:
    dbPostgresSeedDataMedicalCodesMedicalCodesPart7.medicalCodesPart7,
  medicalCodesPart8:
    dbPostgresSeedDataMedicalCodesMedicalCodesPart8.medicalCodesPart8,
  medicalCodesPart9:
    dbPostgresSeedDataMedicalCodesMedicalCodesPart9.medicalCodesPart9,
  onboardingSteps: dbPostgresSeedDataOnboardingSteps.onboardingSteps,
  roles: dbPostgresSeedDataRoles.roles,
  securitySettings: dbPostgresSeedDataSecuritySettings.securitySettings,
  tools: dbPostgresSeedDataTools.tools,
  truepayPayers: dbPostgresSeedDataTruepayPayers.truepayPayers,
  emailDigestReports: emailDigestEmailDigestReports.emailDigestReports,
  emailDigestSchedulers: emailDigestEmailDigestSchedulers.emailDigestSchedulers,
  executionSnapshot: executionSnapshotsExecutionSnapshot.executionSnapshot,
  executionStepStatuses:
    executionStepsEntitiesExecutionStepStatuses.executionStepStatuses,
  executionStep: executionStepsExecutionStep.executionStep,
  executionStatuses: executionsEntitiesExecutionStatuses.executionStatuses,
  execution: executionsExecution.execution,
  clinicalNote: masterSchemaEntitiesClinicalNote.clinicalNote,
  dap: masterSchemaEntitiesDap.dap,
  hopi: masterSchemaEntitiesHopi.hopi,
  loop2000A: masterSchemaEntitiesLoop2000A.loop2000A,
  masterSchemaEntitiesLoop2000BPatient:
    masterSchemaEntitiesLoop2000BPatient.patient,
  masterSchemaEntitiesLoop2000BPayer: masterSchemaEntitiesLoop2000BPayer.payer,
  subscriber: masterSchemaEntitiesLoop2000BSubscriber.subscriber,
  loop2000B: masterSchemaEntitiesLoop2000B.loop2000B,
  masterSchemaEntitiesLoop2300Provider:
    masterSchemaEntitiesLoop2300Provider.provider,
  serviceFacility: masterSchemaEntitiesLoop2300ServiceFacility.serviceFacility,
  loop2300: masterSchemaEntitiesLoop2300.loop2300,
  order: masterSchemaEntitiesOrder.order,
  patientEncounter: masterSchemaEntitiesPatientEncounter.patientEncounter,
  physicalExam: masterSchemaEntitiesPhysicalExam.physicalExam,
  policyBotEnrichment:
    masterSchemaEntitiesPolicyBotEnrichment.policyBotEnrichment,
  masterSchemaEntitiesServiceLineCarc: masterSchemaEntitiesServiceLineCarc.carc,
  diagnosisCode: masterSchemaEntitiesServiceLineDiagnosisCode.diagnosisCode,
  masterSchemaEntitiesServiceLineRarc: masterSchemaEntitiesServiceLineRarc.rarc,
  remittance: masterSchemaEntitiesServiceLineRemittance.remittance,
  submission: masterSchemaEntitiesServiceLineSubmission.submission,
  serviceLine: masterSchemaEntitiesServiceLine.serviceLine,
  masterSchema: masterSchemaMasterSchema.masterSchema,
  xFieldDiscoveryVocabularySchema:
    masterSchemaXFieldDiscoveryVocabularySchema.xFieldDiscoveryVocabularySchema,
  organization: organizationsOrganization.organization,
  contractModifier: truepayContractModifier.contractModifier,
  contractProvision: truepayContractProvision.contractProvision,
  contractStandardCharge: truepayContractStandardCharge.contractStandardCharge,
  truepayContract: truepayTruepayContract.truepayContract,
  truepayPayer: truepayTruepayPayer.truepayPayer,
  userActivity: userActivityUserActivity.userActivity,
  userPreference: userPreferencesUserPreference.userPreference,
  authType: usersEntitiesAuthType.authType,
  userRole: usersEntitiesUserRole.userRole,
  user: usersUser.user,
  uxApiCronJobExecutions:
    uxApiCronUxApiCronJobExecutions.uxApiCronJobExecutions,
  uxApiCronJobSchedules: uxApiCronUxApiCronJobSchedules.uxApiCronJobSchedules,
  uxApiCronLeaderLease: uxApiCronUxApiCronLeaderLease.uxApiCronLeaderLease
}

export namespace Schemas {
  export const validators = allSchemas

  type Validators = InferZodSchemas<typeof validators>

  export type AuthenticationConfiguration =
    Validators['authenticationConfiguration']
  export type Profile = Validators['profile']
  export type SamlIdentityProvider = Validators['samlIdentityProvider']
  export type ClaimLogEvent = Validators['claimLogEvent']
  export type ExecutionMetadata = Validators['executionMetadata']
  export type InputOutput = Validators['inputOutput']
  export type ProcessData = Validators['processData']
  export type Claim = Validators['claim']
  export type ClaimEncounters = Validators['claimEncounters']
  export type ClaimServices = Validators['claimServices']
  export type Adjustment = Validators['adjustment']
  export type Analysis = Validators['analysis']
  export type ClaimsEntitiesCarc = Validators['claimsEntitiesCarc']
  export type Citation = Validators['citation']
  export type ClaimAnalysis = Validators['claimAnalysis']
  export type ClaimRecommendation = Validators['claimRecommendation']
  export type Coverage = Validators['coverage']
  export type Diagnosis = Validators['diagnosis']
  export type Encounter = Validators['encounter']
  export type ClaimsEntitiesPatient = Validators['claimsEntitiesPatient']
  export type ClaimsEntitiesPayer = Validators['claimsEntitiesPayer']
  export type PaymentBreakdown = Validators['paymentBreakdown']
  export type Procedure = Validators['procedure']
  export type ClaimsEntitiesProvider = Validators['claimsEntitiesProvider']
  export type ClaimsEntitiesRarc = Validators['claimsEntitiesRarc']
  export type Service = Validators['service']
  export type ServiceDates = Validators['serviceDates']
  export type ServiceRecommendation = Validators['serviceRecommendation']
  export type ServiceRecommendationEnhanced =
    Validators['serviceRecommendationEnhanced']
  export type Transaction = Validators['transaction']
  export type Connection = Validators['connection']
  export type ApiAuth = Validators['apiAuth']
  export type ApiAuthApiKey = Validators['apiAuthApiKey']
  export type ApiAuthBasic = Validators['apiAuthBasic']
  export type ApiAuthBearer = Validators['apiAuthBearer']
  export type ApiAuthNone = Validators['apiAuthNone']
  export type ApiAuthOauth2ClientCredentials =
    Validators['apiAuthOauth2ClientCredentials']
  export type ApiConfig = Validators['apiConfig']
  export type ApiResponseAssertion = Validators['apiResponseAssertion']
  export type ApiTestConfig = Validators['apiTestConfig']
  export type Config = Validators['config']
  export type ElasticsearchApiKey = Validators['elasticsearchApiKey']
  export type ElasticsearchConfig = Validators['elasticsearchConfig']
  export type MongodbConfig = Validators['mongodbConfig']
  export type SmbConfig = Validators['smbConfig']
  export type SqlConfig = Validators['sqlConfig']
  export type Contract = Validators['contract']
  export type ContractStatus = Validators['contractStatus']
  export type AuthenticationConfigurations =
    Validators['authenticationConfigurations']
  export type ConnectionConfigurations = Validators['connectionConfigurations']
  export type EhrVendors = Validators['ehrVendors']
  export type MedicalCodesPart1 = Validators['medicalCodesPart1']
  export type MedicalCodesPart10 = Validators['medicalCodesPart10']
  export type MedicalCodesPart2 = Validators['medicalCodesPart2']
  export type MedicalCodesPart3 = Validators['medicalCodesPart3']
  export type MedicalCodesPart4 = Validators['medicalCodesPart4']
  export type MedicalCodesPart5 = Validators['medicalCodesPart5']
  export type MedicalCodesPart6 = Validators['medicalCodesPart6']
  export type MedicalCodesPart7 = Validators['medicalCodesPart7']
  export type MedicalCodesPart8 = Validators['medicalCodesPart8']
  export type MedicalCodesPart9 = Validators['medicalCodesPart9']
  export type OnboardingSteps = Validators['onboardingSteps']
  export type Roles = Validators['roles']
  export type SecuritySettings = Validators['securitySettings']
  export type Tools = Validators['tools']
  export type TruepayPayers = Validators['truepayPayers']
  export type EmailDigestReports = Validators['emailDigestReports']
  export type EmailDigestSchedulers = Validators['emailDigestSchedulers']
  export type ExecutionSnapshot = Validators['executionSnapshot']
  export type ExecutionStepStatuses = Validators['executionStepStatuses']
  export type ExecutionStep = Validators['executionStep']
  export type ExecutionStatuses = Validators['executionStatuses']
  export type Execution = Validators['execution']
  export type ClinicalNote = Validators['clinicalNote']
  export type Dap = Validators['dap']
  export type Hopi = Validators['hopi']
  export type Loop2000A = Validators['loop2000A']
  export type MasterSchemaEntitiesLoop2000BPatient =
    Validators['masterSchemaEntitiesLoop2000BPatient']
  export type MasterSchemaEntitiesLoop2000BPayer =
    Validators['masterSchemaEntitiesLoop2000BPayer']
  export type Subscriber = Validators['subscriber']
  export type Loop2000B = Validators['loop2000B']
  export type MasterSchemaEntitiesLoop2300Provider =
    Validators['masterSchemaEntitiesLoop2300Provider']
  export type ServiceFacility = Validators['serviceFacility']
  export type Loop2300 = Validators['loop2300']
  export type Order = Validators['order']
  export type PatientEncounter = Validators['patientEncounter']
  export type PhysicalExam = Validators['physicalExam']
  export type PolicyBotEnrichment = Validators['policyBotEnrichment']
  export type MasterSchemaEntitiesServiceLineCarc =
    Validators['masterSchemaEntitiesServiceLineCarc']
  export type DiagnosisCode = Validators['diagnosisCode']
  export type MasterSchemaEntitiesServiceLineRarc =
    Validators['masterSchemaEntitiesServiceLineRarc']
  export type Remittance = Validators['remittance']
  export type Submission = Validators['submission']
  export type ServiceLine = Validators['serviceLine']
  export type MasterSchema = Validators['masterSchema']
  export type XFieldDiscoveryVocabularySchema =
    Validators['xFieldDiscoveryVocabularySchema']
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
