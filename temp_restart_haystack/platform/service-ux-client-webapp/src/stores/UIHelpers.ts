import {
  createElement,
  isValidElement,
  type ReactElement,
  type ReactNode
} from 'react'
import type { ButtonProps } from '@/service-design-system'
import {
  TypedTrans,
  TypedTransWithInterpolations
} from '@/src/components/common/TypedTrans'
import type { Toast } from '@/src/hooks/useToast'
import type {
  InterpolationsFor,
  TranslationKey,
  TranslationKeysWithInterpolations,
  TranslationKeysWithoutInterpolations
} from '@/src/libs/i18n/types'
import type { RootStore } from '@/src/stores/RootStore'
import { getCurrentFilePath } from '@/src/utils/getCurrentFilePath'
import { ErrorDetailsDialogContent } from '../components/ui/ErrorDetailsDialogContent'
import {
  StandardIcon,
  type StandardIcons,
  type StandardIconType
} from '../components/ui/StandardIcon'
import type { ToastFunctions } from '../environment/createEnvironment'

/**
 * Converts a ReactNode to a plain string for logging purposes.
 * Extracts text content from React elements by recursively walking the tree.
 * This is a browser-compatible approach that doesn't require server-side rendering.
 *
 * @param node - The ReactNode to convert
 * @returns A string representation of the node
 */
function reactNodeToString(node: ReactNode): string {
  if (node == null) {
    return ''
  }
  if (typeof node === 'string') {
    return node
  }
  if (typeof node === 'number' || typeof node === 'boolean') {
    return String(node)
  }
  if (Array.isArray(node)) {
    return node.map(reactNodeToString).join('')
  }
  if (isValidElement(node)) {
    // Extract text from React element children
    const element = node as ReactElement
    const props = element.props as { children?: ReactNode }
    if (props.children) {
      return reactNodeToString(props.children)
    }
    // If no children, return a simple indicator
    return '[React Element]'
  }
  return String(node)
}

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
    // Dismiss any toasts before showing a confirm, to avoid UI clutter and ensure the confirm gets the user's attention
    this.dismissToasts()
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

  private get t() {
    return this.rootStore.i18nHelpers.t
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
    // Dismiss any toasts before showing an alert, to avoid UI clutter and ensure the alert gets the user's attention
    this.dismissToasts()
    const dialogFunctions = this.rootStore.environment.dialogFunctions

    if (!dialogFunctions) {
      // Fallback to native alert if DialogProvider not yet mounted
      return async (
        content: ReactNode,
        options?: {
          title?: string
          okLabel?: ReactNode
          okButtonProps?: ButtonProps
          className?: string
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
   * Shows a standardized error details dialog with a copy action.
   * Can be used from any store as `store.ui.showErrorInDialog(...)`.
   */
  async showErrorInDialog(
    errorDetails: string,
    options?: {
      title?: string
      description?: string
      statusHeader?: string
      okLabel?: ReactNode
      fallbackMessage?: string
    }
  ): Promise<void> {
    const normalizedErrorDetails =
      errorDetails?.trim() || this.t('common.errors.unknown')

    const derivedStatusHeader = (() => {
      const statusMatch = normalizedErrorDetails.match(
        /\b([1-5]\d{2})\b\s*([^\n]*)/
      )
      if (!statusMatch) {
        return this.t('common.labels.errorDetails')
      }
      return this.t('dialogs.errorDetails.statusCode', {
        status: statusMatch[1],
        statusText: statusMatch[2] ? ` ${statusMatch[2].trim()}` : ''
      })
    })()

    const content = createElement(ErrorDetailsDialogContent, {
      description:
        options?.description ?? this.t('dialogs.errorDetails.description'),
      statusHeader: options?.statusHeader ?? derivedStatusHeader,
      errorDetails: normalizedErrorDetails
    })

    await this.showAlert(content, {
      title: options?.title ?? this.t('dialogs.errorDetails.title'),
      okLabel: options?.okLabel ?? this.t('common.labels.close'),
      okButtonProps: {
        variant: 'outline'
      },
      className:
        'w-[35rem] max-w-[90vw] md:w-[35rem] md:max-w-[35rem] p-6 border-none',
      fallbackMessage: options?.fallbackMessage ?? normalizedErrorDetails
    })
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
        const titleStr = props.title ? reactNodeToString(props.title) : ''
        const descriptionStr = props.description
          ? reactNodeToString(props.description)
          : ''
        const message = titleStr
          ? `${titleStr}: ${descriptionStr}`
          : descriptionStr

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

  get dismissToasts() {
    const toastFunctions = this.rootStore.environment.toastFunctions

    if (!toastFunctions) {
      // Fallback to no-op if ToastProvider not yet mounted
      return () => {
        this.rootStore.environment.logger.warn(
          'ToastProvider not mounted yet, dismiss is a no-op.'
        )
      }
    }

    return toastFunctions.dismiss
  }

  /**
   * Returns the file path for debugging purposes when in DEV mode is enabled.
   * Use this with the data-file-path attribute to identify component locations in the DOM.
   *
   * @param importMetaUrl - Pass import.meta.url from the calling component
   * @returns The file path relative to /src/ if DEV mode is enabled, undefined otherwise
   *
   * @example
   * function MyComponent() {
   *   const { someStore } = useStores()
   *   return <div data-file-path={someStore.ui.debugFilePath(import.meta.url)}>...</div>
   * }
   */
  debugFilePath(importMetaUrl: string): string | undefined {
    if (!this.rootStore.environment.config.DEV) return undefined
    return getCurrentFilePath(importMetaUrl)
  }

  /**
   * Create standard icon
   */
  createStandardIcon(
    type: StandardIconType,
    props?: Omit<
      React.ComponentProps<(typeof StandardIcons)[StandardIconType]>,
      'type'
    >
  ) {
    return createElement(StandardIcon, { type, ...props })
  }

  /**
   * Returns a ReactNode with typed translation that supports HTML interpolation.
   * This is useful when translation strings may contain basic HTML tags.
   * Use this in store classes that need to pass translations to React components.
   *
   * @param i18nKey - The translation key with interpolations
   * @param values - The interpolation values
   * @returns ReactNode that can be used in React components
   *
   * @example
   * const message = this.ui.tReact('common.deleteConfirmation.defaultTitle', { itemName: 'User' })
   * // Returns a ReactNode that can contain HTML like: 'Delete <strong>User</strong>?'
   */
  tReact<K extends TranslationKeysWithInterpolations>(
    i18nKey: K,
    values: InterpolationsFor<K>
  ): ReactElement

  /**
   * Overload for translation keys without interpolations that still need HTML support
   */
  tReact<K extends TranslationKeysWithoutInterpolations>(
    i18nKey: K
  ): ReactElement

  /**
   * Implementation for tReact
   * Note: Type assertions are necessary because TypeScript cannot narrow the generic type K
   * based on the runtime check for values. However, the function overloads ensure that
   * callers only pass valid combinations of i18nKey and values.
   */
  tReact<K extends TranslationKey>(
    i18nKey: K,
    values?: InterpolationsFor<K>
  ): ReactElement {
    if (values) {
      return createElement(TypedTransWithInterpolations, {
        i18nKey: i18nKey as TranslationKeysWithInterpolations,
        values:
          values as unknown as InterpolationsFor<TranslationKeysWithInterpolations>
      })
    }
    return createElement(TypedTrans, {
      i18nKey: i18nKey as TranslationKeysWithoutInterpolations,
      values: undefined
    })
  }
}
