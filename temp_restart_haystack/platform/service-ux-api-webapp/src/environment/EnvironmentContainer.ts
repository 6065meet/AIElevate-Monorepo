import sgMail, { type MailService } from '@sendgrid/mail'
import type { PassportStatic } from 'passport'
import passport from 'passport'
import { OIDCStrategy } from 'passport-azure-ad'
import type { FetchClientInstance } from '@/library-common-resources/http'
import { FetchClient } from '@/library-common-resources/http'
import {
  CronLeaderElectionService,
  CronService
} from '@/library-common-resources/services'
import { type AppConfig, appConfig, type EsIndex } from '@/src/config'
import { ConfigEntity } from '@/src/config/ConfigEntity'
import { registerAllCronJobs } from '@/src/config/cronJobs'
import { ClaimController } from '@/src/controllers/ClaimController'
import { ClaimsV2Controller } from '@/src/controllers/ClaimsV2Controller'
import { ConnectionController } from '@/src/controllers/ConnectionController'
import { ContractsController } from '@/src/controllers/ContractsController'
import { EmailDigestController } from '@/src/controllers/EmailDigestController'
import { EncounterController } from '@/src/controllers/EncounterController'
import { EntraController } from '@/src/controllers/EntraController'
import { InternalUserController } from '@/src/controllers/internal/InternalUserController'
import { KpiController } from '@/src/controllers/KpiController'
import { OnboardingController } from '@/src/controllers/OnboardingController'
import { OrganizationsController } from '@/src/controllers/OrganizationsController'
import { PdfController } from '@/src/controllers/PdfController'
import { ProductSetupController } from '@/src/controllers/ProductSetupController'
import { ReportController } from '@/src/controllers/ReportController'
import { SecurityController } from '@/src/controllers/SecurityController'
import { ServiceController } from '@/src/controllers/ServiceController'
import { UserController } from '@/src/controllers/UserController'
import { UserManagementController } from '@/src/controllers/UserManagementController'
import { UserPreferencesController } from '@/src/controllers/UserPreferencesController'
import type { IBaseEnvironment, IEnvironment } from '@/src/environment/types'
import {
  createAuthenticationErrorInterceptor,
  createBadGatewayErrorInterceptor,
  createNotFoundErrorInterceptor,
  createServiceUnavailableInterceptor,
  createValidationErrorInterceptor
} from '@/src/lib/interceptors'
import {
  type ILaunchDarklyClient,
  LaunchDarklyClient
} from '@/src/lib/LaunchDarkly/LaunchDarklyClient'
import { createLogger } from '@/src/lib/logger'
import { EntraManager } from '@/src/managers/EntraManager'
import { OnboardingManager } from '@/src/managers/OnboardingManager'
import { ReportManager } from '@/src/managers/ReportManager'
import { AccessControlService } from '@/src/services/AccessControlService'
import { AuthenticationService } from '@/src/services/AuthenticationService'
import { AuthHelperService } from '@/src/services/AuthHelperService'
import { DataService } from '@/src/services/DataService'
import { EHRConnectionService } from '@/src/services/EHRConnectionService'
import { EntraService } from '@/src/services/EntraService'
import { FileUserService } from '@/src/services/FileUserService'
import { KpiHelperService } from '@/src/services/KpiHelperService'
import { KpiService } from '@/src/services/KpiService'
import { KpiWelcomeService } from '@/src/services/KpiWelcomeService'
import { MagicLinkService } from '@/src/services/MagicLinkService'
import { ProductSetupService } from '@/src/services/ProductSetupService'
import { RestService } from '@/src/services/RestService'
import { UserService } from '@/src/services/UserService'
import { WorkflowService } from '@/src/services/WorkflowService'

/**
 * Container for environment-aware instances.
 */
export class EnvironmentContainer {
  public appConfig: AppConfig
  public appConfigEntity: ConfigEntity
  public logger: ReturnType<typeof createLogger>
  public fetchClient: FetchClientInstance
  public passport: PassportStatic
  public passportAzureAd: {
    OIDCStrategy: typeof OIDCStrategy
  }
  public mailService: MailService
  public launchDarklyClient: ILaunchDarklyClient

  // Controllers
  public claimController: ClaimController
  public claimsV2Controller: ClaimsV2Controller
  public encounterController: EncounterController
  public connectionController: ConnectionController
  public contractsController: ContractsController
  public emailDigestController: EmailDigestController
  public entraController: EntraController
  public kpiController: KpiController
  public onboardingController: OnboardingController
  public organizationsController: OrganizationsController
  public pdfController: PdfController
  public reportController: ReportController
  public securityController: SecurityController
  public serviceController: ServiceController
  public userController: UserController
  public internalUserController: InternalUserController
  public userPreferencesController: UserPreferencesController
  public userManagementController: UserManagementController
  public productSetupController: ProductSetupController

