import { AlertTriangle, BadgeCheck } from 'lucide-react'
import { AnimatedMorphingGradients } from '@/service-design-system/components/current/animations/AnimatedMorphingGradients'
import { Button } from '@/service-design-system/components/current/buttons/Button/Button'
import { Dialog } from '@/service-design-system/components/current/dialogs/Dialog'
import { Headline } from '@/service-design-system/components/current/typography/Headline'
import { PopupWindowSelectors } from '@/service-design-system/selectors/components'

export interface PopupWindowProps {
  variant: 'success' | 'error'
  title: string
  description: string
  errorCode?: string | null
  /**
   * Label for the close button
   * @default 'Close Tab'
   */
  closeLabel?: string
  /**
   * Prefix rendered before the error code
   * @default 'Error code:'
   */
  errorCodeLabel?: string
  /**
   * Called when the close button is pressed
   * @default closes the browser tab via window.close()
   */
  onClose?: () => void
  /** Optional testId override for the root container */
  testId?: string
}

/**
 * Full-tab popup window layout: an AnimatedMorphingGradients background with
 * a centered, non-dismissable dialog showing a success or error status.
 * Used for pages opened in a popup tab (e.g. auth connection test results).
 */
export function PopupWindow({
  variant,
  title,
  description,
  errorCode,
  closeLabel = 'Close Tab',
  errorCodeLabel = 'Error code:',
  onClose,
  testId
}: PopupWindowProps) {
  return (
    <div
      className="w-screen h-screen"
      data-testid={testId ?? PopupWindowSelectors.container}
    >
      <AnimatedMorphingGradients applyTextStyles={false}>
        <Dialog
          className="w-[440px] text-sm p-10 border-none"
          isOpen={true}
          isDismissable={false}
          closeButton={false}
          modal={false}
        >
          <div className="flex flex-col -mt-4">
            {variant === 'error' ? (
              <div
                className="flex items-center justify-center gap-2 text-center"
                data-testid={PopupWindowSelectors.title}
              >
                <AlertTriangle className="w-6 h-6 text-token-error-icon" />
                <div className="font-medium text-lg">{title}</div>
              </div>
            ) : (
              <div
                className="flex items-center justify-center gap-2 text-center"
                data-testid={PopupWindowSelectors.title}
              >
                <BadgeCheck className="w-7 h-7 text-token-success-icon" />
                <Headline variant="subheading">{title}</Headline>
              </div>
            )}

            {errorCode ? (
              <div
                className="pt-2 text-center text-sm text-gray-500"
                data-testid={PopupWindowSelectors.errorCode}
              >
                {errorCodeLabel} {errorCode}
              </div>
            ) : null}

            <div
              className="pt-4 text-center text-sm text-gray-600 dark:text-gray-400"
              data-testid={PopupWindowSelectors.description}
            >
              {description}
            </div>

            <div className="flex justify-center mt-6">
              <Button
                variant="ghost"
                testId={PopupWindowSelectors.closeButton}
                onPress={onClose ?? (() => window.close())}
              >
                {closeLabel}
              </Button>
            </div>
          </div>
        </Dialog>
      </AnimatedMorphingGradients>
    </div>
  )
}
