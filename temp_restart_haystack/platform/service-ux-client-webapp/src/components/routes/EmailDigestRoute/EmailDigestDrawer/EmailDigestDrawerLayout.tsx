import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Tab, TabList, TabPanel, Tabs } from '@/service-design-system'
import { DrawerContainer, DrawerFooter } from '@/src/components/ui/DrawerLayout'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { useUnsavedChangesBlocker } from '@/src/hooks/useUnsavedChangesBlocker'
import { DetailsTab } from './DetailsTab'
import {
  DetailsFooter,
  DrawerHeader
} from './EmailDigestDrawerLayout.components'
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

    useEffect(() => {
      if (schedulerId) {
        handleDrawerOnLoad(emailDigestStore, schedulerId)()
      } else {
        // Create mode - initialize a new form
        emailDigestStore.initializeDrawerForm()
      }

      return handleDrawerOnUnload(emailDigestStore)
    }, [schedulerId, emailDigestStore])

    const onSave = handleSave(emailDigestStore, hasExistingScheduler, {
      closeOnSuccess: !hasExistingScheduler,
      onSuccess: hasExistingScheduler
        ? () => {
            emailDigestStore.ui.navigate({
              to: ROUTES.EMAIL_DIGEST_EDIT_DETAILS,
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
    const onPreview = handlePreview(emailDigestStore)
    const onEdit = schedulerId
      ? handleEnterEditMode(emailDigestStore, schedulerId)
      : undefined

    const isDetailsLoading =
      hasExistingScheduler &&
      (emailDigestStore.drawerLoader.isLoading ||
        (!emailDigestStore.drawerStore.data &&
          !emailDigestStore.drawerLoader.isError))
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
      getShouldBlock: () => emailDigestStore.shouldBlockNavigation,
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
          isEditMode={hasExistingScheduler}
          isLoading={isDetailsLoading}
          onClose={onClose}
        />

        {hasExistingScheduler ? (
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
            <TabPanel
              key={tab}
              id={tab}
              className="mt-0 flex-1 min-h-0 overflow-y-auto overflow-x-hidden"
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
              onCancel={onCancel}
              onSave={onSave}
              onPreview={onPreview}
              onEdit={isReadOnlyMode ? onEdit : undefined}
              onDelete={isReadOnlyMode ? onDelete : undefined}
            />
          </DrawerFooter>
        )}
      </DrawerContainer>
    )
  }
)
