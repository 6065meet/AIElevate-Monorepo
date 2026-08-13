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
import {
  createProxyWithSpies,
  type ProxyWithSpies
} from '@/library-common-resources/testing/utils/createProxyWithSpies'
import type { PartialDeep } from '@/library-common-resources/types/helpers'
import { deepMerge } from '@/library-common-resources/utils/mergers/deepMerge'
import { type AppConfig, appConfig, type EsIndex } from '@/src/config'
import { ConfigEntity } from '@/src/config/ConfigEntity'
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
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import type { IBaseEnvironment, IEnvironment } from '@/src/environment/types'
import type { ILaunchDarklyClient } from '@/src/lib/LaunchDarkly/LaunchDarklyClient'
import { MockedLaunchDarklyClient } from '@/src/lib/LaunchDarkly/MockedLaunchDarklyClient'
import { createLogger } from '@/src/lib/logger'
import { MockedOIDCStrategy } from '@/src/lib/passportAzureAd/MockedOIDCStrategy'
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
  public cronService: CronService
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
  public recoveryTimelineService: RecoveryTimelineService
  public relationalDataService: RelationalDataService
  public restService: RestService
  public userService: UserService
  public workflowService: WorkflowService
  public productSetupService: ProductSetupService

  public spies: {
    appConfigEntity: ProxyWithSpies<ConfigEntity>
    logger: ProxyWithSpies<ReturnType<typeof createLogger>>
    fetchClient: ProxyWithSpies<FetchClient>
    passport: ProxyWithSpies<PassportStatic>
    passportAzureAd: ProxyWithSpies<typeof OIDCStrategy>
    mailService: ProxyWithSpies<MailService>
    launchDarklyClient: ProxyWithSpies<ILaunchDarklyClient>

    // Controllers
    authController: ProxyWithSpies<AuthController>
    authEntraConfigurationController: ProxyWithSpies<AuthEntraConfigurationController>
    samlController: ProxyWithSpies<SamlController>
    samlConfigurationController: ProxyWithSpies<SamlConfigurationController>
    claimController: ProxyWithSpies<ClaimController>
    claimsV2Controller: ProxyWithSpies<ClaimsV2Controller>
    encounterController: ProxyWithSpies<EncounterController>
    connectionController: ProxyWithSpies<ConnectionController>
    contractsController: ProxyWithSpies<ContractsController>
    emailDigestController: ProxyWithSpies<EmailDigestController>
    feedbackController: ProxyWithSpies<FeedbackController>
    kpiController: ProxyWithSpies<KpiController>
    organizationsController: ProxyWithSpies<OrganizationsController>
    pdfController: ProxyWithSpies<PdfController>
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
    authEntraConfigurationService: ProxyWithSpies<AuthEntraConfigurationService>
    claimEdiService: ProxyWithSpies<ClaimEdiService>
    claimsV2Service: ProxyWithSpies<ClaimsV2Service>
    serviceV2Service: ProxyWithSpies<ServiceV2Service>
    contractService: ProxyWithSpies<ContractService>
    cronService: ProxyWithSpies<CronService>
    dataService: ProxyWithSpies<DataService>
    ehrConnectionService: ProxyWithSpies<EHRConnectionService>
    encounterService: ProxyWithSpies<EncounterService>
    emailDigestPoliciesService: ProxyWithSpies<EmailDigestPoliciesService>
    kpiHelperService: ProxyWithSpies<KpiHelperService>
    kpiService: ProxyWithSpies<KpiService>
    kpiWelcomeService: ProxyWithSpies<KpiWelcomeService>
    magicLinkService: ProxyWithSpies<MagicLinkService>
    organizationService: ProxyWithSpies<OrganizationService>
    samlService: ProxyWithSpies<SamlService>
    samlConfigurationService: ProxyWithSpies<SamlConfigurationService>
    recoveryTimelineService: ProxyWithSpies<RecoveryTimelineService>
    relationalDataService: ProxyWithSpies<RelationalDataService>
    restService: ProxyWithSpies<RestService>
    userService: ProxyWithSpies<UserService>
    workflowService: ProxyWithSpies<WorkflowService>
    productSetupService: ProxyWithSpies<ProductSetupService>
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
    this.authController = proxies.authController.proxy
    this.authEntraConfigurationController =
      proxies.authEntraConfigurationController.proxy
    this.samlController = proxies.samlController.proxy
    this.samlConfigurationController = proxies.samlConfigurationController.proxy
    this.claimController = proxies.claimController.proxy
    this.claimsV2Controller = proxies.claimsV2Controller.proxy
    this.encounterController = proxies.encounterController.proxy
    this.connectionController = proxies.connectionController.proxy
    this.contractsController = proxies.contractsController.proxy
    this.emailDigestController = proxies.emailDigestController.proxy
    this.feedbackController = proxies.feedbackController.proxy
    this.kpiController = proxies.kpiController.proxy
    this.organizationsController = proxies.organizationsController.proxy
    this.pdfController = proxies.pdfController.proxy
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
    this.authEntraConfigurationService =
      proxies.authEntraConfigurationService.proxy
    this.claimEdiService = proxies.claimEdiService.proxy
    this.claimsV2Service = proxies.claimsV2Service.proxy
    this.serviceV2Service = proxies.serviceV2Service.proxy
    this.contractService = proxies.contractService.proxy
    this.cronLeaderElectionService = proxies.cronLeaderElectionService
    this.cronService = proxies.cronService.proxy
    this.dataService = proxies.dataService.proxy
    this.ehrConnectionService = proxies.ehrConnectionService.proxy
    this.encounterService = proxies.encounterService.proxy
    this.emailDigestPoliciesService = proxies.emailDigestPoliciesService.proxy
    this.kpiHelperService = proxies.kpiHelperService.proxy
    this.kpiService = proxies.kpiService.proxy
    this.kpiWelcomeService = proxies.kpiWelcomeService.proxy
    this.magicLinkService = proxies.magicLinkService.proxy
    this.organizationService = proxies.organizationService.proxy
    this.samlService = proxies.samlService.proxy
    this.samlConfigurationService = proxies.samlConfigurationService.proxy
    this.recoveryTimelineService = proxies.recoveryTimelineService.proxy
    this.relationalDataService = proxies.relationalDataService.proxy
    this.restService = proxies.restService.proxy
    this.userService = proxies.userService.proxy
    this.workflowService = proxies.workflowService.proxy
    this.productSetupService = proxies.productSetupService.proxy

    this.spies = {
      logger: proxies.logger.spies,
      appConfigEntity: proxies.appConfigEntity.spies,
      fetchClient: proxies.fetchClient.spies,
      passport: proxies.passport.spies,
      passportAzureAd: proxies.passportAzureAd.OIDCStrategy.spies,
      mailService: proxies.mailService.spies,
      launchDarklyClient: proxies.launchDarklyClient.spies,

      // Controllers
      authController: proxies.authController.spies,
      authEntraConfigurationController:
        proxies.authEntraConfigurationController.spies,
      samlController: proxies.samlController.spies,
      samlConfigurationController: proxies.samlConfigurationController.spies,
      claimController: proxies.claimController.spies,
      claimsV2Controller: proxies.claimsV2Controller.spies,
      encounterController: proxies.encounterController.spies,
      connectionController: proxies.connectionController.spies,
      contractsController: proxies.contractsController.spies,
      emailDigestController: proxies.emailDigestController.spies,
      feedbackController: proxies.feedbackController.spies,
      kpiController: proxies.kpiController.spies,
      organizationsController: proxies.organizationsController.spies,
      pdfController: proxies.pdfController.spies,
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
      authEntraConfigurationService:
        proxies.authEntraConfigurationService.spies,
      claimEdiService: proxies.claimEdiService.spies,
      claimsV2Service: proxies.claimsV2Service.spies,
      serviceV2Service: proxies.serviceV2Service.spies,
      contractService: proxies.contractService.spies,
      cronService: proxies.cronService.spies,
      dataService: proxies.dataService.spies,
      ehrConnectionService: proxies.ehrConnectionService.spies,
      encounterService: proxies.encounterService.spies,
      emailDigestPoliciesService: proxies.emailDigestPoliciesService.spies,
      kpiHelperService: proxies.kpiHelperService.spies,
      kpiService: proxies.kpiService.spies,
      kpiWelcomeService: proxies.kpiWelcomeService.spies,
      magicLinkService: proxies.magicLinkService.spies,
      organizationService: proxies.organizationService.spies,
      samlService: proxies.samlService.spies,
      samlConfigurationService: proxies.samlConfigurationService.spies,
      recoveryTimelineService: proxies.recoveryTimelineService.spies,
      relationalDataService: proxies.relationalDataService.spies,
      restService: proxies.restService.spies,
      userService: proxies.userService.spies,
      workflowService: proxies.workflowService.spies,
      productSetupService: proxies.productSetupService.spies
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
      authController: createProxyWithSpies(
        baseEnvironment?.authController || new AuthController(this)
      ),
      authEntraConfigurationController: createProxyWithSpies(
        baseEnvironment?.authEntraConfigurationController ||
          new AuthEntraConfigurationController(this)
      ),
      samlController: createProxyWithSpies(
        baseEnvironment?.samlController || new SamlController(this)
      ),
      samlConfigurationController: createProxyWithSpies(
        baseEnvironment?.samlConfigurationController ||
          new SamlConfigurationController(this)
      ),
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
      feedbackController: createProxyWithSpies(
        baseEnvironment?.feedbackController || new FeedbackController(this)
      ),
      kpiController: createProxyWithSpies(
        baseEnvironment?.kpiController || new KpiController(this)
      ),
      organizationsController: createProxyWithSpies(
        baseEnvironment?.organizationsController ||
          new OrganizationsController(this)
      ),
      pdfController: createProxyWithSpies(
        baseEnvironment?.pdfController || new PdfController(this)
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
      claimEdiService: createProxyWithSpies(
        baseEnvironment?.claimEdiService || new ClaimEdiService(this)
      ),
      claimsV2Service: createProxyWithSpies(
        baseEnvironment?.claimsV2Service || new ClaimsV2Service(this)
      ),
      serviceV2Service: createProxyWithSpies(
        baseEnvironment?.serviceV2Service || new ServiceV2Service(this)
      ),
      authEntraConfigurationService: createProxyWithSpies(
        baseEnvironment?.authEntraConfigurationService ||
          new AuthEntraConfigurationService(this)
      ),
      contractService: createProxyWithSpies(
        baseEnvironment?.contractService || new ContractService(this)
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
      encounterService: createProxyWithSpies(
        baseEnvironment?.encounterService || new EncounterService(this)
      ),
      emailDigestPoliciesService: createProxyWithSpies(
        baseEnvironment?.emailDigestPoliciesService ||
          new EmailDigestPoliciesService(this)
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
      samlService: createProxyWithSpies(
        baseEnvironment?.samlService || new SamlService(this)
      ),
      samlConfigurationService: createProxyWithSpies(
        baseEnvironment?.samlConfigurationService ||
          new SamlConfigurationService(this)
      ),
      recoveryTimelineService: createProxyWithSpies(
        baseEnvironment?.recoveryTimelineService ||
          new RecoveryTimelineService(this)
      ),
      relationalDataService: createProxyWithSpies(
        baseEnvironment?.relationalDataService ||
          new RelationalDataService(this)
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
      cronService: this.cronService,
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
      recoveryTimelineService: this.recoveryTimelineService,
      relationalDataService: this.relationalDataService,
      restService: this.restService,
      userService: this.userService,
      workflowService: this.workflowService,
      productSetupService: this.productSetupService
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

    vi.clearAllMocks()
  }
}
