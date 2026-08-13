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
import { AuthController } from '@/src/controllers/AuthController'
import { AuthEntraConfigurationController } from '@/src/controllers/AuthEntraConfigurationController'
import { ClaimController } from '@/src/controllers/ClaimController'
import { ClaimsV2Controller } from '@/src/controllers/ClaimsV2Controller'
import { ConnectionController } from '@/src/controllers/ConnectionController'
import { ContractsController } from '@/src/controllers/ContractsController'
import { EmailDigestController } from '@/src/controllers/EmailDigestController'
import { EncounterController } from '@/src/controllers/EncounterController'
import { FeedbackController } from '@/src/controllers/FeedbackController'
import { InternalUserController } from '@/src/controllers/internal/InternalUserController'
import { KpiController } from '@/src/controllers/KpiController'
import { OrganizationsController } from '@/src/controllers/OrganizationsController'
import { PdfController } from '@/src/controllers/PdfController'
import { ProductSetupController } from '@/src/controllers/ProductSetupController'
import { SamlConfigurationController } from '@/src/controllers/SamlConfigurationController'
import { SamlController } from '@/src/controllers/SamlController'
import { SecurityController } from '@/src/controllers/SecurityController'
import { ServiceController } from '@/src/controllers/ServiceController'
import { UserController } from '@/src/controllers/UserController'
import { UserManagementController } from '@/src/controllers/UserManagementController'
import { UserPreferencesController } from '@/src/controllers/UserPreferencesController'
import type { IBaseEnvironment, IEnvironment } from '@/src/environment/types'
import {
  createAuthenticationErrorInterceptor,
  createBadGatewayErrorInterceptor,
  createForbiddenErrorInterceptor,
  createNotFoundErrorInterceptor,
  createServiceUnavailableInterceptor,
  createValidationErrorInterceptor
} from '@/src/lib/interceptors'
import {
  type ILaunchDarklyClient,
  LaunchDarklyClient
} from '@/src/lib/LaunchDarkly/LaunchDarklyClient'
import { createLogger } from '@/src/lib/logger'
import { AccessControlService } from '@/src/services/AccessControlService'
import { AuthEntraConfigurationService } from '@/src/services/AuthEntraConfigurationService'
import { AuthenticationService } from '@/src/services/AuthenticationService'
import { AuthHelperService } from '@/src/services/AuthHelperService'
import { ClaimEdiService } from '@/src/services/ClaimEdiService'
import { ClaimsV2Service } from '@/src/services/ClaimsV2Service'
import { ContractService } from '@/src/services/ContractService'
import { DataService } from '@/src/services/DataService'
import { EHRConnectionService } from '@/src/services/EHRConnectionService'
import { EmailDigestPoliciesService } from '@/src/services/EmailDigestPoliciesService'
import { EncounterService } from '@/src/services/EncounterService'
import { KpiHelperService } from '@/src/services/KpiHelperService'
import { KpiService } from '@/src/services/KpiService'
import { KpiWelcomeService } from '@/src/services/KpiWelcomeService'
import { MagicLinkService } from '@/src/services/MagicLinkService'
import { OrganizationService } from '@/src/services/OrganizationService'
import { ProductSetupService } from '@/src/services/ProductSetupService'
import { RecoveryTimelineService } from '@/src/services/RecoveryTimelineService'
import { RelationalDataService } from '@/src/services/RelationalDataService'
import { RestService } from '@/src/services/RestService'
import { SamlConfigurationService } from '@/src/services/SamlConfigurationService'
import { SamlService } from '@/src/services/SamlService'
import { ServiceV2Service } from '@/src/services/ServiceV2Service'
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
  public authController: AuthController
  public authEntraConfigurationController: AuthEntraConfigurationController
  public samlController: SamlController
  public samlConfigurationController: SamlConfigurationController
  public claimController: ClaimController
  public claimsV2Controller: ClaimsV2Controller
  public encounterController: EncounterController
  public connectionController: ConnectionController
  public contractsController: ContractsController
  public emailDigestController: EmailDigestController
  public feedbackController: FeedbackController
  public kpiController: KpiController
  public organizationsController: OrganizationsController
  public pdfController: PdfController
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
  public authEntraConfigurationService: AuthEntraConfigurationService
  public claimEdiService: ClaimEdiService
  public claimsV2Service: ClaimsV2Service
  public serviceV2Service: ServiceV2Service
  public contractService: ContractService
  public cronLeaderElectionService: CronLeaderElectionService
  public dataService: DataService
  public ehrConnectionService: EHRConnectionService
  public encounterService: EncounterService
  public emailDigestPoliciesService: EmailDigestPoliciesService
  public kpiHelperService: KpiHelperService
  public kpiService: KpiService
  public kpiWelcomeService: KpiWelcomeService
  public magicLinkService: MagicLinkService
  public organizationService: OrganizationService
  public samlService: SamlService
  public samlConfigurationService: SamlConfigurationService
  public restService: RestService
  public userService: UserService
  public recoveryTimelineService: RecoveryTimelineService
  public relationalDataService: RelationalDataService
  public workflowService: WorkflowService
  public productSetupService: ProductSetupService
  public cronService: CronService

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
        .registerInterceptor(createForbiddenErrorInterceptor(this))
        .registerInterceptor(createBadGatewayErrorInterceptor(this))
    this.passport = baseEnvironment?.passport || passport
    this.passportAzureAd = {
      OIDCStrategy:
        baseEnvironment?.passportAzureAd?.OIDCStrategy || OIDCStrategy
    }
    this.mailService = sgMail
    this.launchDarklyClient = LaunchDarklyClient.createInstance(this)

    // Initialize Controllers
    this.authController =
      baseEnvironment?.authController || new AuthController(this)
    this.authEntraConfigurationController =
      baseEnvironment?.authEntraConfigurationController ||
      new AuthEntraConfigurationController(this)
    this.samlController =
      baseEnvironment?.samlController || new SamlController(this)
    this.samlConfigurationController =
      baseEnvironment?.samlConfigurationController ||
      new SamlConfigurationController(this)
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
    this.feedbackController =
      baseEnvironment?.feedbackController || new FeedbackController(this)
    this.kpiController =
      baseEnvironment?.kpiController || new KpiController(this)
    this.organizationsController =
      baseEnvironment?.organizationsController ||
      new OrganizationsController(this)
    this.pdfController =
      baseEnvironment?.pdfController || new PdfController(this)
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
    this.authEntraConfigurationService =
      baseEnvironment?.authEntraConfigurationService ||
      new AuthEntraConfigurationService(this)
    this.claimEdiService =
      baseEnvironment?.claimEdiService || new ClaimEdiService(this)
    this.claimsV2Service =
      baseEnvironment?.claimsV2Service || new ClaimsV2Service(this)
    this.serviceV2Service =
      baseEnvironment?.serviceV2Service || new ServiceV2Service(this)
    this.contractService =
      baseEnvironment?.contractService || new ContractService(this)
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
    this.encounterService =
      baseEnvironment?.encounterService || new EncounterService(this)
    this.emailDigestPoliciesService =
      baseEnvironment?.emailDigestPoliciesService ||
      new EmailDigestPoliciesService(this)
    this.kpiHelperService =
      baseEnvironment?.kpiHelperService || new KpiHelperService(this)
    this.kpiService = baseEnvironment?.kpiService || new KpiService(this)
    this.kpiWelcomeService =
      baseEnvironment?.kpiWelcomeService || new KpiWelcomeService(this)
    this.magicLinkService =
      baseEnvironment?.magicLinkService || new MagicLinkService(this)
    this.samlService = baseEnvironment?.samlService || new SamlService(this)
    this.samlConfigurationService =
      baseEnvironment?.samlConfigurationService ||
      new SamlConfigurationService(this)
    this.organizationService =
      baseEnvironment?.organizationService || new OrganizationService(this)
    this.restService = baseEnvironment?.restService || new RestService(this)
    this.userService = baseEnvironment?.userService || new UserService(this)
    this.recoveryTimelineService =
      baseEnvironment?.recoveryTimelineService ||
      new RecoveryTimelineService(this)
    this.relationalDataService =
      baseEnvironment?.relationalDataService || new RelationalDataService(this)
    this.workflowService =
      baseEnvironment?.workflowService || new WorkflowService(this)
    this.productSetupService =
      baseEnvironment?.productSetupService || new ProductSetupService(this)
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
      authController: this.authController,
      authEntraConfigurationController: this.authEntraConfigurationController,
      samlController: this.samlController,
      samlConfigurationController: this.samlConfigurationController,
      claimController: this.claimController,
      claimsV2Controller: this.claimsV2Controller,
      encounterController: this.encounterController,
      connectionController: this.connectionController,
      contractsController: this.contractsController,
      emailDigestController: this.emailDigestController,
      feedbackController: this.feedbackController,
      kpiController: this.kpiController,
      organizationsController: this.organizationsController,
      pdfController: this.pdfController,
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
      authEntraConfigurationService: this.authEntraConfigurationService,
      claimEdiService: this.claimEdiService,
      claimsV2Service: this.claimsV2Service,
      serviceV2Service: this.serviceV2Service,
      contractService: this.contractService,
      cronLeaderElectionService: this.cronLeaderElectionService,
      dataService: this.dataService,
      ehrConnectionService: this.ehrConnectionService,
      encounterService: this.encounterService,
      emailDigestPoliciesService: this.emailDigestPoliciesService,
      kpiHelperService: this.kpiHelperService,
      kpiService: this.kpiService,
      kpiWelcomeService: this.kpiWelcomeService,
      magicLinkService: this.magicLinkService,
      samlService: this.samlService,
      samlConfigurationService: this.samlConfigurationService,
      organizationService: this.organizationService,
      restService: this.restService,
      userService: this.userService,
      recoveryTimelineService: this.recoveryTimelineService,
      relationalDataService: this.relationalDataService,
      workflowService: this.workflowService,
      productSetupService: this.productSetupService,
      cronService: this.cronService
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

    // Initialize MagicLink token storage
    this.magicLinkService.initializeTokenStorage()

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
