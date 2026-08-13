import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Skeleton, Tab, TabList, TabPanel, Tabs } from '@/service-design-system'
import { DrawerContainer, DrawerFooter } from '@/src/components/ui/DrawerLayout'
import { useStores } from '@/src/hooks/useStores'
import { useUnsavedChangesBlocker } from '@/src/hooks/useUnsavedChangesBlocker'
import { DetailsFooter } from './DetailsFooter'
import { DetailsTab } from './DetailsTab'
import { DrawerHeader } from './DrawerHeader'
import { EmailDigestDrawerActionsMenu } from './EmailDigestDrawerActionsMenu'
import {
  EMAIL_DIGEST_EDIT_DRAWER_TABS,
  type EmailDigestDrawerTab
} from './EmailDigestDrawerLayout.constants'
import {
  handleCancel,
  handleCancelEdit,
  handleDelete,
  handleDrawerOnLoad,
  handleDrawerOnUnload,
  handleEnterEditMode,
  handleLeave,
  handlePreview,
  handleSave,
  handleTabChange
} from './EmailDigestDrawerLayout.handlers'
import { FormFieldsErrorAlert } from './FormFieldsErrorAlert'
import { ReportsTab } from './ReportsTab'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer' as const

interface EmailDigestDrawerLayoutProps {
  schedulerId?: string // Optional: if provided, we're in edit mode
  tab?: EmailDigestDrawerTab
  initialEditMode?: boolean
}

