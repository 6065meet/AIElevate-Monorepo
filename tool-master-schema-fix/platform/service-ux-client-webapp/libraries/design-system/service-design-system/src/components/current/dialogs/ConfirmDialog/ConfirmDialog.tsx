import { type ReactNode, useState } from 'react'
import {
  Button,
  type ButtonProps
} from '@/service-design-system/components/current/buttons/Button/Button'
import {
  Dialog,
  type DialogProps
} from '@/service-design-system/components/current/dialogs/Dialog'
import { useDialogTranslations } from '@/service-design-system/lib/translations'
import { DialogSelectors } from '@/service-design-system/selectors/components'

export type ConfirmDialogAutoFocusTarget = 'confirm' | 'cancel' | 'auto'

export interface ConfirmDialogProps extends DialogProps {
  /**
   * The label for the confirm button
   * @default 'Confirm'
   */
  confirmLabel?: ReactNode
  /**
   * Props to pass to the confirm button
   */
  confirmButtonProps?: ButtonProps
  /**
   * The label for the cancel button
   * @default 'Cancel'
   */
  cancelLabel?: ReactNode
  /**
   * Props to pass to the cancel button
   */
  cancelButtonProps?: ButtonProps
  /**
   * Which button should receive autofocus when the dialog opens.
   * Defaults to the confirm button. Use `auto` to defer to the underlying dialog focus behavior.
   */
  autoFocusButton?: ConfirmDialogAutoFocusTarget
  /**
   * Callback fired when the confirm button is clicked.
   * If it returns false (boolean), the dialog will not close.
   * Any other return value (undefined, true, or non-boolean) will close the dialog.
   * Can be async/return a Promise.
   */
  onConfirm?: () => boolean | undefined | Promise<boolean | undefined>
  /**
   * Callback fired when the cancel button is clicked or when
   * the dialog is closed by any other means.
   * If it returns false (boolean), the dialog will not close.
   * Any other return value (undefined, true, or non-boolean) will close the dialog.
   * Can be async/return a Promise.
   */
  onCancel?: () => boolean | undefined | Promise<boolean | undefined>
  /**
   * Optional icon displayed in the dialog header
   */
  icon?: ReactNode
}

