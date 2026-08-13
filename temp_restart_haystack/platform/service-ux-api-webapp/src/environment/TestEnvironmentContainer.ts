import { MailService } from '@sendgrid/mail'
import type { PassportStatic } from 'passport'
import passport from 'passport'
import type { OIDCStrategy } from 'passport-azure-ad'
import type {
  FetchClient,
  FetchClientInstance
} from '@/library-common-resources/http'
import { MockedFetchClient } from '@/library-common-resources/http'
import {
  CronLeaderElectionService,
  CronService
} from '@/library-common-resources/services'
import type { PartialDeep } from '@/library-common-resources/types/helpers'
import { deepMerge } from '@/library-common-resources/utils/mergers/deepMerge'
import { type AppConfig, appConfig, type EsIndex } from '@/src/config'
import { ConfigEntity } from '@/src/config/ConfigEntity'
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
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import type { IBaseEnvironment, IEnvironment } from '@/src/environment/types'
import {
  createProxyWithSpies,
  type ProxyWithSpies
} from '@/src/lib/createProxyWithSpies'
import type { ILaunchDarklyClient } from '@/src/lib/LaunchDarkly/LaunchDarklyClient'
import { MockedLaunchDarklyClient } from '@/src/lib/LaunchDarkly/MockedLaunchDarklyClient'
import { createLogger } from '@/src/lib/logger'
import { MockedOIDCStrategy } from '@/src/lib/passportAzureAd/MockedOIDCStrategy'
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
 * Test container for environment-aware instances.
 */
export class TestEnvironmentContainer implements EnvironmentContainer {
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
  public cronService: CronService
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

  // Managers
  public entraManager: EntraManager
  public onboardingManager: OnboardingManager
  public reportManager: ReportManager

  public spies: {
    appConfigEntity: ProxyWithSpies<ConfigEntity>
    logger: ProxyWithSpies<ReturnType<typeof createLogger>>
    fetchClient: ProxyWithSpies<FetchClient>
    passport: ProxyWithSpies<PassportStatic>
    passportAzureAd: ProxyWithSpies<typeof OIDCStrategy>
    mailService: ProxyWithSpies<MailService>
    launchDarklyClient: ProxyWithSpies<ILaunchDarklyClient>

    // Controllers
    claimController: ProxyWithSpies<ClaimController>
    claimsV2Controller: ProxyWithSpies<ClaimsV2Controller>
    encounterController: ProxyWithSpies<EncounterController>
    connectionController: ProxyWithSpies<ConnectionController>
    contractsController: ProxyWithSpies<ContractsController>
    emailDigestController: ProxyWithSpies<EmailDigestController>
    entraController: ProxyWithSpies<EntraController>
    kpiController: ProxyWithSpies<KpiController>
    onboardingController: ProxyWithSpies<OnboardingController>
    organizationsController: ProxyWithSpies<OrganizationsController>
    pdfController: ProxyWithSpies<PdfController>
    reportController: ProxyWithSpies<ReportController>
    securityController: ProxyWithSpies<SecurityController>
    serviceController: ProxyWithSpies<ServiceController>
    userController: ProxyWithSpies<UserController>
    internalUserController: ProxyWithSpies<InternalUserController>
    userPreferencesController: ProxyWithSpies<UserPreferencesController>
    userManagementController: ProxyWithSpies<UserManagementController>
    productSetupController: ProxyWithSpies<ProductSetupController>

    // Services
    accessControlService: ProxyWithSpies<AccessControlService>
    authenticationService: ProxyWithSpies<AuthenticationService>
    authHelperService: ProxyWithSpies<AuthHelperService>
    cronService: ProxyWithSpies<CronService>
    dataService: ProxyWithSpies<DataService>
    ehrConnectionService: ProxyWithSpies<EHRConnectionService>
    entraService: ProxyWithSpies<EntraService>
    fileUserService: ProxyWithSpies<FileUserService>
    kpiHelperService: ProxyWithSpies<KpiHelperService>
    kpiService: ProxyWithSpies<KpiService>
    kpiWelcomeService: ProxyWithSpies<KpiWelcomeService>
    magicLinkService: ProxyWithSpies<MagicLinkService>
    restService: ProxyWithSpies<RestService>
    userService: ProxyWithSpies<UserService>
    workflowService: ProxyWithSpies<WorkflowService>
    productSetupService: ProxyWithSpies<ProductSetupService>

    // Managers
    entraManager: ProxyWithSpies<EntraManager>
    onboardingManager: ProxyWithSpies<OnboardingManager>
    reportManager: ProxyWithSpies<ReportManager>
  }

