import { useNavigate } from '@tanstack/react-router'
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
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import {
  handleDelete,
  handleDuplicate,
  handleGoToContract,
  handleShare
} from './StandardChargeDrawerActionsMenu.handlers'
import { handleEditClick } from './StandardChargeDrawerLayout.handlers'

const ICON_SIZE = 16
const { drawer } = TestSelectors.pages.ContractStandardChargesRouteSelectors

interface StandardChargeDrawerActionsMenuProps {
  charge: ContractChargeEntity
  chargesStore: ContractChargesStore | AllStandardChargesStore
  drawerStore: DrawerStore<ContractChargeEntity>
}

/**
 * Actions menu (meatball menu) for the Standard Charge Drawer.
 * Provides options for: Go to Contract, Share, Edit, Duplicate, and Delete.
 */
export function StandardChargeDrawerActionsMenu({
  charge,
  chargesStore,
  drawerStore
}: StandardChargeDrawerActionsMenuProps) {
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const navigate = useNavigate()

  const isAllStandardChargesView =
    chargesStore instanceof AllStandardChargesStore

  const onShare = () =>
    handleShare(charge, chargesStore, isAllStandardChargesView, toast, t)
  const onEdit = () => handleEditClick(charge, chargesStore)
  const onDuplicate = () =>
    handleDuplicate(charge, chargesStore, navigate, toast, t)
  const onGoToContract = () => handleGoToContract(charge, navigate, toast, t)
  const onDelete = () => handleDelete(charge, chargesStore, drawerStore, toast)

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
            onAction={onGoToContract}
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
            onAction={onShare}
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
            onAction={onEdit}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.editKey}
          >
            <Edit2 size={ICON_SIZE} />
            {t('common.labels.edit')}
          </MenuItem>
          <MenuItem
            id="delete"
            textValue={t('common.labels.delete')}
            onAction={onDelete}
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
            onAction={onShare}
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
            onAction={onEdit}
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
            onAction={onDuplicate}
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
            onAction={onDelete}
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
