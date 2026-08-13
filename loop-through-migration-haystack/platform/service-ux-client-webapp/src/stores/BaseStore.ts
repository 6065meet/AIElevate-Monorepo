import type { ReactNode } from 'react'
import type { ButtonProps } from '@/service-design-system'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Base store for all stores.
 */
export class BaseStore<TStoreOptions = null> {
  public rootStore: RootStore

  // store options, internal to the store
  protected _options: TStoreOptions

  constructor(rootStore: RootStore, options: TStoreOptions) {
    this.rootStore = rootStore

    this._options = {
      ...options
    }
  }

  /**
   * Shorthand to access the router.
   */
  get router() {
    return this.rootStore.router
  }

  /**
   * Shorthand to access the router's navigate method.
   */
  get navigate() {
    return this.rootStore.navigate
  }

  /**
   * Shorthand to access the environment
   */
  get environment() {
    return this.rootStore.environment
  }

  /**
   * Shorthand to access the stores
   */
  get stores() {
    return this.rootStore.stores
  }

  /**
   * Shorthand to access the environment logger.
   */
  get logger() {
    return this.rootStore.environment.logger
  }

  /**
   * Shorthand to access the typed t function
   */
  get t() {
    return this.rootStore.i18nHelpers.t
  }
  /**
   * Shorthand to access the pluralized typed t function
   */
  get tPlural() {
    return this.rootStore.i18nHelpers.tPlural
  }

  /**
   * Shorthand to access the i18n exists function
   */
  get tExists() {
    return this.rootStore.i18nHelpers.exists
  }

  /**
   * Shows a confirmation dialog with the given message and options.
   * Returns a promise that resolves to true if confirmed, false if cancelled.
   * Falls back to native window.confirm if DialogProvider is not yet mounted.
   *
   * @param content - The message to display (string or ReactNode)
   * @param options.title - Optional dialog title
   * @param options.confirmLabel - Optional label for confirm button
   * @param options.cancelLabel - Optional label for cancel button
   * @param options.confirmButtonProps - Optional props for confirm button (variant, subVariant, iconBefore, etc.)
   * @param options.cancelButtonProps - Optional props for cancel button
   * @param options.className - Optional CSS class for the dialog
   * @param options.fallbackMessage - Optional plain text message for native window.confirm fallback (used when content is ReactNode)
   * @returns Promise<boolean> - true if user confirmed, false if cancelled
   */
  get showConfirm() {
    const dialogFunctions = this.rootStore.environment.dialogFunctions

    if (!dialogFunctions) {
      // Fallback to native confirm if DialogProvider not yet mounted
      return async (
        content: ReactNode,
        options?: {
          title?: string
          confirmLabel?: ReactNode
          cancelLabel?: ReactNode
          confirmButtonProps?: ButtonProps
          cancelButtonProps?: ButtonProps
          className?: string
          fallbackMessage?: string
        }
      ): Promise<boolean> => {
        const message =
          typeof content === 'string'
            ? content
            : (options?.fallbackMessage ??
              this.t('dialogs.fallback.confirmMessage'))
        const confirmMessage = options?.title
          ? `${options.title}\n\n${message}`
          : message
        return window.confirm(confirmMessage)
      }
    }

    // Wrap the dialog function to handle cancellation gracefully
    return async (
      content: ReactNode,
      options?: {
        title?: string
        confirmLabel?: ReactNode
        cancelLabel?: ReactNode
        confirmButtonProps?: ButtonProps
        cancelButtonProps?: ButtonProps
        className?: string
        fallbackMessage?: string
      }
    ): Promise<boolean> => {
      try {
        // Note: fallbackMessage is only used by the fallback path above
        await dialogFunctions.showConfirm(content, options)
        return true
      } catch (error) {
        // Handle cancellation gracefully - return false instead of throwing
        if (error instanceof Error && error.message === 'Dialog cancelled') {
          return false
        }
        // Re-throw any other errors
        throw error
      }
    }
  }

  /**
   * Shows an alert dialog with the given message and options.
   * Falls back to native window.alert if DialogProvider is not yet mounted.
   *
   * @param content - The message to display (string or ReactNode)
   * @param options.title - Optional dialog title
   * @param options.okLabel - Optional label for OK button
   * @param options.fallbackMessage - Optional plain text message for native window.alert fallback (used when content is ReactNode)
   * @returns Promise<void> - resolves when user dismisses the alert
   */
  get showAlert() {
    const dialogFunctions = this.rootStore.environment.dialogFunctions

    if (!dialogFunctions) {
      // Fallback to native alert if DialogProvider not yet mounted
      return async (
        content: ReactNode,
        options?: {
          title?: string
          okLabel?: ReactNode
          fallbackMessage?: string
        }
      ): Promise<void> => {
        const message =
          typeof content === 'string'
            ? content
            : (options?.fallbackMessage ??
              this.t('dialogs.fallback.alertMessage'))
        const alertMessage = options?.title
          ? `${options.title}\n\n${message}`
          : message
        window.alert(alertMessage)
      }
    }

    // Return the dialog function directly (alerts don't throw on close)
    return dialogFunctions.showAlert
  }

  /**
   * Set some options to the store.
   */
  setOptions(options: Partial<TStoreOptions>): this {
    this._options = {
      ...this._options,
      ...options
    }

    return this
  }
}
