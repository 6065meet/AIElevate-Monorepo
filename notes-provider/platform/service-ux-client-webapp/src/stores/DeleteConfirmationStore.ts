import { action, computed, makeObservable, observable } from 'mobx'
import { createElement, type ReactNode } from 'react'
import type { ButtonProps } from '@/service-design-system/components/current/buttons/Button'
import { TypedTransWithInterpolations } from '@/src/components/common/TypedTrans'
import type { RootStore } from '@/src/stores/RootStore'
import { BaseStore } from './BaseStore'

export interface DeleteConfirmationConfig {
  /**
   * Name of the item being deleted (e.g., "Standard Charge")
   * This token is used in default templates for title, messages, and button labels
   */
  itemName: string

  /**
   * Callback to execute when deletion is confirmed
   */
  onConfirm: () => Promise<void>

  /**
   * Title of the modal (defaults to "Delete {itemName}?")
   */
  title?: string

  /**
   * Main description text (can include HTML or ReactNode)
   */
  description?: ReactNode

  /**
   * Optional warning message shown in alert box
   * Defaults to: "This is a permanent action. Once deleted, the {itemName} will be removed from your system and cannot be recovered."
   */
  warningMessage?: ReactNode

  /**
   * Label shown above the confirmation text field (can include HTML or ReactNode)
   * Defaults to: "To confirm, type '{confirmText}' in the field below and then click the {confirmButtonLabel} button."
   */
  confirmLabel?: ReactNode

  /**
   * Text user must type to confirm deletion (defaults to 'delete')
   */
  confirmText?: string

  /**
   * Label for the confirm button (defaults to "Delete {itemName}") - supports ReactNode for JSX content
   */
  confirmButtonLabel?: ReactNode

  /**
   * Accessible label for the confirm button (falls back to confirmButtonLabel if string)
   */
  confirmButtonAriaLabel?: string

  /**
   * Label for the cancel button (defaults to "Cancel") - supports ReactNode for JSX content
   */
  cancelButtonLabel?: ReactNode

  /**
   * Accessible label for the cancel button (falls back to cancelButtonLabel if string)
   */
  cancelButtonAriaLabel?: string

  /**
   * Placeholder text for the input field (defaults to "Type '{confirmText}' here")
   */
  placeholder?: string

  /**
   * Validation error message to show when confirmation text doesn't match
   */
  validationError?: string

  /**
   * Optional callback when deletion succeeds
   */
  onSuccess?: () => void

  /**
   * Optional callback when modal is cancelled
   */
  onCancel?: () => void

  /**
   * Error message to display on failure
   * Defaults to: "An error occurred while deleting the {itemName}. Please try again."
   */
  errorMessage?: string

  /**
   * Success message title for toast notification
   * Defaults to: "{itemName} Deleted"
   */
  successTitle?: string

  /**
   * Success message description for toast notification
   * Defaults to: "The {itemName} has been successfully deleted."
   */
  successDescription?: string

  /**
   * Optional test ID key for automated testing
   */
  testIdKey?: string

  /**
   * If true, suppresses the confirmation text input requirement.
   * User can confirm deletion immediately without typing.
   * Defaults to false (input required).
   */
  suppressConfirmationInput?: boolean

  /**
   * Optional props to override confirm button behavior
   * Use this to customize the confirm button appearance and behavior
   */
  confirmButtonProps?: Partial<ButtonProps>

  /**
   * Optional props to override cancel button behavior
   * Use this to customize the cancel button appearance and behavior
   */
  cancelButtonProps?: Partial<ButtonProps>
}

/**
 * Store for managing a reusable delete confirmation modal
 * This store can be used anywhere in the application to show a
 * confirmation dialog that requires typing a specific word to proceed
 */
export class DeleteConfirmationStore extends BaseStore {
  @observable private $isOpen = false
  @observable.ref private $config: DeleteConfirmationConfig | null = null
  @observable private $isProcessing = false
  @observable private $hasError = false
  @observable private $errorMessage: ReactNode | null = null
  @observable private $confirmText = ''

