import { type ReactNode, useState } from 'react'
import {
  Button,
  type ButtonProps
} from '@/service-design-system/components/current/buttons/Button/Button'
import {
  Dialog,
  type DialogProps
} from '@/service-design-system/components/current/dialogs/Dialog/Dialog'
import { useDialogTranslations } from '@/service-design-system/lib/translations'
import { DialogSelectors } from '@/service-design-system/selectors/components'

export type AlertDialogAutoFocusTarget = 'ok' | 'auto'

export interface AlertDialogProps extends DialogProps {
  /**
   * The label for the OK button
   * @default 'OK'
   */
  okLabel?: ReactNode
  /**
   * Props to pass to the OK button
   */
  okButtonProps?: ButtonProps
  /**
   * Which button should receive autofocus when the dialog opens.
   * Defaults to the OK button. Use `auto` to defer to the underlying dialog focus behavior.
   */
  autoFocusButton?: AlertDialogAutoFocusTarget
  /**
   * Callback fired when the OK button is clicked.
   * If it returns false (boolean), the dialog will not close.
   * Any other return value (undefined, true, or non-boolean) will close the dialog.
   * Can be async/return a Promise.
   */
  onOk?: () => boolean | undefined | Promise<boolean | undefined>
  /**
   * Optional icon displayed in the dialog header
   */
  icon?: ReactNode
}

export function AlertDialog({
  okLabel,
  okButtonProps,
  autoFocusButton,
  onOk,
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
}: AlertDialogProps) {
  // Get global translations
  const { translations } = useDialogTranslations()

  // Use provided okLabel, or fall back to context translation, or finally to default 'OK'
  const finalOkLabel = okLabel ?? translations.alertOkLabel ?? 'OK'
  const resolvedAutoFocusButton =
    autoFocusButton ?? (okButtonProps?.autoFocus === false ? 'auto' : 'ok')
  const [isOkLoading, setIsOkLoading] = useState(false)
  const [internalIsOpen, setInternalIsOpen] = useState(defaultOpen || false)
  const { autoFocus: _okButtonAutoFocus, ...resolvedOkButtonProps } =
    okButtonProps ?? {}

  // Use either the external controlled state or internal state
  const isOpen = externalIsOpen !== undefined ? externalIsOpen : internalIsOpen

  // Handle custom open change behavior
  const handleOpenChange = async (newIsOpen: boolean) => {
    // Only handle close events
    if (!newIsOpen) {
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

  // Handle OK button click
  const handleOk = async () => {
    if (onOk) {
      try {
        setIsOkLoading(true)
        const result = await onOk()
        setIsOkLoading(false)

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
        setIsOkLoading(false)
        console.error('Error in onOk callback:', error)
      }
    } else {
      console.log('No onOk callback provided, closing dialog')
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

  // Create custom footer content with OK button
  const footerContent = (
    <Button
      data-testid={DialogSelectors.alertDialog.actionButton}
      variant={resolvedOkButtonProps.variant ?? 'default'}
      onPress={handleOk}
      isDisabled={
        resolvedOkButtonProps.isDisabled !== undefined
          ? resolvedOkButtonProps.isDisabled
          : isOkLoading
      }
      autoFocus={resolvedAutoFocusButton === 'ok'}
      {...resolvedOkButtonProps}
    >
      {isOkLoading ? 'Loading...' : finalOkLabel}
    </Button>
  )
  return (
    <Dialog
      data-testid={DialogSelectors.alertDialog.container}
      modal={modal}
      isDismissable={isDismissable && !isOkLoading}
      closeButton={closeButton}
      onOpenChange={handleOpenChange}
      footerContent={footerContent}
      header={icon ? { className: 'flex gap-3 items-center' } : undefined}
      contentWrapper={contentWrapper}
      title={
        icon ? (
          <div className="flex items-center gap-2">
            {icon}
            <span data-testid={DialogSelectors.alertDialog.title}>{title}</span>
          </div>
        ) : (
          <span data-testid={DialogSelectors.alertDialog.title}>{title}</span>
        )
      }
      titleProps={titleProps}
      isOpen={isOpen}
      {...props}
    >
      <div data-testid={DialogSelectors.alertDialog.description}>
        {children}
      </div>
    </Dialog>
  )
}
