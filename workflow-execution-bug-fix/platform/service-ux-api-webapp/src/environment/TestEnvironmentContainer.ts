import { MailService } from '@sendgrid/mail'
import type { PassportStatic } from 'passport'
import passport from 'passport'
import type { OIDCStrategy } from 'passport-azure-ad'
import type { PartialDeep } from '@/library-common-resources/types/helpers'
import { deepMerge } from '@/library-common-resources/utils/mergers/deepMerge'
import { type AppConfig, appConfig } from '@/src/config'
import { ClaimController } from '@/src/controllers/ClaimController'
import { ConnectionController } from '@/src/controllers/ConnectionController'
import { EntraController } from '@/src/controllers/EntraController'
import { KpiController } from '@/src/controllers/KpiController'
import { OnboardingController } from '@/src/controllers/OnboardingController'
import { OrganizationsController } from '@/src/controllers/OrganizationsController'
import { PdfController } from '@/src/controllers/PdfController'
import { ProductSetupController } from '@/src/controllers/ProductSetupController'
import { ReportController } from '@/src/controllers/ReportController'
import { SecurityController } from '@/src/controllers/SecurityController'
import { UserManagementController } from '@/src/controllers/UserManagementController'
import { UserController } from '@/src/controllers/userController'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import type { IBaseEnvironment, IEnvironment } from '@/src/environment/types'
import {
  createProxyWithSpies,
  type ProxyWithSpies
} from '@/src/lib/createProxyWithSpies'
import type { FetchClient } from '@/src/lib/FetchClient'
import { MockedFetchClient } from '@/src/lib/FetchClient/MockedFetchClient'
import type { FetchClientInstance } from '@/src/lib/FetchClient/types'
import { createLogger } from '@/src/lib/logger'
import { MockedOIDCStrategy } from '@/src/lib/passportAzureAd/MockedOIDCStrategy'
import { ClaimManager } from '@/src/managers/ClaimManager'
import { ConnectionManager } from '@/src/managers/ConnectionManager'
import { EntraManager } from '@/src/managers/EntraManager'
import { OnboardingManager } from '@/src/managers/OnboardingManager'
import { OrganizationsManager } from '@/src/managers/OrganizationsManager'
import { PdfManager } from '@/src/managers/PdfManager'
import { ReportManager } from '@/src/managers/ReportManager'
import { UserManagementManager } from '@/src/managers/UserManagementManager'
import { UserManager } from '@/src/managers/userManager'
import { AccessControlService } from '@/src/services/AccessControlService'
import { AuthenticationService } from '@/src/services/AuthenticationService'
import { AuthHelperService } from '@/src/services/AuthHelperService'
import { DataService } from '@/src/services/DataService'
import { EHRConnectionService } from '@/src/services/EHRConnectionService'
import { EntraService } from '@/src/services/EntraService'
import { KpiHelperService } from '@/src/services/KpiHelperService'
import { KpiService } from '@/src/services/KpiService'
import { KpiWelcomeService } from '@/src/services/KpiWelcomeService'
import { MagicLinkService } from '@/src/services/MagicLinkService'
import { OrganizationService } from '@/src/services/OrganizationService'
import { ProductSetupService } from '@/src/services/ProductSetupService'
import { RestService } from '@/src/services/RestService'
import { UserService } from '@/src/services/UserService'
import { WorkflowService } from '@/src/services/WorkflowService'

/**
 * Test container for environment-aware instances.
 */
export class TestEnvironmentContainer implements EnvironmentContainer {
  public appConfig: AppConfig
  public logger: ReturnType<typeof createLogger>
  public fetchClient: FetchClientInstance
  public passport: PassportStatic
  public passportAzureAd: {
    OIDCStrategy: typeof OIDCStrategy
  }
  public mailService: MailService

  // Controllers
  public claimController: ClaimController
  public connectionController: ConnectionController
  public entraController: EntraController
  public kpiController: KpiController
  public onboardingController: OnboardingController
  public organizationsController: OrganizationsController
  public pdfController: PdfController
  public reportController: ReportController
  public securityController: SecurityController
  public userController: UserController
  public userManagementController: UserManagementController
  public productSetupController: ProductSetupController

