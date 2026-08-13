import { observer } from 'mobx-react-lite'
import { useEffect, useId, useMemo } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { DrawerContainer } from '@/src/components/ui/DrawerLayout'
import { Loader } from '@/src/components/ui/Loader'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { NewContractModifierEntity } from '@/src/entities/NewContractModifierEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { DrawerLoadingState } from '../DrawerLoadingState'
import { ModifierDrawerActionsMenu } from './ModifierDrawerActionsMenu'
import {
  DrawerHeader,
  FooterActions,
  FormFields
} from './ModifierDrawerLayout.components'
import {
  handleCancel,
  handleClose,
  handleLeave,
  handleModifierDrawerOnLoad,
  handleModifierDrawerOnUnload,
  handleSave
} from './ModifierDrawerLayout.handlers'

const ModifierDrawerSelectors = TestSelectors.webapp.ModifierDrawerSelectors

const PLAN_TYPE_OPTIONS = NewContractModifierEntity.getPlanTypeOptions()

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.modifiers.drawer' as const

interface ModifierDrawerLayoutProps {
  contractId: string
  modifierId?: string // Optional: if provided, we're in edit mode
}

export const ModifierDrawerLayout = observer(function ModifierDrawerLayout({
  contractId,
  modifierId
}: ModifierDrawerLayoutProps) {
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

  // Resolve payer name — getPayerById checks the local cache first and triggers
  // a background API fetch if the payer hasn't been loaded yet. Because the store
  // cache is MobX-observable, the component will re-render automatically once loaded.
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
  const onClose = handleClose(modifiersStore)
  const onLeave = handleLeave(modifiersStore)

  if (!payerId) {
    return null
  }

  return (
    <Loader
      stores={modifiersStore.modifierLoader}
      loadingComponent={
        <DrawerLoadingState ariaLabel={t(`${TRANS_BASE}.loading`)} />
      }
    >
      <DrawerContainer
        id={formId}
        data-testid={ModifierDrawerSelectors.container}
      >
        <DrawerHeader
          isEditMode={isEditMode}
          onClose={onClose}
          actionsMenu={
            isEditMode && modifiersStore.drawerStore.data ? (
              <ModifierDrawerActionsMenu
                modifier={modifiersStore.drawerStore.data}
                modifiersStore={modifiersStore}
                isEditMode={isEditMode}
              />
            ) : undefined
          }
        />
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
      </DrawerContainer>

      <UnsavedChangesPrompt
        hasUnsavedChanges={modifiersStore.drawerHasUnsavedChanges}
        onLeave={onLeave}
        title={t(
          isEditMode
            ? `${TRANS_BASE}.unsavedChanges.editTitle`
            : `${TRANS_BASE}.unsavedChanges.createTitle`
        )}
        message={t(`${TRANS_BASE}.unsavedChanges.message`)}
        confirmButtonLabel={t(`${TRANS_BASE}.unsavedChanges.discard`)}
        cancelButtonLabel={t('common.labels.cancel')}
      />
    </Loader>
  )
})
