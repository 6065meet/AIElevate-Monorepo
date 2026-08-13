import { action } from 'mobx'
import type React from 'react'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import type { StandardChargeDetailStore } from '@/src/stores/StandardChargeDetailStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import type { StandardChargeDrawerTab } from './StandardChargeDrawerLayout.constants'
import { promptForUnsavedChanges } from './StandardChargeDrawerLayout.utils'

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages' as const

/**
 * Handler for leaving the drawer (used by UnsavedChangesPrompt)
 * Called when user confirms they want to discard changes via the browser navigation prompt
 * Marks form as saved to prevent prompt from showing again
 */
export const handleLeave = (detailStore: StandardChargeDetailStore) =>
  action(() => {
    // Mark as saved to prevent the prompt from showing again
    detailStore.markAsSaved()
  })

/**
 * Handler for tab change in the drawer
 */
export const handleTabChange = (
  drawerTabs: readonly StandardChargeDrawerTab[],
  chargesStore: ContractChargesStore | AllStandardChargesStore,
  contractId: string | undefined,
  standardChargeId: string | undefined
) =>
  action((key: React.Key) => {
    const selectedTabConfig = drawerTabs.find(tab => tab.id === key)
    if (selectedTabConfig && standardChargeId) {
      // Build params object conditionally based on what's available
      const params = contractId
        ? { contractId, standardChargeId }
        : { standardChargeId }

      chargesStore.ui.navigate({
        to: selectedTabConfig.route,
        params: params
      })
    }
  })

/**
 * Handler for entering edit mode
 * Navigates to the edit route which will auto-enter edit mode
 * @param returnToTab - The tab to return to after cancel/save (e.g., 'summary', 'top-claims')
 */
export const handleEditClick = (
  charge: ContractChargeEntity | null | undefined,
  chargesStore: ContractChargesStore | AllStandardChargesStore | null,
  returnToTab?: 'summary' | 'top-claims'
) =>
  action(() => {
    if (!chargesStore || !charge) return

    const isAllStandardChargesView =
      chargesStore instanceof AllStandardChargesStore

    if (isAllStandardChargesView) {
      // All standard charges context: navigate to all charges edit route
      chargesStore.ui.navigate({
        to: '/true-pay/standard-charges/$standardChargeId/edit',
        params: { standardChargeId: charge.id },
        search: { returnTo: returnToTab }
      })
    } else {
      // Contract context: navigate to contract edit route
      const contractId = chargesStore.contractId ?? charge.contractId
      chargesStore.ui.navigate({
        to: '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/edit',
        params: { contractId, standardChargeId: charge.id },
        search: { returnTo: returnToTab }
      })
    }
  })

/**
 * Handler for canceling edit mode
 * Prompts for unsaved changes, then either returns to detail view or closes the drawer
 */
export const handleCancelEdit = (
  detailStore: StandardChargeDetailStore,
  drawerStore: DrawerStore<ContractChargeEntity>,
  chargesStore: ContractChargesStore | AllStandardChargesStore | null
) =>
  action(async (): Promise<void> => {
    // Prompt for unsaved changes if needed
    const shouldProceed = await promptForUnsavedChanges(
      detailStore,
      true // Use "Back" label for cancel button
    )
    if (!shouldProceed) return

    // Mark as saved to prevent browser navigation prompt
    detailStore.markAsSaved()

    const returnTo = detailStore.returnTo

    if (detailStore.isEditMode || detailStore.isDuplicateMode) {
      // Edit or duplicate mode: navigate to the specified tab if returnTo is set, otherwise close
      const charge = detailStore.charge
      if (returnTo && charge?.id && chargesStore) {
        const isAllStandardChargesView =
          chargesStore instanceof AllStandardChargesStore

        // Determine the route based on returnTo value
        const route =
          returnTo === 'top-claims'
            ? isAllStandardChargesView
              ? '/true-pay/standard-charges/$standardChargeId/top-claims'
              : '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/top-claims'
            : isAllStandardChargesView
              ? '/true-pay/standard-charges/$standardChargeId/summary'
              : '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/summary'

        if (isAllStandardChargesView) {
          // All standard charges context (no contract ID)
          drawerStore.ui.navigate({
            to: route,
            params: { standardChargeId: charge.id }
          })
        } else {
          // Contract context: navigate to contract route
          const contractId = detailStore.contractId ?? charge.contractId
          drawerStore.ui.navigate({
            to: route,
            params: { contractId, standardChargeId: charge.id }
          })
        }
      } else {
        // No returnTo or not in edit/duplicate mode: close the drawer
        drawerStore.close()
      }
      return
    } else {
      // View or create mode: close the drawer
      drawerStore.close()
    }
  })

