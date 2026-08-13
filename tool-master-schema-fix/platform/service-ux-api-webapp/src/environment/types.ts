import type { MailService } from '@sendgrid/mail'
import type { PassportStatic } from 'passport'
import type { OIDCStrategy } from 'passport-azure-ad'
import type { FetchClientInstance } from '@/library-common-resources/http'
import type {
  CronLeaderElectionService,
  CronService
} from '@/library-common-resources/services'
import type { AppConfig } from '@/src/config'
import type { ConfigEntity } from '@/src/config/ConfigEntity'
import type { AuthController } from '@/src/controllers/AuthController'
import type { AuthEntraConfigurationController } from '@/src/controllers/AuthEntraConfigurationController'
import type { ClaimController } from '@/src/controllers/ClaimController'
import type { ClaimsV2Controller } from '@/src/controllers/ClaimsV2Controller'
import type { ConnectionController } from '@/src/controllers/ConnectionController'
import type { ContractsController } from '@/src/controllers/ContractsController'
import type { EmailDigestController } from '@/src/controllers/EmailDigestController'
import type { EncounterController } from '@/src/controllers/EncounterController'
import type { FeedbackController } from '@/src/controllers/FeedbackController'
import type { InternalUserController } from '@/src/controllers/internal/InternalUserController'
import type { KpiController } from '@/src/controllers/KpiController'
import type { OrganizationsController } from '@/src/controllers/OrganizationsController'
import type { PdfController } from '@/src/controllers/PdfController'
import type { ProductSetupController } from '@/src/controllers/ProductSetupController'
import type { SamlConfigurationController } from '@/src/controllers/SamlConfigurationController'
import type { SamlController } from '@/src/controllers/SamlController'
import type { SecurityController } from '@/src/controllers/SecurityController'
import type { ServiceController } from '@/src/controllers/ServiceController'
import type { UserController } from '@/src/controllers/UserController'
import type { UserManagementController } from '@/src/controllers/UserManagementController'
import type { UserPreferencesController } from '@/src/controllers/UserPreferencesController'
import type { ILaunchDarklyClient } from '@/src/lib/LaunchDarkly/LaunchDarklyClient'
import type { createLogger } from '@/src/lib/logger'
import type { AccessControlService } from '@/src/services/AccessControlService'
import type { AuthEntraConfigurationService } from '@/src/services/AuthEntraConfigurationService'
import type { AuthenticationService } from '@/src/services/AuthenticationService'
import type { AuthHelperService } from '@/src/services/AuthHelperService'
import type { ClaimEdiService } from '@/src/services/ClaimEdiService'
import type { ClaimsV2Service } from '@/src/services/ClaimsV2Service'
import type { ContractService } from '@/src/services/ContractService'
import type { DataService } from '@/src/services/DataService'
import type { EHRConnectionService } from '@/src/services/EHRConnectionService'
import type { EmailDigestPoliciesService } from '@/src/services/EmailDigestPoliciesService'
import type { EncounterService } from '@/src/services/EncounterService'
import type { KpiHelperService } from '@/src/services/KpiHelperService'
import type { KpiService } from '@/src/services/KpiService'
import type { KpiWelcomeService } from '@/src/services/KpiWelcomeService'
import type { MagicLinkService } from '@/src/services/MagicLinkService'
import type { OrganizationService } from '@/src/services/OrganizationService'
import type { ProductSetupService } from '@/src/services/ProductSetupService'
import type { RecoveryTimelineService } from '@/src/services/RecoveryTimelineService'
import type { RelationalDataService } from '@/src/services/RelationalDataService'
import type { RestService } from '@/src/services/RestService'
import type { SamlConfigurationService } from '@/src/services/SamlConfigurationService'
import type { SamlService } from '@/src/services/SamlService'
import type { ServiceV2Service } from '@/src/services/ServiceV2Service'
import type { UserService } from '@/src/services/UserService'
import type { WorkflowService } from '@/src/services/WorkflowService'

/**
 * Base environment without request-specific data.
 */
export interface IBaseEnvironment {
  appConfig: AppConfig
  appConfigEntity: ConfigEntity
  logger: ReturnType<typeof createLogger>
  fetchClient: FetchClientInstance
  passport: PassportStatic
  passportAzureAd: {
    OIDCStrategy: typeof OIDCStrategy
  }
  mailService: MailService
  launchDarklyClient: ILaunchDarklyClient

  // Controllers
  claimController: ClaimController
  claimsV2Controller: ClaimsV2Controller
  authController: AuthController
  authEntraConfigurationController: AuthEntraConfigurationController
  samlController: SamlController
  samlConfigurationController: SamlConfigurationController
  encounterController: EncounterController
  connectionController: ConnectionController
  contractsController: ContractsController
  emailDigestController: EmailDigestController
  feedbackController: FeedbackController
  kpiController: KpiController
  organizationsController: OrganizationsController
  pdfController: PdfController
  securityController: SecurityController
  serviceController: ServiceController
  userController: UserController
  userPreferencesController: UserPreferencesController
  userManagementController: UserManagementController
  productSetupController: ProductSetupController

  // Services
  accessControlService: AccessControlService
  authenticationService: AuthenticationService
  authHelperService: AuthHelperService
  authEntraConfigurationService: AuthEntraConfigurationService
  claimEdiService: ClaimEdiService
  claimsV2Service: ClaimsV2Service
  serviceV2Service: ServiceV2Service
  contractService: ContractService
  cronLeaderElectionService: CronLeaderElectionService
  dataService: DataService
  ehrConnectionService: EHRConnectionService
  encounterService: EncounterService
  emailDigestPoliciesService: EmailDigestPoliciesService
  kpiHelperService: KpiHelperService
  kpiService: KpiService
  kpiWelcomeService: KpiWelcomeService
  magicLinkService: MagicLinkService
  organizationService: OrganizationService
  samlService: SamlService
  samlConfigurationService: SamlConfigurationService
  restService: RestService
  userService: UserService
  recoveryTimelineService: RecoveryTimelineService
  relationalDataService: RelationalDataService
  workflowService: WorkflowService
  productSetupService: ProductSetupService
  cronService: CronService

  // Internal
  internalUserController: InternalUserController
}

/**
 * Full environment.
 */
export interface IEnvironment extends IBaseEnvironment {}
