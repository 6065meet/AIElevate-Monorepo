import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicMenu, MenuItem } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer.actions' as const

type EmailDigestDrawerActionsMenuProps =
  | {
      isEditMode: true
      onView: () => void
      onDelete: () => void
      onEdit?: never
    }
  | {
      isEditMode?: false
      onEdit: () => void
      onDelete: () => void
      onView?: never
    }

/**
 * Actions menu (kebab menu) for the Email Digest Drawer header.
 * In view mode: shows Edit and Delete.
 * In edit mode: shows View (return to read-only) and Delete.
 */
export const EmailDigestDrawerActionsMenu = observer(
  function EmailDigestDrawerActionsMenu({
    isEditMode = false,
    onView,
    onEdit,
    onDelete
  }: EmailDigestDrawerActionsMenuProps) {
    const { rootStore } = useStores()
    const { t } = rootStore.i18nHelpers

    return (
      <BasicMenu
        ariaLabel={t(`${TRANS_BASE}.moreOptions`)}
        variant="ghost"
        size="icon"
        icon={<StandardIcon type="more" />}
        tooltip={{
          content: t(`${TRANS_BASE}.moreOptions`)
        }}
        testIdKey={EmailDigestDrawerSelectors.actionsMenuKey}
      >
        {isEditMode ? (
          <MenuItem
            key={EmailDigestDrawerSelectors.actionsMenuViewKey}
            id={EmailDigestDrawerSelectors.actionsMenuViewKey}
            textValue={t(`${TRANS_BASE}.view`)}
            onAction={onView}
          >
            <StandardIcon type="view" />
            {t(`${TRANS_BASE}.view`)}
          </MenuItem>
        ) : (
          <MenuItem
            key={EmailDigestDrawerSelectors.actionsMenuEditKey}
            id={EmailDigestDrawerSelectors.actionsMenuEditKey}
            textValue={t('common.labels.edit')}
            onAction={onEdit}
          >
            <StandardIcon type="edit" />
            {t('common.labels.edit')}
          </MenuItem>
        )}
        <MenuItem
          id={EmailDigestDrawerSelectors.actionsMenuDeleteKey}
          textValue={t('common.labels.delete')}
          onAction={onDelete}
        >
          <StandardIcon type="delete" />
          {t('common.labels.delete')}
        </MenuItem>
      </BasicMenu>
    )
  }
)
