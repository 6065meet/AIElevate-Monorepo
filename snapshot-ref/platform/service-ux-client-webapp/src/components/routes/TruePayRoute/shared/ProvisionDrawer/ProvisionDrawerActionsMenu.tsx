import { TestSelectors } from '@/library-common-resources/testing'
import { BasicMenu, MenuItem } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'
import {
  handleProvisionDeletion,
  handleProvisionEdition
} from '../../ContractDetailsRoute/ContractProvisionsRoute/ContractProvisionsRoute.handlers'

const ProvisionDrawerSelectors = TestSelectors.webapp.ProvisionDrawerSelectors

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.provisions.drawer.actions' as const

interface ProvisionDrawerActionsMenuProps {
  provision: ContractProvisionEntity
  provisionsStore: ContractProvisionsStore
  isEditMode?: boolean
}

/**
 * Actions menu (meatball menu) for the General Provision Drawer.
 * Provides options for: Edit and Delete.
 * In edit mode, the Edit option is hidden since we're already editing.
 */
export function ProvisionDrawerActionsMenu({
  provision,
  provisionsStore,
  isEditMode = false
}: ProvisionDrawerActionsMenuProps) {
  const { t } = useTypedI18n()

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
      testIdKey={ProvisionDrawerSelectors.actionsMenuKey}
    >
      {!isEditMode && (
        <MenuItem
          id="edit"
          textValue={t('common.labels.edit')}
          onAction={() => handleProvisionEdition(provisionsStore)(provision)}
        >
          <StandardIcon type="edit" />
          {t('common.labels.edit')}
        </MenuItem>
      )}
      <MenuItem
        id="delete"
        textValue={t('common.labels.delete')}
        onAction={() => handleProvisionDeletion(provisionsStore)(provision)}
      >
        <StandardIcon type="delete" />
        {t('common.labels.delete')}
      </MenuItem>
    </BasicMenu>
  )
}
