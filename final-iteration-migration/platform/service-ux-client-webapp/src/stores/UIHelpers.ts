import type { ReactNode } from 'react'
import type { ButtonProps } from '@/service-design-system'
import type { Toast } from '@/src/hooks/useToast'
import type { RootStore } from '@/src/stores/RootStore'
import type { ToastFunctions } from '../environment/createEnvironment'

/**
 * UI convenience methods for stores.
 * Provides access to toast, showAlert, showConfirm, and navigate.
 */
export class UIHelpers {
  private rootStore: RootStore

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
  }

  /**
   * Shorthand to access the router's navigate method.
   */
  get navigate() {
    return this.rootStore.navigate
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
              this.rootStore.i18nHelpers.t('dialogs.fallback.confirmMessage'))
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
              this.rootStore.i18nHelpers.t('dialogs.fallback.alertMessage'))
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
   * Shows a toast notification.
   * Returns a toast control object with dismiss and update methods.
   * Falls back to console logging if ToastProvider is not yet mounted.
   */
  get toast(): ToastFunctions['toast'] {
    const toastFunctions = this.rootStore.environment.toastFunctions

    if (!toastFunctions) {
      // Fallback to console.log if ToastProvider not yet mounted
      this.rootStore.environment.logger.warn(
        'ToastProvider not mounted yet, falling back to console logging for toasts.'
      )
      return (props: Toast) => {
        const message = `${props.title ? `${props.title}: ` : ''}${props.description || ''}`
        if (props.variant === 'destructive') {
          console.error(`[Toast] ${message}`)
        } else {
          console.log(`[Toast] ${message}`)
        }
        return {
          id: 'fallback',
          dismiss: () => {},
          update: () => {}
        }
      }
    }

    return toastFunctions.toast
  }
}
