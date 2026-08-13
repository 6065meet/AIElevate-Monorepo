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
import type { ClaimController } from '@/src/controllers/ClaimController'
import type { ClaimsV2Controller } from '@/src/controllers/ClaimsV2Controller'
import type { ConnectionController } from '@/src/controllers/ConnectionController'
import type { ContractsController } from '@/src/controllers/ContractsController'
import type { EmailDigestController } from '@/src/controllers/EmailDigestController'
import type { EncounterController } from '@/src/controllers/EncounterController'
import type { EntraController } from '@/src/controllers/EntraController'
import type { InternalUserController } from '@/src/controllers/internal/InternalUserController'
import type { KpiController } from '@/src/controllers/KpiController'
import type { OnboardingController } from '@/src/controllers/OnboardingController'
import type { OrganizationsController } from '@/src/controllers/OrganizationsController'
import type { PdfController } from '@/src/controllers/PdfController'
import type { ProductSetupController } from '@/src/controllers/ProductSetupController'
import type { ReportController } from '@/src/controllers/ReportController'
import type { SecurityController } from '@/src/controllers/SecurityController'
import type { ServiceController } from '@/src/controllers/ServiceController'
import type { UserController } from '@/src/controllers/UserController'
import type { UserManagementController } from '@/src/controllers/UserManagementController'
import type { UserPreferencesController } from '@/src/controllers/UserPreferencesController'
import type { ILaunchDarklyClient } from '@/src/lib/LaunchDarkly/LaunchDarklyClient'
import type { createLogger } from '@/src/lib/logger'
import type { EntraManager } from '@/src/managers/EntraManager'
import type { OnboardingManager } from '@/src/managers/OnboardingManager'
import type { ReportManager } from '@/src/managers/ReportManager'
import type { AccessControlService } from '@/src/services/AccessControlService'
import type { AuthenticationService } from '@/src/services/AuthenticationService'
import type { AuthHelperService } from '@/src/services/AuthHelperService'
import type { DataService } from '@/src/services/DataService'
import type { EHRConnectionService } from '@/src/services/EHRConnectionService'
import type { EntraService } from '@/src/services/EntraService'
import type { FileUserService } from '@/src/services/FileUserService'
import type { KpiHelperService } from '@/src/services/KpiHelperService'
import type { KpiService } from '@/src/services/KpiService'
import type { KpiWelcomeService } from '@/src/services/KpiWelcomeService'
import type { MagicLinkService } from '@/src/services/MagicLinkService'
import type { ProductSetupService } from '@/src/services/ProductSetupService'
import type { RestService } from '@/src/services/RestService'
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
  encounterController: EncounterController
  connectionController: ConnectionController
  contractsController: ContractsController
  emailDigestController: EmailDigestController
  entraController: EntraController
  kpiController: KpiController
  onboardingController: OnboardingController
  organizationsController: OrganizationsController
  pdfController: PdfController
  reportController: ReportController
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
  cronLeaderElectionService: CronLeaderElectionService
  dataService: DataService
  ehrConnectionService: EHRConnectionService
  entraService: EntraService
  fileUserService: FileUserService
  kpiHelperService: KpiHelperService
  kpiService: KpiService
  kpiWelcomeService: KpiWelcomeService
  magicLinkService: MagicLinkService
  restService: RestService
  userService: UserService
  workflowService: WorkflowService
  productSetupService: ProductSetupService
  cronService: CronService

  // Managers
  entraManager: EntraManager
  onboardingManager: OnboardingManager
  reportManager: ReportManager

  // Internal
  internalUserController: InternalUserController
}

/**
 * Full environment.
 */
export interface IEnvironment extends IBaseEnvironment {}
