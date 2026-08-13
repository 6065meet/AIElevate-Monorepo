import { observer } from 'mobx-react-lite'
import { useEffect, useId } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, Heading, Paragraph } from '@/service-design-system'
import {
  DrawerCloseButton,
  DrawerContainer,
  DrawerContent,
  DrawerFooter,
  DrawerSectionHeader
} from '@/src/components/ui/DrawerLayout'
import { Loader } from '@/src/components/ui/Loader'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { DrawerLoadingState } from '../DrawerLoadingState'
import { ProvisionDrawerActionsMenu } from './ProvisionDrawerActionsMenu'
import {
  handleCancel,
  handleClose,
  handleProvisionDrawerOnLoad,
  handleProvisionDrawerOnUnload,
  handleProvisionSave
} from './ProvisionDrawerLayout.handlers'
import { ProvisionFormFields } from './ProvisionFormFields'

const ProvisionDrawerSelectors = TestSelectors.webapp.ProvisionDrawerSelectors
const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.provisions.drawer' as const

interface ProvisionDrawerLayoutProps {
  contractId: string
  provisionId?: string // Optional: if provided, we're in edit mode
}

export const ProvisionDrawerLayout = observer(
  ({ contractId, provisionId }: ProvisionDrawerLayoutProps) => {
    const { t } = useTypedI18n()

    const { contractsStore } = useStores()
    const contractProvisionsStore =
      contractsStore.getProvisionsStore(contractId)
    const contractDetailsStore = contractsStore.getDetailsStore(contractId)

    const formId = useId()
    const isEditMode = !!provisionId
    const payerId = contractDetailsStore.contractDetails?.payerId

    useEffect(() => {
      if (provisionId && payerId) {
        handleProvisionDrawerOnLoad(
          contractsStore,
          contractId,
          provisionId,
          payerId
        )()
      } else if (payerId) {
        // Create mode - initialize a new form
        contractProvisionsStore.initializeDrawerForm(payerId)
      }

      return handleProvisionDrawerOnUnload(contractsStore, contractId)
    }, [
      provisionId,
      payerId,
      contractsStore,
      contractId,
      contractProvisionsStore
    ])

    if (!payerId) {
      return null
    }

    return (
      <Loader
        stores={contractProvisionsStore.provisionLoader}
        loadingComponent={
          <DrawerLoadingState ariaLabel={t(`${TRANS_BASE}.loading`)} />
        }
      >
        <DrawerContainer
          id={formId}
          data-testid={ProvisionDrawerSelectors.container}
        >
          {/* Header */}
          <DrawerSectionHeader
            data-testid={ProvisionDrawerSelectors.header}
            actions={
              <>
                {isEditMode && contractProvisionsStore.drawerStore.data && (
                  <ProvisionDrawerActionsMenu
                    provision={contractProvisionsStore.drawerStore.data}
                    provisionsStore={contractProvisionsStore}
                    isEditMode={isEditMode}
                  />
                )}
                <DrawerCloseButton
                  onPress={handleClose(contractProvisionsStore)}
                  testIdKey={ProvisionDrawerSelectors.closeButtonKey}
                />
              </>
            }
          >
            <div className="flex flex-col gap-2">
              <Heading
                level={2}
                variant="h5"
                testIdKey={ProvisionDrawerSelectors.titleKey}
              >
                {t(
                  isEditMode
                    ? `${TRANS_BASE}.editMode.title`
                    : `${TRANS_BASE}.createMode.title`
                )}
              </Heading>
              <Paragraph
                testIdKey={ProvisionDrawerSelectors.descriptionKey}
                variant="caption"
              >
                {t(
                  isEditMode
                    ? `${TRANS_BASE}.editMode.description`
                    : `${TRANS_BASE}.createMode.description`
                )}
              </Paragraph>
            </div>
          </DrawerSectionHeader>

          {/* Content */}
          <DrawerContent
            className="py-6"
            data-testid={ProvisionDrawerSelectors.content}
          >
            <ProvisionFormFields provisionsStore={contractProvisionsStore} />
          </DrawerContent>

          {/* Footer Actions */}
          <DrawerFooter data-testid={ProvisionDrawerSelectors.footer}>
            <div className="flex justify-end gap-3">
              <Button
                testIdKey={ProvisionDrawerSelectors.cancelButtonKey}
                variant="outline"
                onClick={handleCancel(contractProvisionsStore)}
              >
                {t(`${TRANS_BASE}.actions.cancel`)}
              </Button>
              <Button
                testIdKey={ProvisionDrawerSelectors.saveButtonKey}
                variant="default"
                subVariant="primary"
                iconBefore={
                  isEditMode ? (
                    <StandardIcon type="save" />
                  ) : (
                    <StandardIcon type="create" />
                  )
                }
                onClick={handleProvisionSave(
                  contractProvisionsStore,
                  isEditMode,
                  formId
                )}
                isDisabled={contractProvisionsStore.drawerIsSaveButtonDisabled}
              >
                {t(
                  isEditMode
                    ? `${TRANS_BASE}.editMode.saveButton`
                    : `${TRANS_BASE}.createMode.saveButton`
                )}
              </Button>
            </div>
          </DrawerFooter>
        </DrawerContainer>

        <UnsavedChangesPrompt
          hasUnsavedChanges={contractProvisionsStore.drawerHasUnsavedChanges}
          onLeave={() => contractProvisionsStore.resetDrawerForm()}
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
  }
)
