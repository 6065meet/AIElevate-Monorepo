import {
  Copy,
  Edit2,
  FileText,
  MoreVertical,
  Share2,
  Trash2
} from 'lucide-react'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicMenu, MenuItem } from '@/service-design-system'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import { handleEditClick } from './StandardChargeDrawerLayout.handlers'

const ICON_SIZE = 16
const { drawer } = TestSelectors.pages.ContractStandardChargesRouteSelectors

interface StandardChargeDrawerActionsMenuProps {
  charge: ContractChargeEntity
  chargesStore: ContractChargesStore | AllStandardChargesStore
}

/**
 * Actions menu (meatball menu) for the Standard Charge Drawer.
 * Provides options for: Go to Contract, Share, Edit, and Delete.
 */
export function StandardChargeDrawerActionsMenu({
  charge,
  chargesStore
}: StandardChargeDrawerActionsMenuProps) {
  const { t } = useTypedI18n()

  // Determine if this is the All Standard Charges view
  const isAllStandardChargesView =
    chargesStore instanceof AllStandardChargesStore

  return (
    <BasicMenu
      ariaLabel={t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.moreOptions'
      )}
      variant="ghost"
      size="icon"
      icon={<MoreVertical size={ICON_SIZE} />}
      autoFocus={false}
      tooltip={{
        content: t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.moreOptions'
        )
      }}
    >
      {isAllStandardChargesView ? (
        <>
          <MenuItem
            id="go-to-contract"
            textValue={t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.goToContract'
            )}
            isDisabled={true}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.goToContractKey}
          >
            <FileText size={ICON_SIZE} />
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.goToContract'
            )}
          </MenuItem>
          <MenuItem
            id="share"
            textValue={t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.share'
            )}
            isDisabled={true}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.shareKey}
          >
            <Share2 size={ICON_SIZE} />
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.share'
            )}
          </MenuItem>
          <MenuItem
            id="edit"
            textValue={t('common.labels.edit')}
            onAction={() => handleEditClick(charge, chargesStore)}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.editKey}
          >
            <Edit2 size={ICON_SIZE} />
            {t('common.labels.edit')}
          </MenuItem>
          <MenuItem
            id="delete"
            textValue={t('common.labels.delete')}
            isDisabled={true}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.deleteKey}
          >
            <Trash2 size={ICON_SIZE} />
            {t('common.labels.delete')}
          </MenuItem>
        </>
      ) : (
        <>
          <MenuItem
            id="share"
            textValue={t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.share'
            )}
            isDisabled={true}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.shareKey}
          >
            <Share2 size={ICON_SIZE} />
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.share'
            )}
          </MenuItem>
          <MenuItem
            id="edit"
            textValue={t('common.labels.edit')}
            onAction={() => handleEditClick(charge, chargesStore)}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.editKey}
          >
            <Edit2 size={ICON_SIZE} />
            {t('common.labels.edit')}
          </MenuItem>
          <MenuItem
            id="duplicate"
            textValue={t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.duplicate'
            )}
            isDisabled={true}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.duplicateKey}
          >
            <Copy size={ICON_SIZE} />
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.duplicate'
            )}
          </MenuItem>
          <MenuItem
            id="delete"
            textValue={t('common.labels.delete')}
            isDisabled={true}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.deleteKey}
          >
            <Trash2 size={ICON_SIZE} />
            {t('common.labels.delete')}
          </MenuItem>
        </>
      )}
    </BasicMenu>
  )
}
