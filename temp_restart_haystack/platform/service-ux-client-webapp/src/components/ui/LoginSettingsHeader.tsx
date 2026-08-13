import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, LoadingAnimation } from '@/service-design-system'
import PageHeader from '@/src/components/ui/PageHeader'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import PageContentHeader from './PageContentHeader'
import { StandardIcon } from './StandardIcon'
import StatusAndProtocol from './StatusAndProtocol'

export default observer(
  ({
    title,
    instructions,
    maxWidth = '40rem',
    isStatusEnabled = false,
    showStatus = true,
    protocol, // Hide by default
    isSaveButtonDisabled = false,
    isSaving = false,
    hideSaveButton = false,
    testId,
    testIdKey,
    handleSave = () => {
      const debugLog = useDebugLog()
      debugLog.warn('handleSave not implemented')
    },
    hideStatusAndProtocol = false
  }: {
    title: ReactNode
    instructions?: ReactNode
    maxWidth?: string | number | null
    isStatusEnabled?: boolean
    showStatus?: boolean
    protocol?: ReactNode
    isSaveButtonDisabled: boolean
    isSaving?: boolean
    hideSaveButton?: boolean
    testId?: string
    testIdKey?: string
    handleSave: () => void
    hideStatusAndProtocol?: boolean
  }) => {
    const { t } = useTypedI18n()
    const maxWidthStyle =
      maxWidth === null
        ? {}
        : {
            maxWidth: typeof maxWidth === 'number' ? `${maxWidth}px` : maxWidth
          }

    return (
      <PageContentHeader
        testId={testId ?? TestSelectors.webapp.LoginHeaderSelectors.container}
        testIdKey={testIdKey}
      >
        <div className="flex flex-wrap items-center gap-8">
          {/* Page title and instructions */}
          <div className="flex gap-8" style={maxWidthStyle}>
            <PageHeader
              title={title}
              instructions={instructions}
              testIdKey={testIdKey}
              rightSlot={
                !hideStatusAndProtocol && (
                  <StatusAndProtocol
                    isEnabled={isStatusEnabled}
                    protocol={protocol}
                    showStatus={showStatus}
                    testIdKey={testIdKey}
                  />
                )
              }
            />
          </div>
          {/* Save button */}
          {!hideSaveButton && (
            <div className="flex flex-1 gap-4 items-end justify-end self-start">
              {isSaving && (
                // biome-ignore lint/a11y/useSemanticElements: changing it to an output causes visual bugs
                <div
                  role="status"
                  aria-live="polite"
                  aria-label={t('common.labels.saving')}
                >
                  <LoadingAnimation
                    width="1.5rem"
                    testIdKey={
                      TestSelectors.webapp.LoginSettingsSelectors
                        .savingLoadingAnimationKey
                    }
                  />
                </div>
              )}
              <Button
                testIdKey={
                  TestSelectors.webapp.LoginSettingsSelectors.saveButtonKey
                }
                variant="default"
                iconBefore={<StandardIcon type="save" />}
                isDisabled={isSaveButtonDisabled || isSaving}
                onClick={handleSave}
              >
                {t('common.labels.save')}
              </Button>
            </div>
          )}
        </div>
      </PageContentHeader>
    )
  }
)
