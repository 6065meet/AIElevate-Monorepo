import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, LoadingSpinner, Skeleton } from '@/service-design-system'
import { Loader } from '@/src/components/ui/Loader'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'
import type { LoaderStore } from '@/src/stores/LoaderStore'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer' as const

export interface FooterActionsProps {
  mode: 'create' | 'readOnly' | 'edit'
  saveLoader: LoaderStore
  previewLoader: LoaderStore
  onCancel: () => void
  onSave: () => void
  onPreview: () => void
  onEdit?: () => void
}

export const FooterActions = observer(function FooterActions({
  mode,
  saveLoader,
  previewLoader,
  onCancel,
  onSave,
  onPreview,
  onEdit
}: FooterActionsProps) {
  const { rootStore, emailDigestStore } = useStores()
  const { t } = rootStore.i18nHelpers

  const isCreateMode = mode === 'create'
  const isReadOnlyMode = mode === 'readOnly'
  const isAnyLoading = saveLoader.isLoading || previewLoader.isLoading
  const isActionDisabled =
    isAnyLoading ||
    (isCreateMode && emailDigestStore.hasNoOrganizationsAvailable)

  if (!isCreateMode && emailDigestStore.drawerIsDetailsLoading) {
    return (
      <div className="flex justify-between gap-3">
        <Skeleton className="h-10 w-24 rounded-md" />
        <div className="flex gap-3">
          <Skeleton className="h-10 w-32 rounded-md" />
          <Skeleton className="h-10 w-24 rounded-md" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-between gap-3">
      <div>
        {!isReadOnlyMode && (
          <Button
            testIdKey={EmailDigestDrawerSelectors.cancelButtonKey}
            variant="outline"
            onClick={onCancel}
            isDisabled={isAnyLoading}
          >
            {t(`${TRANS_BASE}.actions.cancel`)}
          </Button>
        )}
      </div>
      <div className="flex gap-3">
        <Loader stores={previewLoader}>
          {({ isLoading }) => (
            <Button
              testIdKey={EmailDigestDrawerSelectors.previewReportButtonKey}
              variant="outline"
              iconBefore={
                isLoading ? (
                  <LoadingSpinner width="1rem" />
                ) : (
                  <StandardIcon type="externalLink" />
                )
              }
              onClick={onPreview}
              isDisabled={isActionDisabled}
            >
              <span className="xl:hidden">
                {t(`${TRANS_BASE}.actions.previewShort`)}
              </span>
              <span className="hidden xl:inline">
                {t(`${TRANS_BASE}.actions.preview`)}
              </span>
            </Button>
          )}
        </Loader>
        {isReadOnlyMode ? (
          <Button
            testIdKey={EmailDigestDrawerSelectors.editButtonKey}
            variant="outline"
            subVariant="primary"
            iconBefore={<StandardIcon type="edit" />}
            onClick={onEdit}
            isDisabled={isAnyLoading}
          >
            {t('common.labels.edit')}
          </Button>
        ) : (
          <Loader stores={saveLoader}>
            {({ isLoading }) => (
              <Button
                testIdKey={EmailDigestDrawerSelectors.saveButtonKey}
                variant="default"
                subVariant="primary"
                iconBefore={
                  isLoading ? (
                    <LoadingSpinner width="1rem" />
                  ) : isCreateMode ? (
                    <StandardIcon type="create" />
                  ) : (
                    <StandardIcon type="save" />
                  )
                }
                onClick={onSave}
                isDisabled={isActionDisabled}
              >
                {isLoading ? (
                  t('common.labels.saving')
                ) : (
                  <>
                    <span className="xl:hidden">
                      {t(
                        isCreateMode
                          ? `${TRANS_BASE}.createMode.saveButtonShort`
                          : `${TRANS_BASE}.editMode.saveButtonShort`
                      )}
                    </span>
                    <span className="hidden xl:inline">
                      {t(
                        isCreateMode
                          ? `${TRANS_BASE}.createMode.saveButton`
                          : `${TRANS_BASE}.editMode.saveButton`
                      )}
                    </span>
                  </>
                )}
              </Button>
            )}
          </Loader>
        )}
      </div>
    </div>
  )
})