export const EmailDigestDrawerLayout = observer(
  function EmailDigestDrawerLayout({
    schedulerId,
    tab = 'details',
    initialEditMode
  }: EmailDigestDrawerLayoutProps) {
    const { rootStore, emailDigestStore } = useStores()
    const { t } = rootStore.i18nHelpers
    const validationScopeId = emailDigestStore.drawerFormStore.validationScopeId

    const hasExistingScheduler = !!schedulerId
    // Derived directly from URL state: no local state needed
    const isInteractiveEditMode = initialEditMode ?? !hasExistingScheduler
    const isReadOnlyMode = hasExistingScheduler && !isInteractiveEditMode

    // Capture the view-mode value at the time the load effect fires. We
    // intentionally do NOT include isReadOnlyMode in the effect deps — the
    // load should only re-run when schedulerId changes, not when the user
    // manually switches between view and edit via the URL.
    const isViewModeRef = useRef(isReadOnlyMode)
    isViewModeRef.current = isReadOnlyMode

    // Likewise, preserve the tab that initiated the load so post-load
    // validation can honor a direct navigation to Generated Reports.
    const requestedTabRef = useRef(tab)
    requestedTabRef.current = tab

    // Read the pending-focus flag in the render phase so MobX tracks it and
    // triggers a re-render (and subsequent effect run) when it changes.
    const pendingEditModeValidationFocus =
      emailDigestStore.pendingEditModeValidationFocus

    const pendingViewModeFocus = emailDigestStore.pendingViewModeFocus

    useEffect(() => {
      if (schedulerId) {
        handleDrawerOnLoad(
          emailDigestStore,
          schedulerId,
          isViewModeRef.current,
          requestedTabRef.current
        )()
      } else {
        // Create mode - initialize a new form
        emailDigestStore.initializeDrawerForm()
      }

      return handleDrawerOnUnload(emailDigestStore)
    }, [schedulerId, emailDigestStore])

    // After navigating into edit mode due to validation errors, focus the first
    // invalid control once the edit-mode DOM is committed.
    // Also clears $drawerIsPostLoadValidating here (not in the handler) so the
    // skeleton stays visible through the full view→edit route transition — the
    // route update and the MobX flag are separate React update cycles, and
    // clearing the flag too early would flash the read-only form between them.
    useEffect(() => {
      if (pendingEditModeValidationFocus && isInteractiveEditMode) {
        emailDigestStore.drawerFormStore.focusFirstInvalidControl()
        emailDigestStore.setPendingEditModeValidationFocus(false)
        emailDigestStore.setDrawerPostLoadValidating(false)
      }
    }, [
      pendingEditModeValidationFocus,
      isInteractiveEditMode,
      emailDigestStore
    ])

    // After the scheduler loads in view mode, move focus to the Edit button so
    // keyboard users land on an actionable control rather than a locked field.
    // The Edit button only exists in the Details tab footer. If the drawer
    // opened on another tab (e.g. Reports), clear the flag immediately so it
    // doesn't auto-focus the button if the user manually navigates to Details
    // later — that navigation is deliberate and shouldn't steal focus.
    useEffect(() => {
      if (!pendingViewModeFocus || !isReadOnlyMode) return

      if (tab !== 'details') {
        emailDigestStore.setPendingViewModeFocus(false)
        return
      }

      const editButton = document.querySelector<HTMLElement>(
        `#${CSS.escape(validationScopeId)} [data-testid-key="${EmailDigestDrawerSelectors.editButtonKey}"]`
      )
      if (!editButton) return

      editButton.focus()
      emailDigestStore.setPendingViewModeFocus(false)
    }, [
      pendingViewModeFocus,
      isReadOnlyMode,
      tab,
      validationScopeId,
      emailDigestStore
    ])

    const onSave = handleSave(emailDigestStore, {
      closeOnSuccess: !hasExistingScheduler,
      onSuccess: hasExistingScheduler
        ? () => {
            emailDigestStore.ui.navigate({
              to: '/email-digest/$schedulerId/edit/details',
              params: { schedulerId },
              search: {},
              replace: true
            })
          }
        : undefined
    })
    const onCancel =
      hasExistingScheduler && schedulerId
        ? handleCancelEdit(emailDigestStore, schedulerId)
        : handleCancel(emailDigestStore)
    const onClose = handleCancel(emailDigestStore)
    const onDelete = handleDelete(emailDigestStore)
    // In view mode, pass the schedulerId so the handler can redirect to edit
    // mode and surface validation errors rather than silently failing.
    const onPreview =
      isReadOnlyMode && schedulerId
        ? handlePreview(emailDigestStore, schedulerId)
        : handlePreview(emailDigestStore)
    const onEdit = schedulerId
      ? handleEnterEditMode(emailDigestStore, schedulerId)
      : undefined

    const isDetailsLoading =
      hasExistingScheduler && emailDigestStore.drawerIsDetailsLoading
    const onTabChange =
      schedulerId && hasExistingScheduler
        ? handleTabChange(
            emailDigestStore,
            schedulerId,
            EMAIL_DIGEST_EDIT_DRAWER_TABS
          )
        : undefined

    const activeTabConfig = EMAIL_DIGEST_EDIT_DRAWER_TABS.find(
      tabConfig => tabConfig.id === tab
    )

    const footerMode: 'create' | 'readOnly' | 'edit' = hasExistingScheduler
      ? isReadOnlyMode
        ? 'readOnly'
        : 'edit'
      : 'create'

    useUnsavedChangesBlocker({
      getShouldBlock: () =>
        isInteractiveEditMode && emailDigestStore.shouldBlockNavigation,
      onConfirmLeave: handleLeave(emailDigestStore),
      showConfirm: emailDigestStore.ui.showConfirm,
      title: t(
        hasExistingScheduler
          ? `${TRANS_BASE}.unsavedChanges.editTitle`
          : `${TRANS_BASE}.unsavedChanges.createTitle`
      ),
      message: t(`${TRANS_BASE}.unsavedChanges.message`),
      confirmLabel: t(`${TRANS_BASE}.unsavedChanges.discard`),
      cancelLabel: t('common.labels.cancel')
    })

    return (
      <DrawerContainer
        id={validationScopeId}
        data-testid={EmailDigestDrawerSelectors.container}
      >
        <DrawerHeader
          mode={footerMode === 'readOnly' ? 'view' : footerMode}
          isLoading={isDetailsLoading}
          onClose={onClose}
          actionsMenu={
            hasExistingScheduler && !isDetailsLoading ? (
              isReadOnlyMode && onEdit ? (
                <EmailDigestDrawerActionsMenu
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ) : !isReadOnlyMode ? (
                <EmailDigestDrawerActionsMenu
                  isEditMode
                  onView={onCancel}
                  onDelete={onDelete}
                />
              ) : undefined
            ) : undefined
          }
        />

        {hasExistingScheduler ? (
          isDetailsLoading ? (
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
              <div className="px-6 pt-4">
                <div className="flex gap-6">
                  <Skeleton className="h-6 w-16 rounded" />
                  <Skeleton className="h-6 w-32 rounded" />
                </div>
              </div>
              <div className="px-6 py-6 space-y-6">
                <Skeleton className="h-10 w-full rounded" />
                <Skeleton className="h-10 w-full rounded" />
                <Skeleton className="h-28 w-full rounded" />
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <Skeleton className="h-10 w-full rounded" />
                  <Skeleton className="h-10 w-full rounded" />
                </div>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <Skeleton className="h-10 w-full rounded" />
                  <Skeleton className="h-10 w-full rounded" />
                </div>
              </div>
            </div>
          ) : (
            <Tabs
              selectedKey={tab}
              onSelectionChange={onTabChange}
              className="flex-1 flex flex-col gap-0 overflow-hidden"
            >
              <TabList
                aria-label={t(`${TRANS_BASE}.tabs.ariaLabel`)}
                variant="underlined"
                className="px-6"
                testIdKey={EmailDigestDrawerSelectors.tabsListKey}
              >
                {EMAIL_DIGEST_EDIT_DRAWER_TABS.map(tabConfig => (
                  <Tab
                    key={tabConfig.id}
                    id={tabConfig.id}
                    variant="underlined"
                    testIdKey={
                      tabConfig.id === 'details'
                        ? EmailDigestDrawerSelectors.detailsTabKey
                        : EmailDigestDrawerSelectors.generatedReportsTabKey
                    }
                  >
                    {t(tabConfig.labelKey)}
                  </Tab>
                ))}
              </TabList>
              {tab === 'reports' && emailDigestStore.drawerShowErrorAlert ? (
                <div className="px-6 pt-6">
                  <FormFieldsErrorAlert />
                </div>
              ) : null}
              <TabPanel
                key={tab}
                id={tab}
                fill
                allowShrink
                className="mt-0 overflow-y-auto overflow-x-hidden"
              >
                {tab === 'reports' ? (
                  <ReportsTab schedulerId={schedulerId ?? ''} />
                ) : (
                  <DetailsTab
                    isLoading={isDetailsLoading}
                    readOnly={isReadOnlyMode}
                  />
                )}
              </TabPanel>
            </Tabs>
          )
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
            <DetailsTab
              isLoading={isDetailsLoading}
              readOnly={isReadOnlyMode}
            />
          </div>
        )}

        {activeTabConfig?.footerKey && (
          <DrawerFooter data-testid={EmailDigestDrawerSelectors.footer}>
            <DetailsFooter
              mode={footerMode}
              isLoading={isDetailsLoading}
              onCancel={onCancel}
              onSave={onSave}
              onPreview={onPreview}
              onEdit={isReadOnlyMode ? onEdit : undefined}
            />
          </DrawerFooter>
        )}
      </DrawerContainer>
    )
  }
)
