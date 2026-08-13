import { Edit2, MoreVertical, Trash2 } from 'lucide-react'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicMenu, MenuItem } from '@/service-design-system'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import {
  handleProvisionDeletion,
  handleProvisionEdition
} from '../../ContractDetailsRoute/ContractProvisionsRoute/ContractProvisionsRoute.handlers'

const ICON_SIZE = 16
const GeneralProvisionDrawerSelectors =
  TestSelectors.webapp.GeneralProvisionDrawerSelectors

interface GeneralProvisionDrawerActionsMenuProps {
  provision: ContractProvisionEntity
  provisionsStore: ContractProvisionsStore
  drawerStore: DrawerStore<ContractProvisionEntity>
  isEditMode?: boolean
}

/**
 * Actions menu (meatball menu) for the General Provision Drawer.
 * Provides options for: Edit and Delete.
 * In edit mode, the Edit option is hidden since we're already editing.
 */
export function GeneralProvisionDrawerActionsMenu({
  provision,
  provisionsStore,
  drawerStore,
  isEditMode = false
}: GeneralProvisionDrawerActionsMenuProps) {
  const { t } = useTypedI18n()

  const onEdit = () => handleProvisionEdition(provisionsStore)(provision)
  const onDelete = () =>
    handleProvisionDeletion(provisionsStore, () => {
      // Close the drawer after successful deletion
      if (drawerStore.closeRoute) {
        drawerStore.setData(null)
        drawerStore.ui.navigate({ to: drawerStore.closeRoute })
      }
    })(provision)

  return (
    <BasicMenu
      ariaLabel={t(
        'routes.truePay.contractDetails.contractId.provisions.drawer.actions.moreOptions'
      )}
      variant="ghost"
      size="icon"
      icon={<MoreVertical size={ICON_SIZE} />}
      autoFocus={false}
      tooltip={{
        content: t(
          'routes.truePay.contractDetails.contractId.provisions.drawer.actions.moreOptions'
        )
      }}
      testIdKey={GeneralProvisionDrawerSelectors.actionsMenuKey}
    >
      {!isEditMode && (
        <MenuItem
          id="edit"
          textValue={t('common.labels.edit')}
          onAction={onEdit}
        >
          <Edit2 size={ICON_SIZE} />
          {t('common.labels.edit')}
        </MenuItem>
      )}
      <MenuItem
        id="delete"
        textValue={t('common.labels.delete')}
        onAction={onDelete}
      >
        <Trash2 size={ICON_SIZE} />
        {t('common.labels.delete')}
      </MenuItem>
    </BasicMenu>
  )
}
