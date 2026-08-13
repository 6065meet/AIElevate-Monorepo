import { observer } from 'mobx-react-lite'
import { useId, useMemo, useRef, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { NewContractModifierEntity } from '@/src/entities/NewContractModifierEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import {
  DrawerDivider,
  DrawerHeader,
  FooterActions,
  FormFields
} from './GeneralModifierDrawerLayout.components'
import {
  useComponentMountedRef,
  useResetEntityOnMount,
  useSyncPayerId
} from './GeneralModifierDrawerLayout.effects'
import { handleCancel } from './GeneralModifierDrawerLayout.handlers'

const GeneralModifierDrawerSelectors =
  TestSelectors.webapp.GeneralModifierDrawerSelectors

import { useNavigationBlocker } from './GeneralModifierDrawerLayout.hooks'
import { TRANSLATION_KEYS } from './GeneralModifierDrawerLayout.utils'

// Cache plan type options to avoid repeated calls
const PLAN_TYPE_OPTIONS = NewContractModifierEntity.getPlanTypeOptions()

interface GeneralModifierDrawerLayoutProps {
  contractId: string
  onClose: () => void
}

export const GeneralModifierDrawerLayout = observer(
  function GeneralModifierDrawerLayout({
    contractId,
    onClose
  }: GeneralModifierDrawerLayoutProps) {
    const { t } = useTypedI18n()
    const { contractsStore, payersStore, rootStore } = useStores()
    const isMountedRef = useRef(true)
    const formId = useId()

    // Get the contract modifiers store for this contract
    const modifiersStore = contractsStore.getModifiersStore(contractId)

    // Get the contract details store to access the payer_id
    const contractDetailsStore = contractsStore.getDetailsStore(contractId)
    const payerId = contractDetailsStore.contractDetails?.payer_id ?? ''

    // Initialize the new modifier entity with the contract's payer ID
    const [modifierEntity] = useState(
      () => new NewContractModifierEntity(contractId, payerId)
    )
    const [isSaving, setIsSaving] = useState(false)

    // Reset entity when component mounts to ensure clean state
    useResetEntityOnMount(modifierEntity)

    // Cleanup on unmount: prevent state updates after unmount
    useComponentMountedRef(isMountedRef)

    // Update entity's payerId when contract details load to handle race condition
    useSyncPayerId(payerId, modifierEntity)

    // Get payer name for prefixing plan types
    const payerName = payerId ? payersStore.getPayerById(payerId)?.name : null

    // Plan type options from the central schema, prefixed with payer name
    const planTypeOptions = useMemo(() => {
      if (!payerName) return PLAN_TYPE_OPTIONS

      return PLAN_TYPE_OPTIONS.map(option => ({
        value: option.value,
        label: `${payerName} ${option.label}`
      }))
    }, [payerName])

    // Navigation blocker logic
    const { shouldBlockNavigation, handleLeave } =
      useNavigationBlocker(modifierEntity)

    const handleSave = async () => {
      // Validate payerId is loaded before allowing save
      if (!payerId) {
        rootStore.logger.warn(
          'Attempted to save modifier before payerId loaded'
        )
        return
      }

      // Validate the form before attempting to save
      const isValid = modifierEntity.validateForm()
      if (!isValid) {
        // Focus the first invalid field - inline validation provides user feedback
        setTimeout(() => {
          focusOnFirstInvalidControl(`#${formId}`)
        }, 0)
        return
      }

      setIsSaving(true)
      try {
        await modifiersStore.createModifier(modifierEntity)

        // Reset entity AFTER successful API call to clear unsaved changes flag
        // This prevents the navigation blocker from blocking our programmatic navigation
        modifierEntity.reset()

        // Navigate immediately after successful save, before grid refresh causes unmount
        // This matches the pattern used in StandardChargeDrawerLayout
        onClose()
      } catch (err) {
        // Error toast is already handled by the store
        rootStore.logger.error('Failed to save modifier:', err)
      } finally {
        // Only update state if component is still mounted
        if (isMountedRef.current) {
          setIsSaving(false)
        }
      }
    }

    const handleCancelClick = async () => {
      await handleCancel(modifierEntity, modifiersStore, onClose)
    }

    return (
      <>
        <div
          id={formId}
          className="flex flex-col h-full -mx-6 -mt-6 mb-0 overflow-hidden"
          data-testid={GeneralModifierDrawerSelectors.container}
        >
          <DrawerHeader t={t} />
          <DrawerDivider />
          <FormFields
            modifierEntity={modifierEntity}
            planTypeOptions={planTypeOptions}
            isSaving={isSaving}
            t={t}
          />
          <FooterActions
            isSaving={isSaving}
            onCancel={handleCancelClick}
            onSave={handleSave}
            t={t}
          />
        </div>

        {/* Unsaved Changes Prompt for browser navigation/refresh */}
        <UnsavedChangesPrompt
          hasUnsavedChanges={modifierEntity.hasUnsavedChanges}
          shouldBlock={shouldBlockNavigation}
          onLeave={handleLeave}
          title={t(TRANSLATION_KEYS.UNSAVED_CHANGES_TITLE)}
          message={t(TRANSLATION_KEYS.UNSAVED_CHANGES_MESSAGE)}
          confirmButtonLabel={t(TRANSLATION_KEYS.UNSAVED_CHANGES_DISCARD)}
          cancelButtonLabel={t(TRANSLATION_KEYS.CANCEL)}
        />
      </>
    )
  }
)
