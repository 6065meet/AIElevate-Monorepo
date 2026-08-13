import {
  Alert,
  ButtonSubVariant,
  ButtonVariant,
  useDialogContext
} from '@ailevate/design-system'
import type { CustomComponentPropsWithRef } from 'react'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import type {
  ShowConfirmFunction,
  StoreShowConfirmFunctionOptions
} from '@/src/stores/ShowConfirmFunction'

/**
 * Hook that provides a standardized showConfirm function for onboarding steps.
 * This includes consistent styling (className and confirmButtonProps) that are
 * commonly used across onboarding validation flows.
 */
export function useOnboardingConfirmation(): {
  createShowConfirm: () => ShowConfirmFunction
} {
  const { showConfirm } = useDialogContext()
  const { t } = useTypedI18n()

  const createShowConfirm = (
    alertVariant: CustomComponentPropsWithRef<typeof Alert>['variant'] = 'warn',
    className: string = 'min-w-[37.8125rem]',
    confirmButtonVariant: ButtonVariant = ButtonVariant.OUTLINE,
    confirmButtonSubVariant: ButtonSubVariant = ButtonSubVariant.DESTRUCTIVE
  ): ShowConfirmFunction => {
    return async (
      content: TranslationKeysWithoutInterpolations,
      options: StoreShowConfirmFunctionOptions
    ) => {
      return showConfirm(
        <Alert variant={alertVariant}>
          <TypedTrans i18nKey={content} />
        </Alert>,
        {
          title: options.title ? t(options.title) : undefined,
          confirmLabel: options.confirmLabel
            ? t(options.confirmLabel)
            : undefined,
          cancelLabel: options.cancelLabel ? t(options.cancelLabel) : undefined,
          className: className,
          confirmButtonProps: {
            variant: confirmButtonVariant,
            subVariant: confirmButtonSubVariant
          }
        }
      )
    }
  }

  return { createShowConfirm }
}
