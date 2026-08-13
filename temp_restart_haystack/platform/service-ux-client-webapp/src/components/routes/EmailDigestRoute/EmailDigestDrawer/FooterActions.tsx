import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, LoadingAnimation } from '@/service-design-system'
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
  onDelete?: () => void
}

export const FooterActions = observer(function FooterActions({
  mode,
  saveLoader,
  previewLoader,
  onCancel,
  onSave,
  onPreview,
  onEdit,
  onDelete
}: FooterActionsProps) {
  const { rootStore } = useStores()
  const { t } = rootStore.i18nHelpers

  const isCreateMode = mode === 'create'
  const isReadOnlyMode = mode === 'readOnly'
  const isAnyLoading = saveLoader.isLoading || previewLoader.isLoading

  return (
    <div className="flex justify-between gap-3">
      <div>
        {isReadOnlyMode && onDelete && (
          <Button
            testIdKey={EmailDigestDrawerSelectors.deleteButtonKey}
            variant="outline"
            subVariant="destructive"
            iconBefore={<StandardIcon type="delete" />}
            aria-label={t(`${TRANS_BASE}.actions.delete`)}
            onClick={onDelete}
            isDisabled={isAnyLoading}
          />
        )}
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
                  <LoadingAnimation width="1rem" />
                ) : (
                  <StandardIcon type="externalLink" />
                )
              }
              onClick={onPreview}
              isDisabled={isAnyLoading}
            >
              {t(`${TRANS_BASE}.actions.preview`)}
            </Button>
          )}
        </Loader>
        {isReadOnlyMode ? (
          <Button
            testIdKey={EmailDigestDrawerSelectors.editButtonKey}
            variant="outline"
            subVariant="primary"
            iconBefore={<StandardIcon type="edit" />}
            aria-label={t('common.labels.edit')}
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
                    <LoadingAnimation width="1rem" />
                  ) : isCreateMode ? (
                    <StandardIcon type="create" />
                  ) : (
                    <StandardIcon type="save" />
                  )
                }
                onClick={onSave}
                isDisabled={isAnyLoading}
              >
                {isLoading
                  ? t('common.labels.saving')
                  : t(
                      isCreateMode
                        ? `${TRANS_BASE}.createMode.saveButton`
                        : `${TRANS_BASE}.editMode.saveButton`
                    )}
              </Button>
            )}
          </Loader>
        )}
      </div>
    </div>
  )
})
