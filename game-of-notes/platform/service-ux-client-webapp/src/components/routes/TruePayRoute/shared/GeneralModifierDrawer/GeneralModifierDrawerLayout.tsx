import { observer } from 'mobx-react-lite'
import { useEffect, useId, useMemo } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Loader } from '@/src/components/ui/Loader'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { NewContractModifierEntity } from '@/src/entities/NewContractModifierEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  DrawerDivider,
  DrawerHeader,
  FooterActions,
  FormFields
} from './GeneralModifierDrawerLayout.components'
import {
  handleCancel,
  handleLeave,
  handleModifierDrawerOnLoad,
  handleModifierDrawerOnUnload,
  handleSave
} from './GeneralModifierDrawerLayout.handlers'
import { TRANSLATION_KEYS } from './GeneralModifierDrawerLayout.utils'
import { GeneralModifierLoadingState } from './GeneralModifierLoadingState'

const GeneralModifierDrawerSelectors =
  TestSelectors.webapp.GeneralModifierDrawerSelectors

const PLAN_TYPE_OPTIONS = NewContractModifierEntity.getPlanTypeOptions()

interface GeneralModifierDrawerLayoutProps {
  contractId: string
  modifierId?: string // Optional: if provided, we're in edit mode
}

export const GeneralModifierDrawerLayout = observer(
  function GeneralModifierDrawerLayout({
    contractId,
    modifierId
  }: GeneralModifierDrawerLayoutProps) {
    const { t } = useTypedI18n()
    const { contractsStore, payersStore } = useStores()
    const formId = useId()

    const modifiersStore = contractsStore.getModifiersStore(contractId)
    const contractDetailsStore = contractsStore.getDetailsStore(contractId)
    const payerId = contractDetailsStore.contractDetails?.payerId

    const isEditMode = !!modifierId

    useEffect(() => {
      if (modifierId && payerId) {
        handleModifierDrawerOnLoad(
          contractsStore,
          contractId,
          modifierId,
          payerId
        )()
      } else if (payerId) {
        // Create mode - initialize a new form
        modifiersStore.initializeDrawerForm(payerId)
      }

      return handleModifierDrawerOnUnload(contractsStore, contractId)
    }, [modifierId, payerId, contractsStore, contractId, modifiersStore])

    const payerName = payerId ? payersStore.getPayerById(payerId)?.name : null

    const planTypeOptions = useMemo(() => {
      if (!payerName) return PLAN_TYPE_OPTIONS

      return PLAN_TYPE_OPTIONS.map(option => ({
        value: option.value,
        label: `${payerName} ${option.label}`
      }))
    }, [payerName])

    const onSave = handleSave(modifiersStore, isEditMode, formId)
    const onCancel = handleCancel(modifiersStore)
    const onLeave = handleLeave(modifiersStore)

    if (!payerId) {
      return null
    }

    return (
      <Loader
        stores={modifiersStore.modifierLoader}
        loadingComponent={<GeneralModifierLoadingState />}
      >
        <div
          id={formId}
          className="flex flex-col h-full -mx-6 -mt-6 mb-0 overflow-hidden"
          data-testid={GeneralModifierDrawerSelectors.container}
        >
          <DrawerHeader isEditMode={isEditMode} />
          <DrawerDivider />
          <FormFields
            modifiersStore={modifiersStore}
            planTypeOptions={planTypeOptions}
          />
          <FooterActions
            isSaving={modifiersStore.drawerIsSaving}
            isSaveButtonDisabled={modifiersStore.drawerIsSaveButtonDisabled}
            onCancel={onCancel}
            onSave={onSave}
            isEditMode={isEditMode}
          />
        </div>

        <UnsavedChangesPrompt
          hasUnsavedChanges={modifiersStore.drawerHasUnsavedChanges}
          shouldBlock={() => modifiersStore.drawerHasUnsavedChanges}
          onLeave={onLeave}
          title={t(TRANSLATION_KEYS.UNSAVED_CHANGES_TITLE)}
          message={t(TRANSLATION_KEYS.UNSAVED_CHANGES_MESSAGE)}
          confirmButtonLabel={t(TRANSLATION_KEYS.UNSAVED_CHANGES_DISCARD)}
          cancelButtonLabel={t(TRANSLATION_KEYS.CANCEL)}
        />
      </Loader>
    )
  }
)
