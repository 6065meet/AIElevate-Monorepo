import { observer } from 'mobx-react-lite'
import { useEffect, useId } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { DrawerContainer } from '@/src/components/ui/DrawerLayout'
import { Loader } from '@/src/components/ui/Loader'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { DrawerLoadingState } from '../../TruePayRoute/shared/DrawerLoadingState'
import { EmailDigestDrawerActionsMenu } from './EmailDigestDrawerActionsMenu'
import {
  DrawerDivider,
  DrawerHeader,
  FooterActions,
  FormFields
} from './EmailDigestDrawerLayout.components'
import {
  handleCancel,
  handleClose,
  handleDelete,
  handleDrawerOnLoad,
  handleDrawerOnUnload,
  handleLeave,
  handleSave
} from './EmailDigestDrawerLayout.handlers'
import { ScheduleSummary } from './ScheduleSummary'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer' as const

interface EmailDigestDrawerLayoutProps {
  schedulerId?: string // Optional: if provided, we're in edit mode
}

export const EmailDigestDrawerLayout = observer(
  function EmailDigestDrawerLayout({
    schedulerId
  }: EmailDigestDrawerLayoutProps) {
    const { rootStore, emailDigestStore } = useStores()
    const { t } = rootStore.i18nHelpers
    const formId = useId()

    const isEditMode = !!schedulerId

    useEffect(() => {
      if (schedulerId) {
        handleDrawerOnLoad(emailDigestStore, schedulerId)()
      } else {
        // Create mode - initialize a new form
        emailDigestStore.initializeDrawerForm()
      }

      return handleDrawerOnUnload(emailDigestStore)
    }, [schedulerId, emailDigestStore])

    const onSave = handleSave(emailDigestStore, isEditMode, formId)
    const onCancel = handleCancel(emailDigestStore)
    const onClose = handleClose(emailDigestStore)
    const onLeave = handleLeave(emailDigestStore)
    const onDelete = handleDelete(emailDigestStore)

    return (
      <Loader
        stores={emailDigestStore.drawerLoader}
        loadingComponent={
          <DrawerLoadingState ariaLabel={t(`${TRANS_BASE}.loading`)} />
        }
      >
        <DrawerContainer
          id={formId}
          data-testid={EmailDigestDrawerSelectors.container}
        >
          <DrawerHeader
            isEditMode={isEditMode}
            onClose={onClose}
            actionsMenu={
              isEditMode && emailDigestStore.drawerStore.data ? (
                <EmailDigestDrawerActionsMenu
                  scheduler={emailDigestStore.drawerStore.data}
                  emailDigestStore={emailDigestStore}
                  isEditMode={isEditMode}
                />
              ) : undefined
            }
          />
          <FormFields emailDigestStore={emailDigestStore} />
          <DrawerDivider />
          <div
            className="px-6 py-4"
            data-testid={EmailDigestDrawerSelectors.scheduleSummaryWrapper}
          >
            <ScheduleSummary
              scheduleSummary={emailDigestStore.drawerScheduleSummary}
              nextSendDisplay={emailDigestStore.drawerNextSendDisplay}
            />
          </div>
          <FooterActions
            isSaving={emailDigestStore.drawerIsSaving}
            isSaveButtonDisabled={emailDigestStore.drawerIsSaveButtonDisabled}
            onCancel={onCancel}
            onSave={onSave}
            onDelete={isEditMode ? onDelete : undefined}
            isEditMode={isEditMode}
          />
        </DrawerContainer>

        <UnsavedChangesPrompt
          hasUnsavedChanges={emailDigestStore.drawerHasUnsavedChanges}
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
  }
)