  constructor(baseEnvironment?: PartialDeep<IBaseEnvironment>) {
    const resolvedBaseEnvironment = deepMerge([
      {} as Partial<IBaseEnvironment>,
      baseEnvironment
    ])

    // Initialize appConfig before creating proxies so controllers can access it
    this.appConfig = deepMerge([
      appConfig,
      resolvedBaseEnvironment.appConfig
    ]) as AppConfig

    const proxies = this.createProxies(resolvedBaseEnvironment)

    this.logger = proxies.logger.proxy
    this.appConfigEntity = proxies.appConfigEntity.proxy
    this.fetchClient = proxies.fetchClient.proxy
    this.passport = proxies.passport.proxy
    this.passportAzureAd = {
      OIDCStrategy: proxies.passportAzureAd.OIDCStrategy.proxy
    }
    this.mailService = proxies.mailService.proxy
    this.launchDarklyClient = proxies.launchDarklyClient.proxy

    // Initialize Controllers
    this.claimController = proxies.claimController.proxy
    this.claimsV2Controller = proxies.claimsV2Controller.proxy
    this.encounterController = proxies.encounterController.proxy
    this.connectionController = proxies.connectionController.proxy
    this.contractsController = proxies.contractsController.proxy
    this.emailDigestController = proxies.emailDigestController.proxy
    this.entraController = proxies.entraController.proxy
    this.kpiController = proxies.kpiController.proxy
    this.onboardingController = proxies.onboardingController.proxy
    this.organizationsController = proxies.organizationsController.proxy
    this.pdfController = proxies.pdfController.proxy
    this.reportController = proxies.reportController.proxy
    this.securityController = proxies.securityController.proxy
    this.serviceController = proxies.serviceController.proxy
    this.userController = proxies.userController.proxy
    this.internalUserController = proxies.internalUserController.proxy
    this.userPreferencesController = proxies.userPreferencesController.proxy
    this.userManagementController = proxies.userManagementController.proxy
    this.productSetupController = proxies.productSetupController.proxy

    // Initialize Services
    this.accessControlService = proxies.accessControlService.proxy
    this.authenticationService = proxies.authenticationService.proxy
    this.authHelperService = proxies.authHelperService.proxy
    this.cronLeaderElectionService = proxies.cronLeaderElectionService
    this.cronService = proxies.cronService.proxy
    this.dataService = proxies.dataService.proxy
    this.ehrConnectionService = proxies.ehrConnectionService.proxy
    this.entraService = proxies.entraService.proxy
    this.fileUserService = proxies.fileUserService.proxy
    this.kpiHelperService = proxies.kpiHelperService.proxy
    this.kpiService = proxies.kpiService.proxy
    this.kpiWelcomeService = proxies.kpiWelcomeService.proxy
    this.magicLinkService = proxies.magicLinkService.proxy
    this.restService = proxies.restService.proxy
    this.userService = proxies.userService.proxy
    this.workflowService = proxies.workflowService.proxy
    this.productSetupService = proxies.productSetupService.proxy

    // Initialize Managers
    this.entraManager = proxies.entraManager.proxy
    this.onboardingManager = proxies.onboardingManager.proxy
    this.reportManager = proxies.reportManager.proxy

    this.spies = {
      logger: proxies.logger.spies,
      appConfigEntity: proxies.appConfigEntity.spies,
      fetchClient: proxies.fetchClient.spies,
      passport: proxies.passport.spies,
      passportAzureAd: proxies.passportAzureAd.OIDCStrategy.spies,
      mailService: proxies.mailService.spies,
      launchDarklyClient: proxies.launchDarklyClient.spies,

      // Controllers
      claimController: proxies.claimController.spies,
      claimsV2Controller: proxies.claimsV2Controller.spies,
      encounterController: proxies.encounterController.spies,
      connectionController: proxies.connectionController.spies,
      contractsController: proxies.contractsController.spies,
      emailDigestController: proxies.emailDigestController.spies,
      entraController: proxies.entraController.spies,
      kpiController: proxies.kpiController.spies,
      onboardingController: proxies.onboardingController.spies,
      organizationsController: proxies.organizationsController.spies,
      pdfController: proxies.pdfController.spies,
      reportController: proxies.reportController.spies,
      securityController: proxies.securityController.spies,
      serviceController: proxies.serviceController.spies,
      userController: proxies.userController.spies,
      internalUserController: proxies.internalUserController.spies,
      userPreferencesController: proxies.userPreferencesController.spies,
      userManagementController: proxies.userManagementController.spies,
      productSetupController: proxies.productSetupController.spies,

      // Services
      accessControlService: proxies.accessControlService.spies,
      authenticationService: proxies.authenticationService.spies,
      authHelperService: proxies.authHelperService.spies,
      cronService: proxies.cronService.spies,
      dataService: proxies.dataService.spies,
      ehrConnectionService: proxies.ehrConnectionService.spies,
      entraService: proxies.entraService.spies,
      fileUserService: proxies.fileUserService.spies,
      kpiHelperService: proxies.kpiHelperService.spies,
      kpiService: proxies.kpiService.spies,
      kpiWelcomeService: proxies.kpiWelcomeService.spies,
      magicLinkService: proxies.magicLinkService.spies,
      restService: proxies.restService.spies,
      userService: proxies.userService.spies,
      workflowService: proxies.workflowService.spies,
      productSetupService: proxies.productSetupService.spies,

      // Managers
      entraManager: proxies.entraManager.spies,
      onboardingManager: proxies.onboardingManager.spies,
      reportManager: proxies.reportManager.spies
    }
  }

