import type { useDialog } from '@ailevate/design-system'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'

/**
 * Options for the showConfirm function used in stores.
 * These options allow passing translation keys for the dialog title and button labels.
 * The reason for passing keys instead of translated strings is to allow React components to use TypedTrans component for translations involving HTML.
 */
export type StoreShowConfirmFunctionOptions = {
  title?: TranslationKeysWithoutInterpolations
  confirmLabel?: TranslationKeysWithoutInterpolations
  cancelLabel?: TranslationKeysWithoutInterpolations
}

/**
 * Type for a function that shows a confirmation dialog with translated content.
 * The content is specified by an i18n key, and options are passed to customize the dialog.
 * The reason content is a key instead of a translated string is to allow React components to use TypedTrans component for translations involving HTML.
 */
export type ShowConfirmFunction = (
  content: TranslationKeysWithoutInterpolations,
  options: StoreShowConfirmFunctionOptions
) => ReturnType<ReturnType<typeof useDialog>['showConfirm']>
