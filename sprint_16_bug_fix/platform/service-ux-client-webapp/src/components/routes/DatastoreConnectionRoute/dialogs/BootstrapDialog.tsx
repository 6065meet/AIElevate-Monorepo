import { Dialog, LoadingAnimation } from '@ailevate/design-system'
import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { OnboardingModalHeading } from '../../../routes/OnboardingRoute/dialogs/shared'

interface BootstrapDialogProps {
  isOnboarding?: boolean
}

export const BootstrapDialog = observer(
  ({ isOnboarding = false }: BootstrapDialogProps) => {
    const { onboardingStore, datastoreConnectionStore } = useStores()
    const { t } = useTypedI18n()
    const { info, error } = useDebugLog()
    const navigate = useNavigate()

    // Poll product setup status when busy bootstrapping
    useEffect(() => {
      if (!datastoreConnectionStore.isBusyBootstrapping) {
        return
      }

      info('Starting bootstrap status polling...')

      const pollInterval = setInterval(async () => {
        try {
          const status =
            await datastoreConnectionStore.checkProductSetupStatus()

          if (!status) {
            error('Unable to check bootstrap status during polling')
            return
          }

          switch (status.bootstrap_status) {
            case 'complete':
              {
                info(
                  'Bootstrap completed! Refreshing datastore connection...',
                  {
                    elastic_connected: status.elastic_connected,
                    bootstrap_status: status.bootstrap_status
                  }
                )
                clearInterval(pollInterval)
                await datastoreConnectionStore.handleBootstrapComplete(
                  status,
                  isOnboarding
                )
              }
              break
            case 'error':
              {
                error('Bootstrap encountered an error', {
                  elastic_connected: status.elastic_connected,
                  bootstrap_status: status.bootstrap_status,
                  bootstrap_error: status.bootstrap_error
                })
                clearInterval(pollInterval)
                // Refresh the datastore connection data to show the error state
                await datastoreConnectionStore.loadConnectionData()

                // Also refresh onboarding steps to ensure bootstrap state is properly updated
                await onboardingStore.loadOnboardingSteps()
                // Stay on the current step to show the error
              }
              break
            case 'not_started':
              // This should not happen, but log it just in case
              error('Bootstrap status is "not_started" during polling', {
                elastic_connected: status.elastic_connected,
                bootstrap_status: status.bootstrap_status
              })
              break
            case 'in_progress':
              // Still in progress, continue polling
              // Only log every few polls to avoid spam
              if (Math.random() < 0.3) {
                info('Bootstrap still in progress...', {
                  elastic_connected: status.elastic_connected,
                  bootstrap_status: status.bootstrap_status
                })
              }
              break
            default: {
              const _exhaustiveCheck: never = status.bootstrap_status
              error('Unknown bootstrap status during polling', {
                elastic_connected: status.elastic_connected,
                bootstrap_status: status.bootstrap_status
              })
            }
          }
        } catch (pollError) {
          error('Failed to poll product setup status', { pollError })
          // Continue polling even if there's an error
        }
      }, 2000) // Poll every 2 seconds

      // Cleanup interval on unmount or when isBusyBootstrapping changes
      return () => {
        info('Bootstrap polling completed')
        clearInterval(pollInterval)
      }
    }, [
      datastoreConnectionStore.isBusyBootstrapping,
      datastoreConnectionStore,
      onboardingStore,
      info,
      navigate,
      error,
      isOnboarding
    ])

    if (!datastoreConnectionStore.showBootstrapDialog) {
      return null
    }

    return (
      <>
        <title>
          {t('routes.onboarding.documentTitleFormat', {
            stepTitle: t('routes.onboarding.bootstrap.documentTitle')
          })}
        </title>
        <Dialog
          data-testid="datastore-bootstrap-dialog"
          aria-label={t('routes.onboarding.bootstrap.title')}
          className="w-[95vw] max-w-[35rem]"
          isOpen={true}
          closeButton={false}
          isDismissable={false}
          modal={true}
          contentWrapper={{ className: 'flex flex-col gap-8' }}
          aria-labelledby="datastore-bootstrap-dialog-title"
        >
          <div className="flex flex-col items-center justify-center">
            <LoadingAnimation
              data-testid="datastore-bootstrap-animation"
              width="3rem"
            />
          </div>
          <div>
            <OnboardingModalHeading
              id="datastore-bootstrap-dialog-title"
              title={t('routes.onboarding.bootstrap.title')}
              description={t('routes.onboarding.bootstrap.description')}
              variant="centered"
            />
          </div>
        </Dialog>
      </>
    )
  }
)
