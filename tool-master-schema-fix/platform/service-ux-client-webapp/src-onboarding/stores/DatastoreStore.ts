import { action, computed, makeObservable, observable } from 'mobx'
import { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { BaseStore } from '@/src-onboarding/stores/BaseStore'
import { FlagsStore } from '@/src-onboarding/stores/FlagsStore'
import { FormStore } from '@/src-onboarding/stores/FormStore'
import type { RootStore } from '@/src-onboarding/stores/RootStore'
import { getApiUrl } from '@/src-onboarding/types/endpoints'

const HostSchema =
  ProductSetupDomain.validators.ProductSetupRequestSchema.shape.host
const UsernameSchema =
  ProductSetupDomain.validators.ProductSetupRequestSchema.shape.username
const PasswordSchema =
  ProductSetupDomain.validators.ProductSetupRequestSchema.shape.password

type BootstrapStatus =
  ProductSetupDomain.ProductSetupStatusResponse['bootstrap_status']

type DatastoreFormValues = {
  host: string
  basicUser: string
  basicPass: string
  caCerts: string
}

export type DatastoreFormField = keyof DatastoreFormValues

/**
 * Store handling datastore ES configuration onboarding flow.
 */
export class DatastoreStore extends BaseStore {
  public testConnectionFlags = new FlagsStore(this.rootStore)
  public applyBootstrapFlags = new FlagsStore(this.rootStore)

  public form = new FormStore(this.rootStore, {
    host: '',
    basicUser: '',
    basicPass: '',
    caCerts: ''
  })

  /**
   * Observable
   */

  private $connectionTestResponse =
    observable.box<ProductSetupDomain.ProductSetupResponse | null>(null)

  private $bootstrapPollTimer = observable.box<number | null>(null)

  /**
   * Creates a datastore store instance.
   */
  constructor(rootStore: RootStore) {
    super(rootStore)

    makeObservable(this)
  }

  /**
   * Hydrates datastore form values from fetched product-setup config/status.
   */
  hydrateFormFromProductSetupConfig(
    config: ProductSetupDomain.ProductSetupConfigResponse | null
  ): void {
    this.form.replaceValues({
      host: config?.config.host ?? '',
      basicUser: config?.config.basic_user ?? '',
      basicPass: '',
      caCerts: config?.config.ca_certs ?? ''
    })
  }

  /**
   * Tests datastore connectivity using current form values.
   */
  testConnection(): Promise<void> {
    this.form.clearErrors()
    this.testConnectionFlags.reset()

    this._setConnectionTestResponse(null)

    if (!this._validateForm()) {
      return Promise.resolve()
    }

    this.testConnectionFlags.startLoading()

    return this.environment.fetchClient
      .post<ProductSetupDomain.ProductSetupResponse>(
        getApiUrl('/api/product-setup/config/test'),
        this.getApplyPayload()
      )
      .then(response => response.data)
      .then(response => {
        const parsedResponse =
          ProductSetupDomain.validators.ProductSetupResponseSchema.parse(
            response
          )

        this._setConnectionTestResponse(parsedResponse)

        if (parsedResponse.ok) {
          this.testConnectionFlags.success()
          return
        }

        this.testConnectionFlags.fail('Connection test failed.')
      })
      .catch(error => {
        this._setConnectionTestResponse({ ok: false })
        this.testConnectionFlags.fail(
          'Connection test failed. Please verify your credentials.'
        )
        this.logger.error('Failed to test datastore connection', { error })
      })
  }

  /**
   * Triggers platform bootstrap.
   *
   * Verifies the ES connection via /config/test before firing /apply.
   * Does not wait for /apply — polls /status instead.
   *
   * @param body - Optional ES credentials payload. When provided the BFF
   *   forwards them to the gateway; when omitted the BFF reads from AKV.
   */
  startBootstrap(body?: Record<string, unknown>): void {
    this.stopBootstrapPolling()
    this.applyBootstrapFlags.startLoading()

    // Quick check: if already complete, resolve immediately.
    if (
      this.stores.productSetupStore.productSetupStatus?.bootstrap_status ===
      'complete'
    ) {
      this.applyBootstrapFlags.success()
      return
    }

    // Verify ES connection before applying.
    const testRequest = body
      ? this.environment.fetchClient.post(
          getApiUrl('/api/product-setup/config/test'),
          body
        )
      : this.environment.fetchClient.post(
          getApiUrl('/api/product-setup/config/test')
        )

    testRequest
      .then(response => {
        const parsed =
          ProductSetupDomain.validators.ProductSetupResponseSchema.parse(
            response.data
          )

        if (!parsed.ok) {
          this.applyBootstrapFlags.fail(
            'Connection test failed. Please verify your ElasticSearch credentials.'
          )
          return
        }

        // Fire /apply — don't wait, start polling /status instead.
        const applyRequest = body
          ? this.environment.fetchClient.post(
              getApiUrl('/api/product-setup/config/apply'),
              body
            )
          : this.environment.fetchClient.post(
              getApiUrl('/api/product-setup/config/apply')
            )

        applyRequest.catch(error => {
          this.logger.error(
            'Failed to trigger datastore product initialization',
            { error }
          )
        })

        void this._trackBootstrapStatus()
      })
      .catch(() => {
        this.applyBootstrapFlags.fail(
          'Connection test failed. Please verify your ElasticSearch credentials.'
        )
      })
  }

  /**
   * Stops active bootstrap polling.
   */
  stopBootstrapPolling(): void {
    const timer = this.$bootstrapPollTimer.get()

    if (timer === null) {
      return
    }

    window.clearInterval(timer)
    this.$bootstrapPollTimer.set(null)
  }

  /**
   * Starts tracking bootstrap status via polling if not already in progress.
   * Does not trigger a new bootstrap — only observes the current status.
   */
  ensureBootstrapTracking(): void {
    if (this.applyBootstrapFlags.isLoading) {
      return
    }
    void this._trackBootstrapStatus()
  }

  /**
   * Computed
   */

  @computed
  get canApplyConfiguration(): boolean {
    return this.$connectionTestResponse.get()?.ok === true
  }

  /**
   * Returns true if product setup status indicates that ElasticSearch is connected.
   */
  @computed
  get isElasticSearchConnected(): boolean {
    return (
      this.stores.productSetupStore.productSetupStatus?.elastic_connected ===
      true
    )
  }

  /**
   * Returns the latest product-setup status payload.
   */
  @computed
  get productSetupStatus(): ProductSetupDomain.ProductSetupStatusResponse | null {
    return this.stores.productSetupStore.productSetupStatus
  }

  /**
   * Returns the current bootstrap status.
   */
  @computed
  get bootstrapStatus(): BootstrapStatus | null {
    return this.productSetupStatus?.bootstrap_status ?? null
  }

  /**
   * Returns true while bootstrap is actively running and onboarding navigation should stay on initialization.
   */
  @computed
  get isBootstrapNavigationLocked(): boolean {
    return (
      this.applyBootstrapFlags.isLoading ||
      this.bootstrapStatus === 'in_progress'
    )
  }

  /**
   * Actions
   */

  /**
   * Saves latest connection-test response.
   */
  @action
  private _setConnectionTestResponse(
    data: ProductSetupDomain.ProductSetupResponse | null
  ): void {
    this.$connectionTestResponse.set(data)
  }

  /**
   * Starts interval polling while bootstrap is still running.
   */
  private _startBootstrapPolling(): void {
    if (this.$bootstrapPollTimer.get() !== null) {
      return
    }

    this.$bootstrapPollTimer.set(
      window.setInterval(() => {
        void this._trackBootstrapStatus()
      }, 2000)
    )
  }

  /**
   * Fetches product-setup status and updates bootstrap flags.
   */
  private _trackBootstrapStatus(): Promise<void> {
    return this.stores.productSetupStore.fetchProductSetupStatus().then(() => {
      if (this.stores.productSetupStore.fetchProductSetupStatusFlags.isError) {
        this.stopBootstrapPolling()
        this.applyBootstrapFlags.fail(
          this.stores.productSetupStore.fetchProductSetupStatusFlags
            .errorMessage ?? 'Failed while tracking initialization progress.'
        )
        return
      }

      const status = this.productSetupStatus

      if (!status) {
        this._startBootstrapPolling()
        return
      }

      if (status.bootstrap_status === 'error') {
        this.stopBootstrapPolling()
        this.applyBootstrapFlags.fail(
          'Product initialization did not complete successfully. This can happen for several reasons. Click Retry initialization to try again.'
        )

        if (status.bootstrap_error) {
          this.logger.error('Product initialization failed', {
            bootstrapError: status.bootstrap_error
          })
        }

        return
      }

      if (status.bootstrap_status === 'complete') {
        this.stopBootstrapPolling()
        this.applyBootstrapFlags.success()
        return
      }

      this._startBootstrapPolling()
    })
  }

  /**
   * Validates current form fields and writes form errors.
   */
  private _validateForm(): boolean {
    const host = this.form.getValue('host')
    const basicUser = this.form.getValue('basicUser')
    const basicPass = this.form.getValue('basicPass')
    const caCerts = this.form.getValue('caCerts')

    const errors: Partial<Record<DatastoreFormField, string>> = {}

    if (!HostSchema.safeParse(host).success) {
      errors.host = 'Host is required.'
    }

    if (!UsernameSchema.safeParse(basicUser).success) {
      errors.basicUser = 'Username is required.'
    }

    if (!PasswordSchema.safeParse(basicPass).success) {
      errors.basicPass = 'Password is required.'
    }

    if (this.environment.config.PROD && caCerts.trim().length === 0) {
      errors.caCerts = 'CA certificate is required in production.'
    }

    this.form.setErrors(errors)

    return Object.keys(errors).length === 0
  }

  /**
   * Builds backend request payload from form values.
   */
  getApplyPayload(): ProductSetupDomain.ProductSetupRequest {
    return {
      host: this.form.getValue('host'),
      username: this.form.getValue('basicUser'),
      password: this.form.getValue('basicPass'),
      certificate: this.form.getValue('caCerts')
    }
  }
}
