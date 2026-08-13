import { TestSelectors } from '@/library-common-resources/testing'
import { BasicMenu, MenuItem } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'
import {
  handleModifierDeletion,
  handleModifierEdition
} from '../../ContractDetailsRoute/ContractModifiersRoute/ContractModifiersRoute.handlers'

const ModifierDrawerSelectors = TestSelectors.webapp.ModifierDrawerSelectors

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.modifiers.drawer.actions' as const

interface ModifierDrawerActionsMenuProps {
  modifier: ContractModifierEntity
  modifiersStore: ContractModifiersStore
  isEditMode?: boolean
}

/**
 * Actions menu (meatball menu) for the General Modifier Drawer.
 * Provides options for: Edit and Delete.
 * In edit mode, the Edit option is hidden since we're already editing.
 */
export function ModifierDrawerActionsMenu({
  modifier,
  modifiersStore,
  isEditMode = false
}: ModifierDrawerActionsMenuProps) {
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
      testIdKey={ModifierDrawerSelectors.actionsMenuKey}
    >
      {!isEditMode && (
        <MenuItem
          id="edit"
          textValue={t('common.labels.edit')}
          onAction={() => handleModifierEdition(modifiersStore)(modifier)}
        >
          <StandardIcon type="edit" />
          {t('common.labels.edit')}
        </MenuItem>
      )}
      <MenuItem
        id="delete"
        textValue={t('common.labels.delete')}
        onAction={() => handleModifierDeletion(modifiersStore)(modifier)}
      >
        <StandardIcon type="delete" />
        {t('common.labels.delete')}
      </MenuItem>
    </BasicMenu>
  )
}
