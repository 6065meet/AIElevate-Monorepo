import { action, computed, makeObservable, observable } from 'mobx'
import type { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
import { isValidEmail } from '@/src/libs/helpers/validateEmail'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { OnboardingStepValidationResult } from '@/src/types/OnboardingStepRef'

export interface ToastOptions {
  title: string
  description?: string
  variant: 'success' | 'destructive'
}

export type ToastFunction = (options: ToastOptions) => void

export interface FocusCallbacks {
  focusEmailSubject?: () => void
  focusMessageContent?: () => void
  focusRecipientEmails?: (firstInvalidEmail?: string | null) => void
}

export interface HandleInviteOptions {
  toast: ToastFunction
  focusCallbacks: FocusCallbacks
}

export interface HandleFieldChangeOptions {
  clearValidationOnChange?: boolean
}

export interface OnboardingValidationOptions {
  // No options needed currently
}

const MESSAGE_CONTENT_MAX_CHARACTERS = 320
const RECIPIENT_EMAILS_MAX_COUNT = 50

/**
 * Store for managing invite users functionality including email composition and recipient management
 *
 * Usage options:
 * 1. Direct store usage: Use the store methods directly for complex state management
 * 2. Hook-based usage: Use useInviteUsers hook for simpler component integration
 * 3. Mutation usage: Use useInviteUsersMutation for direct React Query integration
 */
export class InviteUsersStore extends BaseStore {
  @observable private $emailSubject: string = ''
  @observable private $messageContent: string = ''
  @observable private $recipientEmails: string = ''
  @observable private $validationErrors: Record<string, string[]> = {}
  @observable private $isValidating: boolean = false
  @observable private $isSaving: boolean = false
  @observable private $hasAttemptedToSend: boolean = false
  @observable
  private $lastResponse: OnboardingDomain.InviteUsersResponse | null = null

  /**
   * Constructs a new InviteUsersStore instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Validates the current invite data
   */
  validate(): string[] {
    const errors: string[] = []
    if (!this.$emailSubject.trim()) {
      errors.push(
        this.t('routes.inviteUsers.email.validation.emailSubjectRequired')
      )
    }
    if (!this.$messageContent.trim()) {
      errors.push(
        this.t('routes.inviteUsers.email.validation.messageContentRequired')
      )
    } else if (this.$messageContent.length > MESSAGE_CONTENT_MAX_CHARACTERS) {
      errors.push(
        this.t('routes.inviteUsers.email.validation.messageContentTooLong', {
          maxCharacters: MESSAGE_CONTENT_MAX_CHARACTERS
        })
      )
    }
    const emails = this._parseEmails()
    if (emails.length === 0) {
      errors.push(
        this.t('routes.inviteUsers.email.validation.recipientEmailsRequired')
      )
    } else if (emails.length > RECIPIENT_EMAILS_MAX_COUNT) {
      errors.push(
        this.t('routes.inviteUsers.email.validation.tooManyEmails', {
          maxEmails: RECIPIENT_EMAILS_MAX_COUNT,
          count: emails.length
        })
      )
    }
    // Use DRY helper for invalid and duplicate emails
    const { invalid, duplicates } = this._getInvalidAndDuplicateEmails(emails)
    if (invalid.length > 0) {
      errors.push(
        this.t('routes.inviteUsers.email.validation.invalidEmailFormat', {
          emails: invalid.join(', ')
        })
      )
    }
    if (duplicates.length > 0) {
      errors.push(
        this.t('routes.inviteUsers.email.validation.duplicateEmails', {
          emails: duplicates.join(', ')
        })
      )
    }
    return errors
  }

  /**
   * Saves the invite data using the API
   */
  async save(): Promise<OnboardingDomain.InviteUsersResponse> {
    const errors = this.validate()
    if (errors.length > 0) {
      throw new Error(`Validation failed: ${errors.join(', ')}`)
    }

    this.$isSaving = true
    this.$lastResponse = null

    const requestData: OnboardingDomain.InviteUsersRequest = {
      subject: this.$emailSubject,
      message: this.$messageContent,
      emails: this._parseEmails()
    }

    try {
      const response =
        await this.environment.onboardingRestService.inviteUsers(requestData)
      this.$lastResponse = response
      this.logger.info('Successfully sent invites:', {
        subject: this.$emailSubject,
        recipientCount: this._parseEmails().length,
        response
      })
      return response
    } catch (error) {
      this.logger.error('Failed to send invites:', error)
      throw error
    } finally {
      this.$isSaving = false
    }
  }

  /**
   * Loads data from storage or API and sets default values
   */
  @action
  async load(): Promise<void> {
    // Set default values from translations
    if (this.tExists('routes.inviteUsers.email.subjectDefault')) {
      this.$emailSubject = this.t('routes.inviteUsers.email.subjectDefault')
    }
    if (this.tExists('routes.inviteUsers.email.contentDefault')) {
      this.$messageContent = this.t('routes.inviteUsers.email.contentDefault')
    }

    this.logger.info('Loading invite data with defaults')
  }

  /**
   * Handles the main invite action with validation, focus, and toast notifications
   */
  async handleInviteWithUI(options: HandleInviteOptions): Promise<void> {
    try {
      const success = await this.handleInviteAction()
      if (success) {
        options.toast({
          title: this.t('routes.inviteUsers.email.toast.success.title'),
          description: this.t(
            'routes.inviteUsers.email.toast.success.description'
          ),
          variant: 'success'
        })
      } else {
        // Validation failed, focus the first invalid field
        this._focusFirstInvalidField(options.focusCallbacks)
      }
    } catch (error) {
      options.toast({
        title: this.t('routes.inviteUsers.email.toast.failure.title'),
        description: this.t(
          'routes.inviteUsers.email.toast.failure.description'
        ),
        variant: 'destructive'
      })
    }
  }

  /**
   * Handles email subject change with optional validation clearing
   */
  handleEmailSubjectChange(
    value: string,
    options?: HandleFieldChangeOptions
  ): void {
    this.setEmailSubject(value)
    if (
      options?.clearValidationOnChange &&
      this.emailSubjectErrors.length > 0
    ) {
      this.clearValidationErrors()
    }
  }

  /**
   * Handles message content change with optional validation clearing
   */
  handleMessageContentChange(
    value: string,
    options?: HandleFieldChangeOptions
  ): void {
    this.setMessageContent(value)
    if (
      options?.clearValidationOnChange &&
      this.messageContentErrors.length > 0
    ) {
      this.clearValidationErrors()
    }
  }

  /**
   * Handles recipient emails change with optional validation clearing
   */
  handleRecipientEmailsChange(
    value: string,
    options?: HandleFieldChangeOptions
  ): void {
    this.setRecipientEmails(value)
    if (
      options?.clearValidationOnChange &&
      this.recipientEmailsErrors.length > 0
    ) {
      this.clearValidationErrors()
    }
  }

  /**
   * Validates store state for onboarding step with confirmation dialog if no invites sent successfully
   */
  async validateOnboardingStep(
    options: OnboardingValidationOptions
  ): Promise<OnboardingStepValidationResult> {
    // This is an optional step - users can proceed without sending invites
    const isValid = true

    if (isValid && !this.lastResponse) {
      // Show confirmation dialog before allowing to proceed without successfully sending invites
      this.stores.onboardingStore.setSuppressLoadingAnimation(true)

      // Dynamically import required components to avoid circular dependencies
      const { TypedTrans } = await import('@/src/components/common/TypedTrans')
      const { Alert, ButtonVariant, ButtonSubVariant } = await import(
        '@/service-design-system'
      )
      const { createElement } = await import('react')

      const confirmed = await this.ui.showConfirm(
        createElement(
          Alert,
          { variant: 'warn' },
          createElement(TypedTrans, {
            i18nKey: 'routes.inviteUsers.onboardingConfirmDialog.description'
          })
        ),
        {
          title: this.t('routes.inviteUsers.onboardingConfirmDialog.title'),
          confirmLabel: this.t(
            'routes.inviteUsers.onboardingConfirmDialog.continueLabel'
          ),
          cancelLabel: this.t(
            'routes.inviteUsers.onboardingConfirmDialog.cancelLabel'
          ),
          className: 'min-w-[37.8125rem]',
          confirmButtonProps: {
            variant: ButtonVariant.OUTLINE,
            subVariant: ButtonSubVariant.DESTRUCTIVE
          }
        }
      )
      this.stores.onboardingStore.setSuppressLoadingAnimation(false)

      if (!confirmed) {
        // User cancelled, don't proceed
        return { isValid: false }
      }

      // User confirmed, proceed since this is an optional step
      return { isValid: true }
    }

    return { isValid: true }
  }

  /**
   * Saves settings for onboarding step (optional step)
   */
  async saveOnboardingStep(): Promise<boolean> {
    // This is an optional step - no save action needed for navigation
    // Users can use the "Send" button independently if they want to send invites
    return true
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the current email subject
   */
  @computed
  get emailSubject(): string {
    return this.$emailSubject
  }

  /**
   * Gets the current message content
   */
  @computed
  get messageContent(): string {
    return this.$messageContent
  }

  /**
   * Gets the character count for message content
   */
  @computed
  get messageContentCharacterCount(): number {
    return this.$messageContent.length
  }

  /**
   * Gets the maximum character limit for message content
   */
  get messageContentMaxCharacters(): number {
    return MESSAGE_CONTENT_MAX_CHARACTERS
  }

  /**
   * Gets the recipient emails string
   */
  @computed
  get recipientEmails(): string {
    return this.$recipientEmails
  }

  /**
   * Determines if the form has valid data
   */
  @computed
  get isValid(): boolean {
    return this.validate().length === 0
  }

  /**
   * Gets the count of recipient emails
   */
  @computed
  get recipientCount(): number {
    return this._parseEmails().length
  }

  /**
   * Gets the maximum number of recipient emails allowed
   */
  get recipientMaxEmails(): number {
    return RECIPIENT_EMAILS_MAX_COUNT
  }

  /**
   * Gets validation errors for a specific field
   */
  @computed
  get validationErrors(): Record<string, string[]> {
    return this.$validationErrors
  }

  /**
   * Gets validation errors for email subject field
   */
  @computed
  get emailSubjectErrors(): string[] {
    return this.$validationErrors.emailSubject || []
  }

  /**
   * Gets validation errors for message content field
   */
  @computed
  get messageContentErrors(): string[] {
    return this.$validationErrors.messageContent || []
  }

  /**
   * Gets validation errors for recipient emails field
   */
  @computed
  get recipientEmailsErrors(): string[] {
    return this.$validationErrors.recipientEmails || []
  }

  /**
   * Determines if validation is currently running
   */
  @computed
  get isValidating(): boolean {
    return this.$isValidating
  }

  /**
   * Gets the first invalid or duplicate email address from the recipient emails string
   */
  @computed
  get firstInvalidEmail(): string | null {
    const emails = this._parseEmails()
    const { invalid, duplicates } = this._getInvalidAndDuplicateEmails(emails)
    if (invalid.length > 0) {
      return invalid[0]
    }
    if (duplicates.length > 0) {
      return duplicates[0]
    }
    return null
  }

  /**
   * Actions
   */

  /**
   * Clears validation errors
   */
  @action
  clearValidationErrors(): void {
    this.$validationErrors = {}
  }

  /**
   * Determines if a save operation is currently in progress
   */
  @computed
  get isSaving(): boolean {
    return this.$isSaving
  }

  /**
   * Gets the last successful invite response
   */
  @computed
  get lastResponse(): OnboardingDomain.InviteUsersResponse | null {
    return this.$lastResponse
  }

  /**
   * Determines if the user has attempted to send invites
   */
  @computed
  get hasAttemptedToSend(): boolean {
    return this.$hasAttemptedToSend
  }

  /**
   * Handles the invite action with validation
   */
  @action
  async handleInviteAction(): Promise<boolean> {
    // Mark that user has attempted to send invites (even if validation fails)
    this.$hasAttemptedToSend = true

    const isValid = this.validateFields()
    if (isValid) {
      try {
        await this.save()
        return true
      } catch (error) {
        // Re-throw error so the calling method can handle it and show appropriate toast
        this.logger.error('Failed to save invite:', error)
        throw error
      }
    }
    return false
  }

  /**
   * Validates individual fields and returns field-specific errors
   */
  @action
  validateFields(): boolean {
    this.$isValidating = true
    this.$validationErrors = {}
    // Validate email subject
    if (!this.$emailSubject.trim()) {
      this.$validationErrors.emailSubject = [
        this.t('routes.inviteUsers.email.validation.emailSubjectRequired')
      ]
    }
    // Validate message content
    if (!this.$messageContent.trim()) {
      this.$validationErrors.messageContent = [
        this.t('routes.inviteUsers.email.validation.messageContentRequired')
      ]
    } else if (this.$messageContent.length > MESSAGE_CONTENT_MAX_CHARACTERS) {
      this.$validationErrors.messageContent = [
        this.t('routes.inviteUsers.email.validation.messageContentTooLong', {
          maxCharacters: MESSAGE_CONTENT_MAX_CHARACTERS
        })
      ]
    }
    // Validate recipient emails
    const recipientErrors: string[] = []
    const emails = this._parseEmails()
    if (emails.length === 0) {
      recipientErrors.push(
        this.t('routes.inviteUsers.email.validation.recipientEmailsRequired')
      )
    } else if (emails.length > RECIPIENT_EMAILS_MAX_COUNT) {
      recipientErrors.push(
        this.t('routes.inviteUsers.email.validation.tooManyEmails', {
          maxEmails: RECIPIENT_EMAILS_MAX_COUNT,
          count: emails.length
        })
      )
    } else {
      // Use DRY helper for invalid and duplicate emails
      const { invalid, duplicates } = this._getInvalidAndDuplicateEmails(emails)
      if (invalid.length > 0) {
        recipientErrors.push(
          this.t('routes.inviteUsers.email.validation.invalidEmailFormat', {
            emails: invalid.join(', ')
          })
        )
      }
      if (duplicates.length > 0) {
        recipientErrors.push(
          this.t('routes.inviteUsers.email.validation.duplicateEmails', {
            emails: duplicates.join(', ')
          })
        )
      }
    }
    if (recipientErrors.length > 0) {
      this.$validationErrors.recipientEmails = recipientErrors
    }
    this.$isValidating = false
    return Object.keys(this.$validationErrors).length === 0
  }

  /**
   * Sets the email subject
   */
  @action
  setEmailSubject(subject: string): void {
    this.$emailSubject = subject
  }

  /**
   * Sets the message content
   */
  @action
  setMessageContent(content: string): void {
    this.$messageContent = content
  }

  /**
   * Sets the recipient emails string
   */
  @action
  setRecipientEmails(emailsString: string): void {
    this.$recipientEmails = emailsString
  }

  /**
   * Clears all form data
   */
  @action
  clearAll(): void {
    this.$emailSubject = ''
    this.$messageContent = ''
    this.$recipientEmails = ''
    this.$validationErrors = {}
    this.$lastResponse = null
    this.$hasAttemptedToSend = false
  }

  /**
   * Private Methods
   */

  /**
   * Returns invalid and duplicate emails from a list
   */
  private _getInvalidAndDuplicateEmails(emails: string[]): {
    invalid: string[]
    duplicates: string[]
  } {
    const invalid = emails.filter(email => !isValidEmail(email))
    const duplicates = this._findDuplicateEmails(emails)
    return { invalid, duplicates }
  }

  /**
   * Parses the recipient emails string into an array for validation purposes only
   */
  private _parseEmails(): string[] {
    if (!this.$recipientEmails.trim()) {
      return []
    }

    // Split only by commas - other separators will cause validation to fail
    // Then filter out empty strings and trim whitespace
    return this.$recipientEmails
      .split(',')
      .map(email => email.trim())
      .filter(email => email.length > 0)
  }

  /**
   * Returns a list of duplicate emails (case-insensitive)
   */
  private _findDuplicateEmails(emails: string[]): string[] {
    // Map lowercased email to all original-case emails
    const emailMap = new Map<string, string[]>()
    for (const email of emails) {
      const lower = email.toLowerCase()
      const originals = emailMap.get(lower)
      if (originals) {
        originals.push(email)
      } else {
        emailMap.set(lower, [email])
      }
    }
    // Collect all original-case emails that are duplicates (case-insensitive)
    const duplicates: string[] = []
    for (const originals of emailMap.values()) {
      if (originals.length > 1) {
        duplicates.push(...originals)
      }
    }
    // Return unique duplicates in original case
    return Array.from(new Set(duplicates))
  }

  /**
   * Focuses the first invalid field using provided callback functions
   */
  private _focusFirstInvalidField(focusCallbacks: FocusCallbacks): void {
    if (
      this.emailSubjectErrors.length > 0 &&
      focusCallbacks.focusEmailSubject
    ) {
      focusCallbacks.focusEmailSubject()
      return
    }

    if (
      this.messageContentErrors.length > 0 &&
      focusCallbacks.focusMessageContent
    ) {
      focusCallbacks.focusMessageContent()
      return
    }

    if (
      this.recipientEmailsErrors.length > 0 &&
      focusCallbacks.focusRecipientEmails
    ) {
      const firstInvalidEmail = this.firstInvalidEmail
      focusCallbacks.focusRecipientEmails(firstInvalidEmail)
      return
    }
  }

  /**
   * Static Methods
   */
}