  // Services
  public accessControlService: AccessControlService
  public authenticationService: AuthenticationService
  public authHelperService: AuthHelperService
  public cronLeaderElectionService: CronLeaderElectionService
  public dataService: DataService
  public ehrConnectionService: EHRConnectionService
  public entraService: EntraService
  public fileUserService: FileUserService
  public kpiHelperService: KpiHelperService
  public kpiService: KpiService
  public kpiWelcomeService: KpiWelcomeService
  public magicLinkService: MagicLinkService
  public restService: RestService
  public userService: UserService
  public workflowService: WorkflowService
  public productSetupService: ProductSetupService
  public cronService: CronService

  // Managers
  public entraManager: EntraManager
  public onboardingManager: OnboardingManager
  public reportManager: ReportManager

  constructor(baseEnvironment?: Partial<IBaseEnvironment>) {
    // Initialize tooling
    this.appConfig = baseEnvironment?.appConfig || appConfig
    this.appConfigEntity =
      baseEnvironment?.appConfigEntity || new ConfigEntity(this.appConfig, {})
    this.logger = baseEnvironment?.logger || createLogger()
    this.fetchClient =
      baseEnvironment?.fetchClient ||
      new FetchClient()
        .registerInterceptor(createServiceUnavailableInterceptor(this))
        .registerInterceptor(createValidationErrorInterceptor(this))
        .registerInterceptor(createNotFoundErrorInterceptor(this))
        .registerInterceptor(createAuthenticationErrorInterceptor(this))
        .registerInterceptor(createBadGatewayErrorInterceptor(this))
    this.passport = baseEnvironment?.passport || passport
    this.passportAzureAd = {
      OIDCStrategy:
        baseEnvironment?.passportAzureAd?.OIDCStrategy || OIDCStrategy
    }
    this.mailService = sgMail
    this.launchDarklyClient = LaunchDarklyClient.createInstance(this)

    // Initialize Controllers
    this.claimController =
      baseEnvironment?.claimController || new ClaimController(this)
    this.claimsV2Controller =
      baseEnvironment?.claimsV2Controller || new ClaimsV2Controller(this)
    this.encounterController =
      baseEnvironment?.encounterController || new EncounterController(this)
    this.connectionController =
      baseEnvironment?.connectionController || new ConnectionController(this)
    this.contractsController =
      baseEnvironment?.contractsController || new ContractsController(this)
    this.emailDigestController =
      baseEnvironment?.emailDigestController || new EmailDigestController(this)
    this.entraController =
      baseEnvironment?.entraController || new EntraController(this)
    this.kpiController =
      baseEnvironment?.kpiController || new KpiController(this)
    this.onboardingController =
      baseEnvironment?.onboardingController || new OnboardingController(this)
    this.organizationsController =
      baseEnvironment?.organizationsController ||
      new OrganizationsController(this)
    this.pdfController =
      baseEnvironment?.pdfController || new PdfController(this)
    this.reportController =
      baseEnvironment?.reportController || new ReportController(this)
    this.securityController =
      baseEnvironment?.securityController || new SecurityController(this)
    this.serviceController =
      baseEnvironment?.serviceController || new ServiceController(this)
    this.userController =
      baseEnvironment?.userController || new UserController(this)
    this.internalUserController =
      baseEnvironment?.internalUserController ||
      new InternalUserController(this)
    this.userPreferencesController =
      baseEnvironment?.userPreferencesController ||
      new UserPreferencesController(this)
    this.userManagementController =
      baseEnvironment?.userManagementController ||
      new UserManagementController(this)
    this.productSetupController =
      baseEnvironment?.productSetupController ||
      new ProductSetupController(this)

    // Initialize Services
    this.accessControlService =
      baseEnvironment?.accessControlService || new AccessControlService(this)
    this.authenticationService =
      baseEnvironment?.authenticationService || new AuthenticationService(this)
    this.authHelperService =
      baseEnvironment?.authHelperService || new AuthHelperService(this)
    this.dataService = baseEnvironment?.dataService || new DataService(this)

    // Adapter function to bridge type mismatch between ConfigEntity.getEsIndex and common library
    const getEsIndex = (index: string): string =>
      this.appConfigEntity.getEsIndex(index as EsIndex)

    this.cronLeaderElectionService =
      baseEnvironment?.cronLeaderElectionService ||
      new CronLeaderElectionService({
        serviceName: 'service-ux-api-webapp',
        dataService: this.dataService,
        logger: this.logger,
        getEsIndex
      })
    this.cronService =
      baseEnvironment?.cronService ||
      new CronService({
        serviceName: 'service-ux-api-webapp',
        dataService: this.dataService,
        logger: this.logger,
        getEsIndex,
        cronEnabled: this.appConfig.cron.enabled,
        leaderElectionEnabled: this.appConfig.cron.leaderElectionEnabled,
        leaderElectionService: this.cronLeaderElectionService
      })
    this.ehrConnectionService =
      baseEnvironment?.ehrConnectionService || new EHRConnectionService(this)
    this.entraService = baseEnvironment?.entraService || new EntraService(this)
    this.fileUserService =
      baseEnvironment?.fileUserService || new FileUserService(this)
    this.kpiHelperService =
      baseEnvironment?.kpiHelperService || new KpiHelperService(this)
    this.kpiService = baseEnvironment?.kpiService || new KpiService(this)
    this.kpiWelcomeService =
      baseEnvironment?.kpiWelcomeService || new KpiWelcomeService(this)
    this.magicLinkService =
      baseEnvironment?.magicLinkService || new MagicLinkService(this)
    this.restService = baseEnvironment?.restService || new RestService(this)
    this.userService = baseEnvironment?.userService || new UserService(this)
    this.workflowService =
      baseEnvironment?.workflowService || new WorkflowService(this)
    this.productSetupService =
      baseEnvironment?.productSetupService || new ProductSetupService(this)

    // Initialize Managers
    this.entraManager = baseEnvironment?.entraManager || new EntraManager(this)
    this.onboardingManager =
      baseEnvironment?.onboardingManager || new OnboardingManager(this)
    this.reportManager =
      baseEnvironment?.reportManager || new ReportManager(this)
  }