  /**
   * Constructs a new DeleteConfirmationStore instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Executes the confirmed deletion action
   * Called when the user confirms deletion in the modal
   */
  async confirmDelete(): Promise<void> {
    if (!this.$config) return

    this._setProcessing(true)
    this._setHasError(false)
    this._setErrorMessage(null)

    try {
      await this.$config.onConfirm()
      this.$config.onSuccess?.()
      this._reset()
    } catch (error) {
      const errorMessage =
        this.$config.errorMessage || this.t('common.deleteConfirmation.error')

      this._setHasError(true)
      this._setErrorMessage(errorMessage)
      this.logger.error('Delete confirmation error:', error)
      throw error
    } finally {
      this._setProcessing(false)
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the modal open state
   */
  @computed
  get isOpen(): boolean {
    return this.$isOpen
  }

  /**
   * Gets the current configuration
   */
  @computed
  get config(): DeleteConfirmationConfig | null {
    return this.$config
  }

  /**
   * Gets the processing state
   */
  @computed
  get isProcessing(): boolean {
    return this.$isProcessing
  }

  /**
   * Gets the error state
   */
  @computed
  get hasError(): boolean {
    return this.$hasError
  }

  /**
   * Gets the error message
   */
  @computed
  get errorMessage(): ReactNode | null {
    return this.$errorMessage
  }

  /**
   * Gets the current confirmation text
   */
  @computed
  get confirmText(): string {
    return this.$confirmText
  }

  /**
   * Gets the required confirmation text
   */
  @computed
  get requiredConfirmText(): string {
    return (
      this.$config?.confirmText ||
      this.t('common.deleteConfirmation.defaultConfirmText')
    )
  }

  /**
   * Checks if the confirmation text is valid
   */
  @computed
  get isConfirmTextValid(): boolean {
    // Skip validation if confirmation input is suppressed
    if (this.$config?.suppressConfirmationInput) {
      return true
    }
    return (
      this.$confirmText.trim().toLowerCase() ===
      this.requiredConfirmText.toLowerCase()
    )
  }

  /**
   * Determines if the cancel button should be disabled
   */
  @computed
  get isCancelButtonDisabled(): boolean {
    return this.$isProcessing
  }

  /**
   * Determines if the confirm button should be disabled
   */
  @computed
  get isConfirmButtonDisabled(): boolean {
    return !this.isConfirmTextValid || this.$isProcessing
  }

  /**
   * Actions
   */

  /**
   * Opens the delete confirmation modal with the provided configuration
   * Applies smart defaults based on itemName for any unspecified fields
   */
  @action
  open(config: DeleteConfirmationConfig) {
    const confirmText =
      config.confirmText ||
      this.t('common.deleteConfirmation.defaultConfirmText')
    const confirmButtonLabel =
      config.confirmButtonLabel ||
      this.t('common.deleteConfirmation.defaultConfirmButtonLabel', {
        itemName: config.itemName
      })
    const confirmButtonLabelText =
      typeof confirmButtonLabel === 'string'
        ? confirmButtonLabel
        : this.t('common.deleteConfirmation.defaultConfirmButtonLabel', {
            itemName: config.itemName
          })

    // If no confirmLabel is provided, use TypedTransWithInterpolations to render the default with HTML support
    let confirmLabel = config.confirmLabel
    if (!confirmLabel) {
      confirmLabel = createElement(TypedTransWithInterpolations, {
        i18nKey: 'common.deleteConfirmation.defaultConfirmLabel',
        values: {
          confirmText,
          confirmButtonLabel: confirmButtonLabelText
        }
      })
    }

    this.$config = {
      ...config,
      title:
        config.title ??
        this.t('common.deleteConfirmation.defaultTitle', {
          itemName: config.itemName
        }),
      confirmText,
      confirmButtonLabel,
      warningMessage:
        config.warningMessage ??
        this.t('common.deleteConfirmation.defaultWarning', {
          itemName: config.itemName
        }),
      confirmLabel,
      placeholder:
        config.placeholder ??
        this.t('common.deleteConfirmation.placeholder', { confirmText }),
      errorMessage:
        config.errorMessage ??
        this.t('common.deleteConfirmation.defaultError', {
          itemName: config.itemName
        }),
      successTitle:
        config.successTitle ??
        this.t('common.deleteConfirmation.defaultSuccessTitle', {
          itemName: config.itemName
        }),
      successDescription:
        config.successDescription ??
        this.t('common.deleteConfirmation.defaultSuccessDescription', {
          itemName: config.itemName
        }),
      cancelButtonLabel:
        config.cancelButtonLabel || this.t('common.labels.cancel')
    }

    this.$isOpen = true
    this.$hasError = false
    this.$errorMessage = null
    this.$confirmText = ''
  }

  /**
   * Closes the modal and resets state
   */
  @action
  close(): void {
    this.$config?.onCancel?.()
    this._reset()
  }

  /**
   * Updates the confirmation text input value
   */
  @action
  setConfirmText(text: string): void {
    this.$confirmText = text
  }

  /**
   * Sets error state manually
   */
  @action
  setError(errorMessage: ReactNode): void {
    this.$hasError = true
    this.$errorMessage = errorMessage
  }

  /**
   * Private Methods
   */

  /**
   * Sets the processing state
   */
  @action
  private _setProcessing(processing: boolean): void {
    this.$isProcessing = processing
  }

  /**
   * Sets the error state
   */
  @action
  private _setHasError(hasError: boolean): void {
    this.$hasError = hasError
  }

  /**
   * Sets the error message
   */
  @action
  private _setErrorMessage(message: ReactNode | null): void {
    this.$errorMessage = message
  }

  /**
   * Resets the store to initial state
   */
  @action
  private _reset(): void {
    this.$isOpen = false
    this.$config = null
    this.$isProcessing = false
    this.$hasError = false
    this.$errorMessage = null
    this.$confirmText = ''
  }
}