  // Services
  public accessControlService: AccessControlService
  public authenticationService: AuthenticationService
  public authHelperService: AuthHelperService
  public dataService: DataService
  public ehrConnectionService: EHRConnectionService
  public entraService: EntraService
  public kpiHelperService: KpiHelperService
  public kpiService: KpiService
  public kpiWelcomeService: KpiWelcomeService
  public magicLinkService: MagicLinkService
  public organizationService: OrganizationService
  public restService: RestService
  public userService: UserService
  public workflowService: WorkflowService
  public productSetupService: ProductSetupService

  // Managers
  public claimManager: ClaimManager
  public connectionManager: ConnectionManager
  public entraManager: EntraManager
  public onboardingManager: OnboardingManager
  public organizationsManager: OrganizationsManager
  public pdfManager: PdfManager
  public reportManager: ReportManager
  public userManager: UserManager
  public userManagementManager: UserManagementManager

  public spies: {
    logger: ProxyWithSpies<ReturnType<typeof createLogger>>
    fetchClient: ProxyWithSpies<FetchClient>
    passport: ProxyWithSpies<PassportStatic>
    passportAzureAd: ProxyWithSpies<typeof OIDCStrategy>
    mailService: ProxyWithSpies<MailService>

    // Controllers
    claimController: ProxyWithSpies<ClaimController>
    connectionController: ProxyWithSpies<ConnectionController>
    entraController: ProxyWithSpies<EntraController>
    kpiController: ProxyWithSpies<KpiController>
    onboardingController: ProxyWithSpies<OnboardingController>
    organizationsController: ProxyWithSpies<OrganizationsController>
    pdfController: ProxyWithSpies<PdfController>
    reportController: ProxyWithSpies<ReportController>
    securityController: ProxyWithSpies<SecurityController>
    userController: ProxyWithSpies<UserController>
    userManagementController: ProxyWithSpies<UserManagementController>
    productSetupController: ProxyWithSpies<ProductSetupController>

    // Services
    accessControlService: ProxyWithSpies<AccessControlService>
    authenticationService: ProxyWithSpies<AuthenticationService>
    authHelperService: ProxyWithSpies<AuthHelperService>
    dataService: ProxyWithSpies<DataService>
    ehrConnectionService: ProxyWithSpies<EHRConnectionService>
    entraService: ProxyWithSpies<EntraService>
    kpiHelperService: ProxyWithSpies<KpiHelperService>
    kpiService: ProxyWithSpies<KpiService>
    kpiWelcomeService: ProxyWithSpies<KpiWelcomeService>
    magicLinkService: ProxyWithSpies<MagicLinkService>
    organizationService: ProxyWithSpies<OrganizationService>
    restService: ProxyWithSpies<RestService>
    userService: ProxyWithSpies<UserService>
    workflowService: ProxyWithSpies<WorkflowService>
    productSetupService: ProxyWithSpies<ProductSetupService>

    // Managers
    claimManager: ProxyWithSpies<ClaimManager>
    connectionManager: ProxyWithSpies<ConnectionManager>
    entraManager: ProxyWithSpies<EntraManager>
    onboardingManager: ProxyWithSpies<OnboardingManager>
    organizationsManager: ProxyWithSpies<OrganizationsManager>
    pdfManager: ProxyWithSpies<PdfManager>
    reportManager: ProxyWithSpies<ReportManager>
    userManager: ProxyWithSpies<UserManager>
    userManagementManager: ProxyWithSpies<UserManagementManager>
  }

