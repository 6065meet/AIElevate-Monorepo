import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import { DrawerFooter } from '@/src/components/ui/DrawerLayout'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer' as const

interface FooterActionsProps {
  isSaving: boolean
  isSaveButtonDisabled: boolean
  onCancel: () => void
  onSave: () => void
  onDelete?: () => void
  isEditMode?: boolean
}

export const FooterActions = observer(function FooterActions({
  isSaving,
  isSaveButtonDisabled,
  onCancel,
  onSave,
  onDelete,
  isEditMode = false
}: FooterActionsProps) {
  const { rootStore } = useStores()
  const { t } = rootStore.i18nHelpers

  return (
    <DrawerFooter data-testid={EmailDigestDrawerSelectors.footer}>
      <div className="flex justify-between gap-3">
        <div>
          {isEditMode && onDelete && (
            <Button
              testIdKey={EmailDigestDrawerSelectors.deleteButtonKey}
              variant="outline"
              subVariant="destructive"
              iconBefore={<StandardIcon type="delete" />}
              onClick={onDelete}
              isDisabled={isSaving}
            >
              {t(`${TRANS_BASE}.actions.delete`)}
            </Button>
          )}
        </div>
        <div className="flex gap-3">
          <Button
            testIdKey={EmailDigestDrawerSelectors.cancelButtonKey}
            variant="outline"
            onClick={onCancel}
            isDisabled={isSaving}
          >
            {t(`${TRANS_BASE}.actions.cancel`)}
          </Button>
          <Button
            testIdKey={EmailDigestDrawerSelectors.saveButtonKey}
            variant="default"
            subVariant="primary"
            iconBefore={
              isEditMode ? (
                <StandardIcon type="save" />
              ) : (
                <StandardIcon type="create" />
              )
            }
            onClick={onSave}
            isDisabled={isSaveButtonDisabled}
          >
            {isSaving
              ? t('common.labels.saving')
              : t(
                  isEditMode
                    ? `${TRANS_BASE}.editMode.saveButton`
                    : `${TRANS_BASE}.createMode.saveButton`
                )}
          </Button>
        </div>
      </div>
    </DrawerFooter>
  )
})
