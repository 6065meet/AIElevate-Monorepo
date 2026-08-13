import { observer } from 'mobx-react-lite'
import { useEffect, useId } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, Heading, Paragraph } from '@/service-design-system'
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
        <div
          id={formId}
          className="flex flex-col h-full -mx-6 -mt-6 mb-0 overflow-hidden"
          data-testid={ProvisionDrawerSelectors.container}
        >
          {/* Header */}
          <div
            className="pb-4 px-6 pt-6 flex-shrink-0"
            data-testid={ProvisionDrawerSelectors.header}
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex flex-col gap-2 flex-1">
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
                <Paragraph testIdKey={ProvisionDrawerSelectors.descriptionKey}>
                  {t(
                    isEditMode
                      ? `${TRANS_BASE}.editMode.description`
                      : `${TRANS_BASE}.createMode.description`
                  )}
                </Paragraph>
              </div>

              <div className="flex items-center gap-1 flex-shrink-0">
                {isEditMode && contractProvisionsStore.drawerStore.data && (
                  <ProvisionDrawerActionsMenu
                    provision={contractProvisionsStore.drawerStore.data}
                    provisionsStore={contractProvisionsStore}
                    isEditMode={isEditMode}
                  />
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  iconAfter={<StandardIcon type="close" />}
                  onPress={handleClose(contractProvisionsStore)}
                  aria-label={t('common.labels.close')}
                  testIdKey={ProvisionDrawerSelectors.closeButtonKey}
                />
              </div>
            </div>
          </div>

          {/* Divider */}
          <hr
            className="border-t border-border flex-shrink-0"
            data-testid={ProvisionDrawerSelectors.divider}
          />

          {/* Content */}
          <div
            className="flex-1 overflow-y-auto px-6 py-6"
            data-testid={ProvisionDrawerSelectors.content}
          >
            <ProvisionFormFields provisionsStore={contractProvisionsStore} />
          </div>

          {/* Footer Actions */}
          <div
            className="border-t border-border px-6 py-4 flex-shrink-0"
            data-testid={ProvisionDrawerSelectors.footer}
          >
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
          </div>
        </div>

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
