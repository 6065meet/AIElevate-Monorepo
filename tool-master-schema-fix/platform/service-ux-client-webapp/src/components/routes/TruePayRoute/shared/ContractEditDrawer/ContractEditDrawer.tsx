import { observer } from 'mobx-react-lite'
import { useId } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { DrawerContainer } from '@/src/components/ui/DrawerLayout'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  DrawerHeader,
  FooterActions,
  FormFields
} from './ContractEditDrawer.components'
import { handleCancel, handleSave } from './ContractEditDrawer.handlers'

const ContractEditDrawerSelectors =
  TestSelectors.webapp.ContractEditDrawerSelectors

const TRANS_BASE_UNSAVED =
  'routes.truePay.contractDetails.contractId.editContract.unsavedChanges' as const

export const ContractEditDrawer = observer(function ContractEditDrawer() {
  const { t } = useTypedI18n()
  const { contractsStore } = useStores()
  const { editDrawer } = contractsStore
  const formId = useId()

  const onSave = handleSave(contractsStore, formId)
  const onCancel = handleCancel(contractsStore)

  return (
    <>
      <DrawerContainer
        id={formId}
        data-testid={ContractEditDrawerSelectors.container}
      >
        <DrawerHeader onClose={onCancel} />
        <FormFields editDrawer={editDrawer} />
        <FooterActions
          isSaving={editDrawer.isSaving}
          isSaveButtonDisabled={editDrawer.isSaveButtonDisabled}
          onCancel={onCancel}
          onSave={onSave}
        />
      </DrawerContainer>

      <UnsavedChangesPrompt
        hasUnsavedChanges={editDrawer.hasUnsavedChanges}
        onLeave={() => editDrawer.resetUnsavedChanges()}
        title={t(`${TRANS_BASE_UNSAVED}.title`)}
        message={t(`${TRANS_BASE_UNSAVED}.message`)}
        confirmButtonLabel={t(`${TRANS_BASE_UNSAVED}.discard`)}
        cancelButtonLabel={t('common.labels.cancel')}
      />
    </>
  )
})
