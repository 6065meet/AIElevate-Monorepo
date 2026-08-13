import { SaveIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { LoginSettingsSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { Button, LoadingAnimation } from '@/service-design-system'
import PageHeader from '@/src/components/ui/PageHeader'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import PageContentHeader from './PageContentHeader'
import StatusAndProtocol from './StatusAndProtocol'

export default observer(
  ({
    title,
    instructions,
    instructionsClassName,
    maxWidth = '40rem',
    isStatusEnabled = false,
    showStatus = true,
    protocol, // Hide by default
    isSaveButtonDisabled = false,
    isSaving = false,
    hideSaveButton = false,
    handleSave = () => {
      const debugLog = useDebugLog()
      debugLog.warn('handleSave not implemented')
    },
    hideStatusAndProtocol = false
  }: {
    title: ReactNode
    instructions?: ReactNode
    instructionsClassName?: string
    maxWidth?: string | number | null
    isStatusEnabled?: boolean
    showStatus?: boolean
    protocol?: ReactNode
    isSaveButtonDisabled: boolean
    isSaving?: boolean
    hideSaveButton?: boolean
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
      <PageContentHeader>
        <div className="flex flex-wrap items-center gap-8">
          {/* Page title and instructions */}
          <div className="flex gap-8" style={maxWidthStyle}>
            <PageHeader
              title={title}
              instructions={instructions}
              rightSlot={
                !hideStatusAndProtocol && (
                  <StatusAndProtocol
                    isEnabled={isStatusEnabled}
                    protocol={protocol}
                    showStatus={showStatus}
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
                  <LoadingAnimation width="1.5rem" />
                </div>
              )}
              <Button
                data-testid={LoginSettingsSelectors.saveButton}
                variant="default"
                iconBefore={<SaveIcon />}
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