  constructor(baseEnvironment?: Partial<IBaseEnvironment>) {
    const proxies = this.createProxies(baseEnvironment)

    this.appConfig = baseEnvironment?.appConfig || appConfig
    this.logger = proxies.logger.proxy
    this.fetchClient = proxies.fetchClient.proxy
    this.passport = proxies.passport.proxy
    this.passportAzureAd = {
      OIDCStrategy: proxies.passportAzureAd.OIDCStrategy.proxy
    }
    this.mailService = proxies.mailService.proxy

    // Initialize Controllers
    this.claimController = proxies.claimController.proxy
    this.connectionController = proxies.connectionController.proxy
    this.entraController = proxies.entraController.proxy
    this.kpiController = proxies.kpiController.proxy
    this.onboardingController = proxies.onboardingController.proxy
    this.organizationsController = proxies.organizationsController.proxy
    this.pdfController = proxies.pdfController.proxy
    this.reportController = proxies.reportController.proxy
    this.securityController = proxies.securityController.proxy
    this.userController = proxies.userController.proxy
    this.userManagementController = proxies.userManagementController.proxy
    this.productSetupController = proxies.productSetupController.proxy

    // Initialize Services
    this.accessControlService = proxies.accessControlService.proxy
    this.authenticationService = proxies.authenticationService.proxy
    this.authHelperService = proxies.authHelperService.proxy
    this.dataService = proxies.dataService.proxy
    this.ehrConnectionService = proxies.ehrConnectionService.proxy
    this.entraService = proxies.entraService.proxy
    this.kpiHelperService = proxies.kpiHelperService.proxy
    this.kpiService = proxies.kpiService.proxy
    this.kpiWelcomeService = proxies.kpiWelcomeService.proxy
    this.magicLinkService = proxies.magicLinkService.proxy
    this.organizationService = proxies.organizationService.proxy
    this.restService = proxies.restService.proxy
    this.userService = proxies.userService.proxy
    this.workflowService = proxies.workflowService.proxy
    this.productSetupService = proxies.productSetupService.proxy

    // Initialize Managers
    this.claimManager = proxies.claimManager.proxy
    this.connectionManager = proxies.connectionManager.proxy
    this.entraManager = proxies.entraManager.proxy
    this.onboardingManager = proxies.onboardingManager.proxy
    this.organizationsManager = proxies.organizationsManager.proxy
    this.pdfManager = proxies.pdfManager.proxy
    this.reportManager = proxies.reportManager.proxy
    this.userManager = proxies.userManager.proxy
    this.userManagementManager = proxies.userManagementManager.proxy

    this.spies = {
      logger: proxies.logger.spies,
      fetchClient: proxies.fetchClient.spies,
      passport: proxies.passport.spies,
      passportAzureAd: proxies.passportAzureAd.OIDCStrategy.spies,
      mailService: proxies.mailService.spies,

      // Controllers
      claimController: proxies.claimController.spies,
      connectionController: proxies.connectionController.spies,
      entraController: proxies.entraController.spies,
      kpiController: proxies.kpiController.spies,
      onboardingController: proxies.onboardingController.spies,
      organizationsController: proxies.organizationsController.spies,
      pdfController: proxies.pdfController.spies,
      reportController: proxies.reportController.spies,
      securityController: proxies.securityController.spies,
      userController: proxies.userController.spies,
      userManagementController: proxies.userManagementController.spies,
      productSetupController: proxies.productSetupController.spies,

      // Services
      accessControlService: proxies.accessControlService.spies,
      authenticationService: proxies.authenticationService.spies,
      authHelperService: proxies.authHelperService.spies,
      dataService: proxies.dataService.spies,
      ehrConnectionService: proxies.ehrConnectionService.spies,
      entraService: proxies.entraService.spies,
      kpiHelperService: proxies.kpiHelperService.spies,
      kpiService: proxies.kpiService.spies,
      kpiWelcomeService: proxies.kpiWelcomeService.spies,
      magicLinkService: proxies.magicLinkService.spies,
      organizationService: proxies.organizationService.spies,
      restService: proxies.restService.spies,
      userService: proxies.userService.spies,
      workflowService: proxies.workflowService.spies,
      productSetupService: proxies.productSetupService.spies,

      // Managers
      claimManager: proxies.claimManager.spies,
      connectionManager: proxies.connectionManager.spies,
      entraManager: proxies.entraManager.spies,
      onboardingManager: proxies.onboardingManager.spies,
      organizationsManager: proxies.organizationsManager.spies,
      pdfManager: proxies.pdfManager.spies,
      reportManager: proxies.reportManager.spies,
      userManager: proxies.userManager.spies,
      userManagementManager: proxies.userManagementManager.spies
    }
  }

