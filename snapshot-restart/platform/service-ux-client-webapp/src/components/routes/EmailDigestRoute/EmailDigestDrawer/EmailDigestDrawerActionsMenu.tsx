import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicMenu, MenuItem } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import type { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import { useStores } from '@/src/hooks/useStores'
import type { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import {
  handleSchedulerDeletion,
  handleSchedulerEdition
} from '../EmailDigestRoute.handlers'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer.actions' as const

interface EmailDigestDrawerActionsMenuProps {
  scheduler: EmailDigestSchedulerEntity
  emailDigestStore: EmailDigestStore
  isEditMode?: boolean
}

/**
 * Actions menu (kebab menu) for the Email Digest Drawer.
 * Provides options for: Edit and Delete.
 * In edit mode, the Edit option is hidden since we're already editing.
 */
export const EmailDigestDrawerActionsMenu = observer(
  function EmailDigestDrawerActionsMenu({
    scheduler,
    emailDigestStore,
    isEditMode = false
  }: EmailDigestDrawerActionsMenuProps) {
    const { rootStore } = useStores()
    const { t } = rootStore.i18nHelpers

    return (
      <BasicMenu
        ariaLabel={t(`${TRANS_BASE}.moreOptions`)}
        variant="ghost"
        size="icon"
        icon={<StandardIcon type="more" />}
        autoFocus={false}
        tooltip={{
          content: t(`${TRANS_BASE}.moreOptions`)
        }}
        testIdKey={EmailDigestDrawerSelectors.actionsMenuKey}
      >
        {!isEditMode && (
          <MenuItem
            id={EmailDigestDrawerSelectors.actionsMenuEditKey}
            textValue={t('common.labels.edit')}
            onAction={() => handleSchedulerEdition(emailDigestStore)(scheduler)}
          >
            <StandardIcon type="edit" />
            {t('common.labels.edit')}
          </MenuItem>
        )}
        <MenuItem
          id={EmailDigestDrawerSelectors.actionsMenuDeleteKey}
          textValue={t('common.labels.delete')}
          onAction={() => handleSchedulerDeletion(emailDigestStore)(scheduler)}
        >
          <StandardIcon type="delete" />
          {t('common.labels.delete')}
        </MenuItem>
      </BasicMenu>
    )
  }
)