/**
 * Handler for saving charge edits, creating a new charge, or duplicating an existing charge
 * @param detailStore - The detail store managing drawer mode state
 * @param drawerStore - The drawer store for updating drawer data after save
 */
export const handleSaveEdit = (
  detailStore: StandardChargeDetailStore,
  drawerStore: DrawerStore<ContractChargeEntity>,
  chargesStore: ContractChargesStore | AllStandardChargesStore | null,
  formId: string
) =>
  action(async (): Promise<void> => {
    if (!detailStore.formData) return

    // Validate the form before attempting to save
    const isValid = detailStore.validateForm()
    if (!isValid) {
      // Focus the first invalid field - inline validation provides user feedback
      setTimeout(() => {
        focusOnFirstInvalidControl(`#${formId}`)
      }, 0)
      return
    }

    detailStore.setSaving(true)

    try {
      const saveOperation = await detailStore.saveCharge()

      if (!detailStore.shouldCreateOnSave && detailStore.charge) {
        drawerStore.setData(detailStore.charge)
      }

      if (saveOperation === 'create') {
        const successTitle = detailStore.isDuplicateMode
          ? detailStore.t(`${TRANS_BASE}.duplicateSuccess`)
          : detailStore.t(`${TRANS_BASE}.createSuccess`)

        const successDescription = detailStore.isDuplicateMode
          ? detailStore.t(`${TRANS_BASE}.duplicateDescription`)
          : detailStore.t(`${TRANS_BASE}.createDescription`)

        detailStore.ui.toast({
          title: successTitle,
          description: successDescription,
          variant: 'success'
        })
      } else {
        detailStore.ui.toast({
          title: detailStore.t(`${TRANS_BASE}.updateSuccess`),
          description: detailStore.t(`${TRANS_BASE}.updateDescription`),
          variant: 'success'
        })
      }

      // Refresh the grid to fetch the new/updated data
      chargesStore?.refreshGrid()

      // Mark as saved to bypass unsaved changes prompt
      // Must be called BEFORE navigation to prevent the prompt
      detailStore.markAsSaved()

      // Determine where to navigate after save
      const charge = detailStore.charge
      const returnTo = detailStore.returnTo

      // In create/duplicate mode, close the drawer after save
      // (For duplicate, a new charge was created, so returning to the original charge is confusing)
      // In edit mode, navigate to the specified tab or summary view
      if (detailStore.shouldCreateOnSave) {
        // Always close the drawer after creating or duplicating
        drawerStore.close()
        return
      }
      // Edit mode: navigate to the specified tab or summary view
      if (charge?.id && chargesStore) {
        const isAllStandardChargesView =
          chargesStore instanceof AllStandardChargesStore

        // Determine the route based on returnTo value (default to summary if not specified)
        const route =
          returnTo === 'top-claims'
            ? isAllStandardChargesView
              ? '/true-pay/standard-charges/$standardChargeId/top-claims'
              : '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/top-claims'
            : isAllStandardChargesView
              ? '/true-pay/standard-charges/$standardChargeId/summary'
              : '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/summary'

        if (isAllStandardChargesView) {
          // All standard charges context (no contract ID)
          drawerStore.ui.navigate({
            to: route,
            params: { standardChargeId: charge.id }
          })
        } else {
          // Contract context: navigate to contract route
          const contractId = detailStore.contractId ?? charge.contractId
          drawerStore.ui.navigate({
            to: route,
            params: { contractId, standardChargeId: charge.id }
          })
        }
      }
    } catch (error) {
      detailStore.logger.error('Failed to save charge:', error)
      detailStore.ui.toast({
        title: detailStore.t(`${TRANS_BASE}.saveError`),
        description: getExceptionMessage(
          error,
          detailStore.t(`${TRANS_BASE}.saveFailed`)
        ),
        variant: 'destructive'
      })
    } finally {
      detailStore.setSaving(false)
    }
  })

/**
 * Handler for closing the drawer (resets edit/create mode)
 * Just closes the drawer, letting the UnsavedChangesPrompt blocker handle the prompt
 */
export const handleClose = action(
  (drawerStore: DrawerStore<ContractChargeEntity>): void => {
    // Close the drawer - UnsavedChangesPrompt blocker will handle the prompt if needed
    drawerStore.close()
  }
)