  private createProxies(baseEnvironment?: Partial<IBaseEnvironment>) {
    return {
      appConfig: createProxyWithSpies(this.appConfig),
      appConfigEntity: createProxyWithSpies(
        baseEnvironment?.appConfigEntity || new ConfigEntity(this.appConfig, {})
      ),
      logger: createProxyWithSpies(baseEnvironment?.logger || createLogger()),
      fetchClient: createProxyWithSpies(
        baseEnvironment?.fetchClient || new MockedFetchClient()
      ),
      passport: createProxyWithSpies(baseEnvironment?.passport || passport),
      passportAzureAd: {
        OIDCStrategy: createProxyWithSpies(
          baseEnvironment?.passportAzureAd?.OIDCStrategy || MockedOIDCStrategy
        )
      },
      mailService: createProxyWithSpies(
        baseEnvironment?.mailService || new MailService()
      ),
      launchDarklyClient: createProxyWithSpies(
        baseEnvironment?.launchDarklyClient ||
          MockedLaunchDarklyClient.createInstance()
      ),

      // Controllers
      claimController: createProxyWithSpies(
        baseEnvironment?.claimController || new ClaimController(this)
      ),
      claimsV2Controller: createProxyWithSpies(
        baseEnvironment?.claimsV2Controller || new ClaimsV2Controller(this)
      ),
      encounterController: createProxyWithSpies(
        baseEnvironment?.encounterController || new EncounterController(this)
      ),
      connectionController: createProxyWithSpies(
        baseEnvironment?.connectionController || new ConnectionController(this)
      ),
      contractsController: createProxyWithSpies(
        baseEnvironment?.contractsController || new ContractsController(this)
      ),
      emailDigestController: createProxyWithSpies(
        baseEnvironment?.emailDigestController ||
          new EmailDigestController(this)
      ),
      entraController: createProxyWithSpies(
        baseEnvironment?.entraController || new EntraController(this)
      ),
      kpiController: createProxyWithSpies(
        baseEnvironment?.kpiController || new KpiController(this)
      ),
      onboardingController: createProxyWithSpies(
        baseEnvironment?.onboardingController || new OnboardingController(this)
      ),
      organizationsController: createProxyWithSpies(
        baseEnvironment?.organizationsController ||
          new OrganizationsController(this)
      ),
      pdfController: createProxyWithSpies(
        baseEnvironment?.pdfController || new PdfController(this)
      ),
      reportController: createProxyWithSpies(
        baseEnvironment?.reportController || new ReportController(this)
      ),
      securityController: createProxyWithSpies(
        baseEnvironment?.securityController || new SecurityController(this)
      ),
      serviceController: createProxyWithSpies(
        baseEnvironment?.serviceController || new ServiceController(this)
      ),
      userController: createProxyWithSpies(
        baseEnvironment?.userController || new UserController(this)
      ),
      internalUserController: createProxyWithSpies(
        baseEnvironment?.internalUserController ||
          new InternalUserController(this)
      ),
      userPreferencesController: createProxyWithSpies(
        baseEnvironment?.userPreferencesController ||
          new UserPreferencesController(this)
      ),
      userManagementController: createProxyWithSpies(
        baseEnvironment?.userManagementController ||
          new UserManagementController(this)
      ),
      productSetupController: createProxyWithSpies(
        baseEnvironment?.productSetupController ||
          new ProductSetupController(this)
      ),

      // Services
      accessControlService: createProxyWithSpies(
        baseEnvironment?.accessControlService || new AccessControlService(this)
      ),
      authenticationService: createProxyWithSpies(
        baseEnvironment?.authenticationService ||
          new AuthenticationService(this)
      ),
      authHelperService: createProxyWithSpies(
        baseEnvironment?.authHelperService || new AuthHelperService(this)
      ),
      cronLeaderElectionService:
        baseEnvironment?.cronLeaderElectionService ||
        new CronLeaderElectionService({
          serviceName: 'service-ux-api-webapp',
          dataService: baseEnvironment?.dataService || new DataService(this),
          logger: baseEnvironment?.logger || createLogger(),
          getEsIndex: (index: string) =>
            baseEnvironment?.appConfigEntity
              ? baseEnvironment.appConfigEntity.getEsIndex(index as EsIndex)
              : this.appConfigEntity.getEsIndex(index as EsIndex)
        }),
      cronService: createProxyWithSpies(
        baseEnvironment?.cronService ||
          new CronService({
            serviceName: 'service-ux-api-webapp',
            dataService: baseEnvironment?.dataService || new DataService(this),
            logger: baseEnvironment?.logger || createLogger(),
            getEsIndex: (index: string) =>
              baseEnvironment?.appConfigEntity
                ? baseEnvironment.appConfigEntity.getEsIndex(index as EsIndex)
                : this.appConfigEntity.getEsIndex(index as EsIndex),
            cronEnabled: false,
            leaderElectionEnabled: false
          })
      ),
      dataService: createProxyWithSpies(
        baseEnvironment?.dataService || new DataService(this)
      ),
      ehrConnectionService: createProxyWithSpies(
        baseEnvironment?.ehrConnectionService || new EHRConnectionService(this)
      ),
      entraService: createProxyWithSpies(
        baseEnvironment?.entraService || new EntraService(this)
      ),
      fileUserService: createProxyWithSpies(
        baseEnvironment?.fileUserService || new FileUserService(this)
      ),
      kpiHelperService: createProxyWithSpies(
        baseEnvironment?.kpiHelperService || new KpiHelperService(this)
      ),
      kpiService: createProxyWithSpies(
        baseEnvironment?.kpiService || new KpiService(this)
      ),
      kpiWelcomeService: createProxyWithSpies(
        baseEnvironment?.kpiWelcomeService || new KpiWelcomeService(this)
      ),
      magicLinkService: createProxyWithSpies(
        baseEnvironment?.magicLinkService || new MagicLinkService(this)
      ),
      restService: createProxyWithSpies(
        baseEnvironment?.restService || new RestService(this)
      ),
      userService: createProxyWithSpies(
        baseEnvironment?.userService || new UserService(this)
      ),
      workflowService: createProxyWithSpies(
        baseEnvironment?.workflowService || new WorkflowService(this)
      ),
      productSetupService: createProxyWithSpies(
        baseEnvironment?.productSetupService || new ProductSetupService(this)
      ),

      // Managers (4)
      entraManager: createProxyWithSpies(
        baseEnvironment?.entraManager || new EntraManager(this)
      ),
      onboardingManager: createProxyWithSpies(
        baseEnvironment?.onboardingManager || new OnboardingManager(this)
      ),
      reportManager: createProxyWithSpies(
        baseEnvironment?.reportManager || new ReportManager(this)
      )
    }
  }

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
      cronService: this.cronService,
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

      // Managers
      entraManager: this.entraManager,
      onboardingManager: this.onboardingManager,
      reportManager: this.reportManager
    }
  }

  /**
   * Post-initialization.
   * Nothing for the test environment.
   */
  async init() {
    return this
  }

  /**
   * Set optional app config overrides.
   */
  setAppConfig(appConfig: PartialDeep<AppConfig>): this {
    this.appConfig = deepMerge([this.appConfig, appConfig])
    return this
  }

  /**
   * Return the full environment.
   */
  getEnvironment(): IEnvironment {
    return this.getBaseEnvironment()
  }

  /**
   * Mock clear all spies.
   */
  mockClear() {
    Object.values(this.spies).forEach(spy => {
      if ('mockClear' in spy && typeof spy.mockClear === 'function') {
        spy.mockClear()
        return
      }
    })
  }
}