export function ConfirmDialog({
  confirmLabel,
  confirmButtonProps,
  cancelLabel,
  cancelButtonProps,
  autoFocusButton,
  onConfirm,
  onCancel,
  modal = true,
  isDismissable = false,
  closeButton = false,
  onOpenChange,
  icon,
  isOpen: externalIsOpen,
  defaultOpen,
  title,
  titleProps = { className: 'text-[1.5rem] font-semibold leading-[130%]' },
  contentWrapper = {
    className: 'py-4 leading-[150%] text-[0.875rem] font-medium'
  },
  children,
  ...props
}: ConfirmDialogProps) {
  // Get global translations
  const { translations } = useDialogTranslations()

  // Use provided labels, or fall back to context translations, or finally to defaults
  const finalConfirmLabel =
    confirmLabel ?? translations.confirmLabel ?? 'Confirm'
  const finalCancelLabel = cancelLabel ?? translations.cancelLabel ?? 'Cancel'
  const resolvedAutoFocusButton =
    autoFocusButton ??
    (cancelButtonProps?.autoFocus
      ? 'cancel'
      : confirmButtonProps?.autoFocus === false
        ? 'auto'
        : 'confirm')
  const [isConfirmLoading, setIsConfirmLoading] = useState(false)
  const [isCancelLoading, setIsCancelLoading] = useState(false)
  const [internalIsOpen, setInternalIsOpen] = useState(defaultOpen || false)
  const { autoFocus: _confirmButtonAutoFocus, ...resolvedConfirmButtonProps } =
    confirmButtonProps ?? {}
  const { autoFocus: _cancelButtonAutoFocus, ...resolvedCancelButtonProps } =
    cancelButtonProps ?? {}

  // Use either the external controlled state or internal state
  const isOpen = externalIsOpen !== undefined ? externalIsOpen : internalIsOpen

  // Handle custom open change behavior to trigger onCancel
  const handleOpenChange = async (newIsOpen: boolean) => {
    // Only handle close events
    if (!newIsOpen) {
      if (onCancel) {
        // Process onCancel callback, only prevent closing if it explicitly returns false
        try {
          setIsCancelLoading(true)
          const result = await onCancel()
          setIsCancelLoading(false)

          // If the callback returns false, prevent closing
          if (result === false) {
            return
          }
        } catch (error) {
          setIsCancelLoading(false)
          console.error('Error in onCancel callback:', error)
        }
      }

      // Update internal state if not externally controlled
      if (externalIsOpen === undefined) {
        setInternalIsOpen(false)
      }
    } else {
      // Opening the dialog - update internal state if not externally controlled
      if (externalIsOpen === undefined) {
        setInternalIsOpen(true)
      }
    }

    // Call the parent onOpenChange if provided
    if (onOpenChange) {
      onOpenChange(newIsOpen)
    }
  }

  // Handle confirm button click
  const handleConfirm = async () => {
    if (onConfirm) {
      try {
        setIsConfirmLoading(true)
        const result = await onConfirm()
        setIsConfirmLoading(false)

        // Only close if the callback doesn't explicitly return false
        if (result !== false) {
          // Update internal state if not externally controlled
          if (externalIsOpen === undefined) {
            setInternalIsOpen(false)
          }

          // Call the parent onOpenChange if provided
          if (onOpenChange) {
            onOpenChange(false)
          }
        }
      } catch (error) {
        setIsConfirmLoading(false)
        console.error('Error in onConfirm callback:', error)
      }
    } else {
      // No callback provided, so close the dialog
      // Update internal state if not externally controlled
      if (externalIsOpen === undefined) {
        setInternalIsOpen(false)
      }

      // Call the parent onOpenChange if provided
      if (onOpenChange) {
        onOpenChange(false)
      }
    }
  }

  // Handle cancel button click
  const handleCancel = async () => {
    try {
      if (onCancel) {
        setIsCancelLoading(true)
        const result = await onCancel()
        setIsCancelLoading(false)

        // Only close if the callback doesn't explicitly return false
        if (result !== false) {
          // Update internal state if not externally controlled
          if (externalIsOpen === undefined) {
            setInternalIsOpen(false)
          }

          // Call the parent onOpenChange if provided
          if (onOpenChange) {
            onOpenChange(false)
          }
        }
      } else {
        // No callback provided, so close the dialog
        // Update internal state if not externally controlled
        if (externalIsOpen === undefined) {
          setInternalIsOpen(false)
        }

        // Call the parent onOpenChange if provided
        if (onOpenChange) {
          onOpenChange(false)
        }
      }
    } catch (error) {
      setIsCancelLoading(false)
      console.error('Error in onCancel callback:', error)
    }
  }

  // Create custom footer content with cancel and confirm buttons
  const footerContent = (
    <>
      <Button
        data-testid={DialogSelectors.confirmDialog.cancelButton}
        variant={resolvedCancelButtonProps.variant ?? 'outline'}
        onPress={handleCancel}
        isDisabled={
          resolvedCancelButtonProps.isDisabled !== undefined
            ? resolvedCancelButtonProps.isDisabled
            : isConfirmLoading || isCancelLoading
        }
        autoFocus={resolvedAutoFocusButton === 'cancel'}
        {...resolvedCancelButtonProps}
      >
        {isCancelLoading ? 'Loading...' : finalCancelLabel}
      </Button>
      <Button
        data-testid={DialogSelectors.confirmDialog.confirmButton}
        variant={resolvedConfirmButtonProps.variant ?? 'destructive'}
        onPress={handleConfirm}
        isDisabled={
          resolvedConfirmButtonProps.isDisabled !== undefined
            ? resolvedConfirmButtonProps.isDisabled
            : isConfirmLoading || isCancelLoading
        }
        autoFocus={resolvedAutoFocusButton === 'confirm'}
        {...resolvedConfirmButtonProps}
      >
        {isConfirmLoading ? 'Loading...' : finalConfirmLabel}
      </Button>
    </>
  )
  return (
    <Dialog
      data-testid={DialogSelectors.confirmDialog.container}
      modal={modal}
      isDismissable={isDismissable && !isConfirmLoading && !isCancelLoading}
      closeButton={closeButton}
      onOpenChange={handleOpenChange}
      footerContent={footerContent}
      header={icon ? { className: 'flex gap-3 items-center' } : undefined}
      contentWrapper={contentWrapper}
      title={
        icon ? (
          <div className="flex items-center gap-2">
            {icon}
            <span data-testid={DialogSelectors.confirmDialog.title}>
              {title}
            </span>
          </div>
        ) : (
          <span data-testid={DialogSelectors.confirmDialog.title}>{title}</span>
        )
      }
      titleProps={titleProps}
      isOpen={isOpen}
      {...props}
    >
      <div data-testid={DialogSelectors.confirmDialog.description}>
        {children}
      </div>
    </Dialog>
  )
}
