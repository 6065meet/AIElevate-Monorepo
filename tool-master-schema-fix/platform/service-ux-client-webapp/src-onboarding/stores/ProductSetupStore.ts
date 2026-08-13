import { action, computed, makeObservable, observable } from 'mobx'
import z from 'zod'
import { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { isDefined } from '@/service-design-system/lib/predicates'
import {
  getErrorMessage,
  getUpstreamValidationErrorCode
} from '@/src-onboarding/libs/getErrorMessage'
import { maskEmail } from '@/src-onboarding/libs/maskEmail'
import { BaseStore } from '@/src-onboarding/stores/BaseStore'
import { FlagsStore } from '@/src-onboarding/stores/FlagsStore'
import { FormStore } from '@/src-onboarding/stores/FormStore'
import type { RootStore } from '@/src-onboarding/stores/RootStore'
import { getApiUrl } from '@/src-onboarding/types/endpoints'

/**
 * Store responsible only for product-setup config/status fetching concerns.
 */
export class ProductSetupStore extends BaseStore {
  public saveProductSetupAdminEmailFlags = new FlagsStore(this.rootStore)
  public fetchProductSetupConfigFlags = new FlagsStore(this.rootStore)
  public fetchProductSetupStatusFlags = new FlagsStore(this.rootStore)
  public fetchProductSetupAdminEmailFlags = new FlagsStore(this.rootStore)
  public fetchIsSaasManagedFlags = new FlagsStore(this.rootStore)

  public formStore = new FormStore(this.rootStore, {
    email: '',
    confirmEmail: ''
  })

  private $productSetupAdminEmail = observable.box<string | null>(null)

  private $isSaasManaged = observable.box<boolean>(false)

  private $productSetupConfig =
    observable.box<ProductSetupDomain.ProductSetupConfigResponse | null>(null)

  private $productSetupStatus =
    observable.box<ProductSetupDomain.ProductSetupStatusResponse | null>(null)

  /**
   * Creates a new ProductSetupStore instance.
   */
  constructor(rootStore: RootStore) {
    super(rootStore)

    makeObservable(this)
  }

  /**
   * Fetches and validates product-setup config payload.
   */
  fetchProductSetupConfig(): Promise<void> {
    this.fetchProductSetupConfigFlags.startLoading()

    return this.environment.fetchClient
      .get(getApiUrl('/api/product-setup/config'))
      .then(response => {
        const data =
          ProductSetupDomain.validators.ProductSetupConfigResponseSchema.parse(
            response.data
          )

        this._setProductSetupConfigResponse(data)
        this.fetchProductSetupConfigFlags.success()
      })
      .catch(error => {
        // if service-ai-data returns an invalid admin email error, consider that the email needs to be redefined
        if (getUpstreamValidationErrorCode(error) === 'invalid_admin_email') {
          this._setProductSetupConfigResponse(null)
          this.fetchProductSetupConfigFlags.success()
          return
        }

        this.fetchProductSetupConfigFlags.fail(getErrorMessage(error))
        this.logger.error('Failed to fetch product setup config')
      })
  }

  /**
   * Fetches the AKV-configured admin email without leaking ES configuration.
   */
  fetchProductSetupAdminEmail(): Promise<void> {
    this.fetchProductSetupAdminEmailFlags.startLoading()

    return this.environment.fetchClient
      .get(getApiUrl('/api/product-setup/admin-email'))
      .then(response => {
        const data =
          ProductSetupDomain.validators.ProductSetupAdminEmailResponseSchema.parse(
            response.data
          )

        this._setProductSetupAdminEmail(data.admin_email)
        this.fetchProductSetupAdminEmailFlags.success()
      })
      .catch(error => {
        this.fetchProductSetupAdminEmailFlags.fail(getErrorMessage(error))
        this.logger.error('Failed to fetch product setup admin email')
      })
  }

  /**
   * Checks whether the platform is SaaS-managed by Ailevate.
   * When true, the ES credentials step is skipped during onboarding.
   */
  fetchIsSaasManaged(): Promise<void> {
    this.fetchIsSaasManagedFlags.startLoading()

    return this.environment.fetchClient
      .get(getApiUrl('/api/product-setup/needs-onboarding'))
      .then(response => {
        const data =
          ProductSetupDomain.validators.ProductSetupNeedsOnboardingResponseSchema.parse(
            response.data
          )

        this._setIsSaasManaged(data.isSaasManaged)
        this.fetchIsSaasManagedFlags.success()
      })
      .catch(error => {
        this._setIsSaasManaged(false)
        this.fetchIsSaasManagedFlags.fail(getErrorMessage(error))
        this.logger.error('Failed to check SaaS status', { error })
      })
  }

  /**
   * Fetches and validates product-setup status payload.
   */
  fetchProductSetupStatus(): Promise<void> {
    this.fetchProductSetupStatusFlags.startLoading()

    return this.environment.fetchClient
      .get(getApiUrl('/api/product-setup/status'))
      .then(response => {
        const data =
          ProductSetupDomain.validators.ProductSetupStatusResponseSchema.parse(
            response.data
          )

        this._setProductSetupStatusResponse(data)

        this.fetchProductSetupStatusFlags.success()
      })
      .catch(error => {
        this.fetchProductSetupStatusFlags.fail(getErrorMessage(error))
        this.logger.error('Failed to fetch product setup status')
      })
  }

  /**
   * Save the admin email in the Azure keyvault.
   */
  saveAdminEmail(email: string): Promise<boolean> {
    this.saveProductSetupAdminEmailFlags.startLoading()

    return this.environment.fetchClient
      .post(getApiUrl('/api/product-setup/admin-email'), { admin_email: email })
      .then(response => {
        const data =
          ProductSetupDomain.validators.ProductSetupResponseSchema.parse(
            response.data
          )

        this.saveProductSetupAdminEmailFlags.success()

        return data.ok
      })
      .catch(error => {
        this.saveProductSetupAdminEmailFlags.fail(getErrorMessage(error))
        this.logger.error('Failed to save admin email', error)
        return false
      })
  }

  /**
   * Check if the admin email form field is filled with a valid email address.
   */
  isAdminUserFilledValid(email: string): boolean {
    return z.email().safeParse(email).success
  }

  /**
   * Validates admin email fields and sets form errors when invalid.
   */
  validateAdminEmailForm(): boolean {
    const email = this.formStore.getValue('email')
    const confirmEmail = this.formStore.getValue('confirmEmail')

    const isEmailValid = this.isAdminUserFilledValid(email)
    const isConfirmEmailValid = this.isAdminUserFilledValid(confirmEmail)

    this.formStore.clearErrors()

    if (!isEmailValid) {
      this.formStore.setError('email', 'Enter a valid admin email address.')
    }

    if (!isConfirmEmailValid) {
      this.formStore.setError(
        'confirmEmail',
        'Enter a valid admin email address.'
      )
    }

    if (isEmailValid && isConfirmEmailValid && email !== confirmEmail) {
      this.formStore.setError(
        'confirmEmail',
        'Admin email addresses must match.'
      )
    }

    return !this.formStore.hasErrors
  }

  /**
   * Clears the cached product-setup status response.
   */
  resetProductSetupStatus(): void {
    this._setProductSetupStatusResponse(null)
  }

  /**
   * Returns the next onboarding route after authentication, based on whether
   * the platform is SaaS-managed (skips ES credentials step).
   */
  getNextStepAfterAuth() {
    return this.isSaasManaged ? '/initialization' : '/configure-elastic-search'
  }

  /**
   * Computed
   */

  /**
   * Returns the AKV-configured admin email (fetched via the dedicated endpoint).
   */
  @computed
  get adminEmail(): string | null {
    return this.$productSetupAdminEmail.get()
  }

  /**
   * Returns whether the platform is SaaS-managed by Ailevate.
   */
  @computed
  get isSaasManaged(): boolean {
    return this.$isSaasManaged.get()
  }

  /**
   * Returns latest parsed config response.
   */
  @computed
  get productSetupConfig(): ProductSetupDomain.ProductSetupConfigResponse | null {
    return this.$productSetupConfig.get()
  }

  /**
   * Returns latest parsed status response.
   */
  @computed
  get productSetupStatus(): ProductSetupDomain.ProductSetupStatusResponse | null {
    return this.$productSetupStatus.get()
  }

  /**
   * Returns if the admin email is defined in the KeyVault.
   * If not, asked to the user.
   */
  @computed
  get isProductSetupAdminUserDefined(): boolean {
    return isDefined(this.adminEmail) && this.adminEmail !== ''
  }

  /**
   * Returns a masked version of the admin email for display purposes.
   */
  @computed
  get maskedProductSetupAdminEmail(): string {
    const email = this.adminEmail

    if (!email) {
      return ''
    }

    return maskEmail(email)
  }

  /**
   * Actions
   */

  /**
   * Saves the AKV admin email.
   */
  @action
  private _setProductSetupAdminEmail(email: string | null): void {
    this.$productSetupAdminEmail.set(email)
  }

  @action
  private _setIsSaasManaged(value: boolean): void {
    this.$isSaasManaged.set(value)
  }

  /**
   * Saves parsed config response.
   */
  @action
  private _setProductSetupConfigResponse(
    data: ProductSetupDomain.ProductSetupConfigResponse | null
  ): void {
    this.$productSetupConfig.set(data)
  }

  /**
   * Saves parsed status response.
   */
  @action
  private _setProductSetupStatusResponse(
    data: ProductSetupDomain.ProductSetupStatusResponse | null
  ): void {
    this.$productSetupStatus.set(data)
  }
}
