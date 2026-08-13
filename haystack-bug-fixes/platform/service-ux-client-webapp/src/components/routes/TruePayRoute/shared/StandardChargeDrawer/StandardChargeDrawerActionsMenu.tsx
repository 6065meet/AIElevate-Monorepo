import { FileText } from 'lucide-react'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicMenu, MenuItem } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import {
  handleDelete,
  handleDuplicate,
  handleGoToContract,
  handleShare
} from './StandardChargeDrawerActionsMenu.handlers'
import { handleEditClick } from './StandardChargeDrawerLayout.handlers'
import { useChargesStore } from './StandardChargeDrawerLayout.hooks'

const { drawer } = TestSelectors.pages.ContractStandardChargesRouteSelectors
const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions' as const
const TRANS_EDIT = 'common.labels.edit' as const
const TRANS_DELETE = 'common.labels.delete' as const
const ICON_SIZE = 16
const DELETE_ICON = <StandardIcon type="delete" size={ICON_SIZE} />
const COPY_ICON = <StandardIcon type="copy" size={ICON_SIZE} />
const SHARE_ICON = <StandardIcon type="share" size={ICON_SIZE} />
const EDIT_ICON = <StandardIcon type="edit" size={ICON_SIZE} />

interface StandardChargeDrawerActionsMenuProps {
  charge: ContractChargeEntity
  drawerStore: DrawerStore<ContractChargeEntity>
  currentTab?: 'summary' | 'top-claims'
}

/**
 * Actions menu (meatball menu) for the Standard Charge Drawer.
 * Provides options for: Go to Contract, Share, Edit, Duplicate, and Delete.
 */
export function StandardChargeDrawerActionsMenu({
  charge,
  drawerStore,
  currentTab = 'summary'
}: StandardChargeDrawerActionsMenuProps) {
  const { t } = useTypedI18n()
  const { chargesStore } = useChargesStore()
  if (!chargesStore) return null
  const isAllStandardChargesView =
    chargesStore instanceof AllStandardChargesStore
  const onShare = handleShare(charge, chargesStore, isAllStandardChargesView)
  const onEdit = handleEditClick(charge, chargesStore, currentTab) // Pass current tab
  const onDuplicate = handleDuplicate(charge, chargesStore, currentTab) // Pass current tab
  const onGoToContract = handleGoToContract(charge, chargesStore)
  const onDelete = handleDelete(charge, chargesStore, drawerStore)

  // Check if payer is unknown/missing - disable Go to Contract if payer is missing.
  // A charge is considered unknown only when both payerId and payerName are absent.
  // If we have either the internal ID or the name, we can resolve enough context.
  const isPayerUnknown = !charge.payerId && !charge.payerName

  return (
    <BasicMenu
      ariaLabel={t(`${TRANS_BASE}.moreOptions`)}
      variant="ghost"
      size="icon"
      icon={<StandardIcon type="more" size={ICON_SIZE} />}
      autoFocus={false}
      tooltip={{
        content: t(`${TRANS_BASE}.moreOptions`)
      }}
    >
      {isAllStandardChargesView ? (
        <>
          <MenuItem
            id="go-to-contract"
            textValue={t(`${TRANS_BASE}.goToContract`)}
            onAction={onGoToContract}
            isDisabled={isPayerUnknown}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.goToContractKey}
          >
            <FileText size={ICON_SIZE} />
            {t(`${TRANS_BASE}.goToContract`)}
          </MenuItem>
          <MenuItem
            id="share"
            textValue={t(`${TRANS_BASE}.share`)}
            onAction={onShare}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.shareKey}
          >
            {SHARE_ICON}
            {t(`${TRANS_BASE}.share`)}
          </MenuItem>
          <MenuItem
            id="edit"
            textValue={t(TRANS_EDIT)}
            onAction={onEdit}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.editKey}
          >
            {EDIT_ICON}
            {t(TRANS_EDIT)}
          </MenuItem>
          <MenuItem
            id="delete"
            textValue={t(TRANS_DELETE)}
            onAction={onDelete}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.deleteKey}
          >
            {DELETE_ICON}
            {t(TRANS_DELETE)}
          </MenuItem>
        </>
      ) : (
        <>
          <MenuItem
            id="share"
            textValue={t(`${TRANS_BASE}.share`)}
            onAction={onShare}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.shareKey}
          >
            {SHARE_ICON}
            {t(`${TRANS_BASE}.share`)}
          </MenuItem>
          <MenuItem
            id="edit"
            textValue={t(TRANS_EDIT)}
            onAction={onEdit}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.editKey}
          >
            {EDIT_ICON}
            {t(TRANS_EDIT)}
          </MenuItem>
          <MenuItem
            id="duplicate"
            textValue={t(`${TRANS_BASE}.duplicate`)}
            onAction={onDuplicate}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.duplicateKey}
          >
            {COPY_ICON}
            {t(`${TRANS_BASE}.duplicate`)}
          </MenuItem>
          <MenuItem
            id="delete"
            textValue={t(TRANS_DELETE)}
            onAction={onDelete}
            data-testid={drawer.actionsMenu.datatestId}
            data-testid-key={drawer.actionsMenu.deleteKey}
          >
            {DELETE_ICON}
            {t(TRANS_DELETE)}
          </MenuItem>
        </>
      )}
    </BasicMenu>
  )
}