  private createProxies(baseEnvironment?: Partial<IBaseEnvironment>) {
    return {
      appConfig: createProxyWithSpies(baseEnvironment?.appConfig || appConfig),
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
      // Controllers
      claimController: createProxyWithSpies(
        baseEnvironment?.claimController || new ClaimController(this)
      ),
      connectionController: createProxyWithSpies(
        baseEnvironment?.connectionController || new ConnectionController(this)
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
      userController: createProxyWithSpies(
        baseEnvironment?.userController || new UserController(this)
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
      dataService: createProxyWithSpies(
        baseEnvironment?.dataService || new DataService(this)
      ),
      ehrConnectionService: createProxyWithSpies(
        baseEnvironment?.ehrConnectionService || new EHRConnectionService(this)
      ),
      entraService: createProxyWithSpies(
        baseEnvironment?.entraService || new EntraService(this)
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
      organizationService: createProxyWithSpies(
        baseEnvironment?.organizationService || new OrganizationService(this)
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

      // Managers (10)
      claimManager: createProxyWithSpies(
        baseEnvironment?.claimManager || new ClaimManager(this)
      ),
      connectionManager: createProxyWithSpies(
        baseEnvironment?.connectionManager || new ConnectionManager(this)
      ),
      entraManager: createProxyWithSpies(
        baseEnvironment?.entraManager || new EntraManager(this)
      ),
      onboardingManager: createProxyWithSpies(
        baseEnvironment?.onboardingManager || new OnboardingManager(this)
      ),
      organizationsManager: createProxyWithSpies(
        baseEnvironment?.organizationsManager || new OrganizationsManager(this)
      ),
      pdfManager: createProxyWithSpies(
        baseEnvironment?.pdfManager || new PdfManager(this)
      ),
      reportManager: createProxyWithSpies(
        baseEnvironment?.reportManager || new ReportManager(this)
      ),
      userManager: createProxyWithSpies(
        baseEnvironment?.userManager || new UserManager(this)
      ),
      userManagementManager: createProxyWithSpies(
        baseEnvironment?.userManagementManager ||
          new UserManagementManager(this)
      )
    }
  }

  getBaseEnvironment(): IBaseEnvironment {
    return {
      logger: this.logger,
      appConfig: this.appConfig,
      fetchClient: this.fetchClient,
      passport: this.passport,
      passportAzureAd: this.passportAzureAd,
      mailService: this.mailService,

      // Controllers
      claimController: this.claimController,
      connectionController: this.connectionController,
      entraController: this.entraController,
      kpiController: this.kpiController,
      onboardingController: this.onboardingController,
      organizationsController: this.organizationsController,
      pdfController: this.pdfController,
      reportController: this.reportController,
      securityController: this.securityController,
      userController: this.userController,
      userManagementController: this.userManagementController,
      productSetupController: this.productSetupController,

      // Services
      accessControlService: this.accessControlService,
      authenticationService: this.authenticationService,
      authHelperService: this.authHelperService,
      dataService: this.dataService,
      ehrConnectionService: this.ehrConnectionService,
      entraService: this.entraService,
      kpiHelperService: this.kpiHelperService,
      kpiService: this.kpiService,
      kpiWelcomeService: this.kpiWelcomeService,
      magicLinkService: this.magicLinkService,
      organizationService: this.organizationService,
      restService: this.restService,
      userService: this.userService,
      workflowService: this.workflowService,
      productSetupService: this.productSetupService,

      // Managers
      claimManager: this.claimManager,
      connectionManager: this.connectionManager,
      entraManager: this.entraManager,
      onboardingManager: this.onboardingManager,
      organizationsManager: this.organizationsManager,
      pdfManager: this.pdfManager,
      reportManager: this.reportManager,
      userManager: this.userManager,
      userManagementManager: this.userManagementManager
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
