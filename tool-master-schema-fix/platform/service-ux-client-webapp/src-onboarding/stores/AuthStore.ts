import { action, computed, makeObservable, observable } from 'mobx'
import { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { getErrorMessage } from '@/src-onboarding/libs/getErrorMessage'
import { maskEmail } from '@/src-onboarding/libs/maskEmail'
import { BaseStore } from '@/src-onboarding/stores/BaseStore'
import { FlagsStore } from '@/src-onboarding/stores/FlagsStore'
import { FormStore } from '@/src-onboarding/stores/FormStore'
import type { RootStore } from '@/src-onboarding/stores/RootStore'
import { getApiUrl } from '@/src-onboarding/types/endpoints'

/**
 * Store that manages mandatory onboarding authentication via magic link.
 */
export class AuthStore extends BaseStore {
  public fetchUserProfileFlags = new FlagsStore(this.rootStore)
  public sendMagicLinkFlags = new FlagsStore(this.rootStore)
  public verifyCodeVerificationFlags = new FlagsStore(this.rootStore)

  public formStore = new FormStore(this.rootStore, {
    adminEmail: '',
    code: ''
  })

  /**
   * Observable
   */

  private $profileResponse =
    observable.box<ProductSetupDomain.ProductSetupProfileResponse>(null)

  private $magicLinkSent = observable.box(false)

  private $isCodeVerified = observable.box(false)

  /**
   * Creates a new AuthStore instance.
   */
  constructor(rootStore: RootStore) {
    super(rootStore)

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Fetches the user's onboarding profile.
   */
  fetchUserProfile(): Promise<boolean> {
    this.fetchUserProfileFlags.startLoading()

    return this.environment.fetchClient
      .get(getApiUrl('/api/product-setup/profile'))
      .then(response => {
        const data =
          ProductSetupDomain.validators.ProductSetupProfileResponseSchema.parse(
            response.data
          )

        this.setProfileResponse(data)
        this.fetchUserProfileFlags.success()

        return this.isAuthenticated
      })
      .catch(error => {
        this.fetchUserProfileFlags.fail(getErrorMessage(error))
        this.logger.error('Failed to fetch onboarding status', { error })

        return false
      })
  }

  /**
   * Requests a magic link code to be sent to the admin user.
   */
  sendMagicLinkCode(): Promise<void> {
    this.sendMagicLinkFlags.startLoading()

    const email = this.rootStore.stores.productSetupStore.adminEmail

    return Promise.resolve()
      .then(() => {
        if (!email) {
          throw new Error('Admin email is not defined')
        }

        return this.environment.fetchClient.post(
          getApiUrl('/api/product-setup/request-magic-link'),
          {
            email
          }
        )
      })
      .then(() => {
        this.sendMagicLinkFlags.success()
        this.setMagicLinkSent(true)
      })
      .catch(error => {
        this.sendMagicLinkFlags.fail(getErrorMessage(error))
        this.setMagicLinkSent(false)
        this.logger.error('Failed to request magic link code', { error })
      })
  }

  /**
   * Verifies the magic link code received by mail.
   */
  verifyCode(): Promise<boolean> {
    this.verifyCodeVerificationFlags.startLoading()

    return Promise.resolve()
      .then(() => {
        const code = this.formStore.getValue('code')

        if (!code) {
          throw new Error('Verification code is required')
        }

        return this.environment.fetchClient.get(
          // use `xhr=1` when using this endpoint as a XHR query to capture the status code instead of having a 302 redirect response
          getApiUrl('/api/product-setup/verify-magic-link?code={token}&xhr=1', {
            token: code
          })
        )
      })
      .then(() => {
        this.setIsCodeVerified(true)
        this.verifyCodeVerificationFlags.success()

        return true
      })
      .catch(error => {
        this.setIsCodeVerified(false)
        this.verifyCodeVerificationFlags.fail(
          'The verification code is invalid.'
        )
        this.logger.error('Failed to verify magic link code', { error })

        return false
      })
  }

  /**
   * Clears the verification code from the form store after successful verification.
   */
  clearVerificationCode(): void {
    this.formStore.setValue('code', '')
  }

  /**
   * Logs out current onboarding session and returns to onboarding entry route.
   */
  logout(): Promise<void> {
    return this.environment.fetchClient
      .get(getApiUrl('/api/product-setup/logout'))
      .then(() => {
        this.reset()
      })
      .catch(error => {
        this.logger.error('Failed to fetch onboarding status', { error })

        // still reset local state and redirect even if logout request fails
        this.reset()
      })
  }

  /**
   * Actions
   */

  /**
   * Save profile response.
   */
  @action
  setProfileResponse(
    data: ProductSetupDomain.ProductSetupProfileResponse
  ): void {
    this.$profileResponse.set(data)
  }

  /**
   * Set whether the magic link code was sent successfully.
   * When true, show the UI to input the verification code.
   */
  @action
  setMagicLinkSent(sent: boolean): void {
    this.$magicLinkSent.set(sent)
  }

  /**
   * Set whether the magic link code was verified successfully.
   */
  @action
  setIsCodeVerified(verified: boolean): void {
    this.$isCodeVerified.set(verified)
  }

  /**
   * Reset observable and states.
   */
  @action
  reset(): void {
    this.setProfileResponse(null)
    this.setMagicLinkSent(false)
    this.formStore.reset()
    this.fetchUserProfileFlags.reset()
  }

  /**
   * Computed
   */

  /**
   * Returns user's profile.
   */
  @computed
  get profileResponse(): ProductSetupDomain.ProductSetupProfileResponse | null {
    return this.$profileResponse.get()
  }

  /**
   * Returns a masked version of the admin email for display purposes.
   */
  @computed
  get maskedAdminEmail(): string {
    const email = this.profileResponse?.user.email ?? ''

    return maskEmail(email)
  }

  /**
   * Returns true if the user is authenticated.
   */
  @computed
  get isAuthenticated(): boolean {
    return this.profileResponse?.user.email !== undefined
  }

  /**
   * Returns whether the magic link code was sent successfully.
   */
  @computed
  get isMagicLinkSent(): boolean {
    return this.$magicLinkSent.get()
  }

  /**
   * Returns whether the magic link code was verified successfully.
   */
  @computed
  get isCodeVerified(): boolean {
    return this.$isCodeVerified.get()
  }
}
