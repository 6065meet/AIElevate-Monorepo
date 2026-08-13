import { AlertTriangleIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Alert,
  Button,
  Dialog,
  LoadingAnimation,
  TextField
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { TypedTrans } from '../../../common'

export const DatastoreReconnectModal = observer(
  function DatastoreReconnectModal() {
    const { t } = useTypedI18n()
    const { datastoreConnectionStore } = useStores()
    const [confirmText, setConfirmText] = useState('')
    const [confirmError, setConfirmError] = useState(false)

    const sanitizeText = (text: string) => text.trim().toLowerCase()
    const expectedText = sanitizeText(
      t('routes.config.datastoreConnection.reconnect.expectedText')
    )

    useEffect(() => {
      if (datastoreConnectionStore.showReconnectModal) {
        setConfirmText('')
        setConfirmError(false)
      }
    }, [datastoreConnectionStore.showReconnectModal])

    const focusOnInput = (delayMS: number = 1) => {
      setTimeout(() => {
        const input = document.getElementById('reconnect-confirmation-input')
        if (input) {
          input.focus()
          if (input instanceof HTMLInputElement) {
            input.select()
          }
        }
      }, delayMS)
    }

    const handleConfirm = () => {
      const sanitizedText = sanitizeText(confirmText)
      if (sanitizedText !== expectedText) {
        setConfirmError(true)
        focusOnInput()
        return
      }

      setConfirmError(false)
      datastoreConnectionStore.handleReconnectConfirm()
    }

    const handleTextChange = (value: string) => {
      setConfirmText(value)
      if (confirmError) {
        setConfirmError(false)
      }
    }

    if (datastoreConnectionStore.showBootstrapDialog) {
      return null
    }

    return (
      <Dialog
        className="min-w-[35rem]"
        isOpen={datastoreConnectionStore.showReconnectModal}
        isDismissable={!datastoreConnectionStore.isApplying}
        closeButton={false}
        modal={true}
        aria-label={t('routes.config.datastoreConnection.reconnect.title')}
        testIdKey={
          TestSelectors.pages.DatastoreConnectionRouteSelectors.reconnectModal
            .containerKey
        }
      >
        {datastoreConnectionStore.isApplying && (
          <LoadingAnimation
            block="parent"
            testIdKey={
              TestSelectors.pages.DatastoreConnectionRouteSelectors
                .reconnectModal.loadingAnimationKey
            }
          />
        )}
        <div className="flex flex-col gap-6 relative">
          {/* Header */}
          <div
            className="text-2xl font-semibold"
            data-testid={
              TestSelectors.pages.DatastoreConnectionRouteSelectors
                .reconnectModal.titleKey
            }
          >
            {t('routes.config.datastoreConnection.reconnect.title')}
          </div>

          {/* Warning Alert */}
          <Alert
            variant="error"
            icon={<AlertTriangleIcon size={16} />}
            testIdKey={
              TestSelectors.pages.DatastoreConnectionRouteSelectors
                .reconnectModal.warningAlertKey
            }
          >
            {t('routes.config.datastoreConnection.reconnect.warning')}
          </Alert>

          {/* Instructions */}
          <div
            data-testid={
              TestSelectors.pages.DatastoreConnectionRouteSelectors
                .reconnectModal.instructionsKey
            }
          >
            <TypedTrans
              i18nKey="routes.config.datastoreConnection.reconnect.instructions"
              components={{
                b: <b className="text-[var(--tokens-error-base,#DC2626)]" />
              }}
            />
          </div>

          {/* Confirmation Input */}
          <div>
            <TextField
              id="reconnect-confirmation-input"
              placeholder={t(
                'routes.config.datastoreConnection.reconnect.placeholder'
              )}
              value={confirmText}
              onChange={handleTextChange}
              isDisabled={datastoreConnectionStore.isApplying}
              isInvalid={confirmError}
              errorMessage={
                confirmError
                  ? t(
                      'routes.config.datastoreConnection.reconnect.validationError'
                    )
                  : undefined
              }
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  handleConfirm()
                }
              }}
              autoComplete="off"
              autoFocus
              testIdKey={
                TestSelectors.pages.DatastoreConnectionRouteSelectors
                  .reconnectModal.confirmationInputKey
              }
            />
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={datastoreConnectionStore.handleReconnectCancel}
              isDisabled={datastoreConnectionStore.isApplying}
              aria-label={t('common.labels.cancel')}
              testIdKey={
                TestSelectors.pages.DatastoreConnectionRouteSelectors
                  .reconnectModal.cancelButtonKey
              }
            >
              {t('common.labels.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirm}
              isDisabled={datastoreConnectionStore.isApplying}
              aria-label={t(
                'routes.config.datastoreConnection.reconnect.buttonLabel'
              )}
              testIdKey={
                TestSelectors.pages.DatastoreConnectionRouteSelectors
                  .reconnectModal.confirmButtonKey
              }
            >
              {t('routes.config.datastoreConnection.reconnect.buttonLabel')}
            </Button>
          </div>
        </div>
      </Dialog>
    )
  }
)
