import type { CalendarDate } from '@internationalized/date'
import { Wand } from 'lucide-react'
import { action } from 'mobx'
import { createElement } from 'react'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { isDuplicateContractNameError } from '@/src/libs/helpers/isDuplicateContractNameError'
import type {
  ContractEditDrawerStore,
  ToggleableStatus
} from '@/src/stores/ContractEditDrawerStore'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'

const TRANS_BASE_MESSAGES =
  'routes.truePay.contractDetails.contractId.editContract.messages' as const
const TRANS_BASE_ACTIVATE_MODAL =
  'routes.truePay.contractDetails.contractId.activateContract.confirmationModal' as const
const TRANS_BASE_DEACTIVATE = 'routes.truePay.deactivateContract' as const

/**
 * Creates a stateless save handler
 */
export function handleSave(contractsStore: ContractsStore, formId: string) {
  const { editDrawer } = contractsStore

  return action((): void => {
    const isValid = editDrawer.validateForm()

    if (!isValid) {
      setTimeout(() => {
        focusOnFirstInvalidControl(`#${formId}`)
      }, 0)
      return
    }

    const originalStatus = editDrawer.drawerStore.data?.status ?? null
    const newStatus = editDrawer.status

    const proceed = (): void => {
      editDrawer
        .saveContract()
        .then(() => {
          contractsStore.ui.toast({
            title: contractsStore.t(`${TRANS_BASE_MESSAGES}.updateSuccess`),
            description: contractsStore.t(
              `${TRANS_BASE_MESSAGES}.updateSuccessDescription`
            ),
            variant: 'success'
          })
          editDrawer.close()
        })
        .catch(error => {
          contractsStore.logger.error('Failed to save contract:', error)

          if (isDuplicateContractNameError(error)) {
            setTimeout(() => {
              focusOnFirstInvalidControl(`#${formId}`)
            }, 0)
            return
          }

          contractsStore.ui.toast({
            title: contractsStore.t(`${TRANS_BASE_MESSAGES}.updateError`),
            description: getExceptionMessage(error),
            variant: 'destructive'
          })
        })
    }

    const isStatusChanging =
      (newStatus === 'active' || newStatus === 'inactive') &&
      newStatus !== originalStatus

    if (!isStatusChanging) {
      proceed()
      return
    }

    if (newStatus === 'inactive') {
      // Reuse the same type-to-confirm UX as the Deactivate row-menu action
      const contractNameTokens = { contractName: editDrawer.contractName }
      contractsStore.stores.deleteConfirmationStore.open({
        itemName: contractsStore.t(`${TRANS_BASE_DEACTIVATE}.itemName`),
        recordName: contractsStore.t(
          `${TRANS_BASE_DEACTIVATE}.itemNameAndContractName`,
          contractNameTokens
        ),
        title: contractsStore.t(`${TRANS_BASE_DEACTIVATE}.title`),
        warningMessage: contractsStore.ui.tReact(
          `${TRANS_BASE_DEACTIVATE}.description`,
          contractNameTokens
        ),
        confirmLabel: contractsStore.ui.tReact(
          `${TRANS_BASE_DEACTIVATE}.confirmLabel`
        ),
        confirmText: contractsStore.t(`${TRANS_BASE_DEACTIVATE}.confirmText`),
        confirmButtonLabel: contractsStore.t(
          `${TRANS_BASE_DEACTIVATE}.confirmButton`
        ),
        cancelButtonLabel: contractsStore.t(
          `${TRANS_BASE_DEACTIVATE}.cancelButton`
        ),
        placeholder: contractsStore.t(`${TRANS_BASE_DEACTIVATE}.placeholder`),
        confirmButtonProps: {
          iconBefore: contractsStore.ui.createStandardIcon('deactivate')
        },
        errorTitle: contractsStore.t(`${TRANS_BASE_DEACTIVATE}.failure.title`),
        errorMessage: contractsStore.t(
          `${TRANS_BASE_DEACTIVATE}.failure.description`
        ),
        showSuccessToast: false,
        onConfirm: async () => {
          await editDrawer.saveContract()
        },
        onSuccess: () => {
          contractsStore.ui.toast({
            title: contractsStore.t(`${TRANS_BASE_MESSAGES}.updateSuccess`),
            description: contractsStore.t(
              `${TRANS_BASE_MESSAGES}.updateSuccessDescription`
            ),
            variant: 'success'
          })
          editDrawer.close()
        }
      })
      return
    }

    // Activation: simple confirm dialog (no type-to-confirm)
    contractsStore.ui
      .showConfirm(
        contractsStore.ui.tReact(`${TRANS_BASE_ACTIVATE_MODAL}.description`, {
          contractName: editDrawer.contractName
        }),
        {
          title: contractsStore.t(`${TRANS_BASE_ACTIVATE_MODAL}.title`),
          confirmLabel: contractsStore.t(
            `${TRANS_BASE_ACTIVATE_MODAL}.confirm`
          ),
          cancelLabel: contractsStore.t(`${TRANS_BASE_ACTIVATE_MODAL}.cancel`),
          confirmButtonProps: {
            variant: 'default',
            iconBefore: createElement(Wand)
          }
        }
      )
      .then(confirmed => {
        if (confirmed) proceed()
      })
  })
}

/**
 * Cancel / X close button handler. Delegates to drawerStore.requestClose()
 * so backdrop click and Escape use the same path; useDrawerRouteSync in the
 * parent route sets the onRequestClose handler that navigates back.
 * UnsavedChangesPrompt handles the blocking dialog when changes are present.
 */
export function handleCancel(contractsStore: ContractsStore) {
  return action((): void => {
    void contractsStore.editDrawer.drawerStore.requestClose()
  })
}

export const handlePayerPickerChange = (editDrawer: ContractEditDrawerStore) =>
  action((selectedItems: Array<{ id: string; name: string }>) => {
    editDrawer.setPayer(selectedItems[0]?.id ?? '')
  })

export const handleOrganizationChange = (editDrawer: ContractEditDrawerStore) =>
  action((selectedItems: Array<{ id: string; name: string }>) => {
    editDrawer.setOrganizationIds(selectedItems.map(item => item.id))
  })

export const handleEffectiveDateChange = (
  editDrawer: ContractEditDrawerStore
) =>
  action((value: CalendarDate | null) => {
    editDrawer.setEffectiveDate(value)
  })

export const handleEndDateChange = (editDrawer: ContractEditDrawerStore) =>
  action((value: CalendarDate | null) => {
    editDrawer.setEndDate(value)
  })

export const handleStatusChange = (editDrawer: ContractEditDrawerStore) =>
  action((selectedItems: Array<{ id: ToggleableStatus; name: string }>) => {
    const id = selectedItems[0]?.id
    if (id) {
      editDrawer.setStatus(id)
    }
  })