  /**
   * Returns the base environment without request-specific data.
   */
  getBaseEnvironment(): IBaseEnvironment {
    return {
      logger: this.logger,
      appConfig: this.appConfig,
      appConfigEntity: this.appConfigEntity,
      fetchClient: this.fetchClient,
      passport: this.passport,
      passportAzureAd: this.passportAzureAd,
      mailService: this.mailService,
      launchDarklyClient: this.launchDarklyClient,

      // Controllers
      claimController: this.claimController,
      claimsV2Controller: this.claimsV2Controller,
      encounterController: this.encounterController,
      connectionController: this.connectionController,
      contractsController: this.contractsController,
      emailDigestController: this.emailDigestController,
      entraController: this.entraController,
      kpiController: this.kpiController,
      onboardingController: this.onboardingController,
      organizationsController: this.organizationsController,
      pdfController: this.pdfController,
      reportController: this.reportController,
      securityController: this.securityController,
      serviceController: this.serviceController,
      userController: this.userController,
      internalUserController: this.internalUserController,
      userPreferencesController: this.userPreferencesController,
      userManagementController: this.userManagementController,
      productSetupController: this.productSetupController,

      // Services
      accessControlService: this.accessControlService,
      authenticationService: this.authenticationService,
      authHelperService: this.authHelperService,
      cronLeaderElectionService: this.cronLeaderElectionService,
      dataService: this.dataService,
      ehrConnectionService: this.ehrConnectionService,
      entraService: this.entraService,
      fileUserService: this.fileUserService,
      kpiHelperService: this.kpiHelperService,
      kpiService: this.kpiService,
      kpiWelcomeService: this.kpiWelcomeService,
      magicLinkService: this.magicLinkService,
      restService: this.restService,
      userService: this.userService,
      workflowService: this.workflowService,
      productSetupService: this.productSetupService,
      cronService: this.cronService,

      // Managers
      entraManager: this.entraManager,
      onboardingManager: this.onboardingManager,
      reportManager: this.reportManager
    }
  }

  /**
   * Actions post instantiations.
   * Can be different based on the environment (e.g., test vs production).
   */
  async init(): Promise<this> {
    // Initialize LaunchDarkly client
    await this.launchDarklyClient.waitForInitialization()

    // Initialize access control configuration
    await this.accessControlService.refreshConfig()

    // Initialize on-prem flag
    await this.productSetupService.isOnPrem()

    // Initialize MagicLink token storage
    this.magicLinkService.initializeTokenStorage()

    // Initialize user storage
    this.fileUserService.initializeStorage()

    // Register and initialize cron jobs
    registerAllCronJobs(this)
    await this.cronService.initialize()

    return this
  }

  /**
   * Returns the full environment including request-specific data.
   */
  getEnvironment(): IEnvironment {
    return this.getBaseEnvironment()
  }
}
