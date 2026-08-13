import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import Drawer from '@/src/components/common/Drawer'
import { DataGrid } from '@/src/components/ui/DataGrid'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageHeader from '@/src/components/ui/PageHeader'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'
import { createColumnDefinitions } from './EmailDigestColumnDefinitions'
import { handleCreate, handleRowClick } from './EmailDigestRoute.handlers'

const EmailDigestRouteSelectors = TestSelectors.webapp.EmailDigestRouteSelectors

/**
 * Email Digest route component
 * Creates, edits, and manages automated email digest schedules
 */
export default observer(function EmailDigestRoute() {
  const { rootStore, emailDigestStore } = useStores()
  const { t } = rootStore.i18nHelpers
  const urlState = useSearch({
    from: '/email-digest'
  })

  // Sync drawer state with route
  useDrawerRouteSync(emailDigestStore.drawerStore, '/email-digest', undefined, {
    getBaseSearchSnapshot: () => emailDigestStore.getCurrentUrlSearchSnapshot()
  })

  return (
    <>
      <Page
        breadcrumb={{
          label: t('routes.emailDigest.breadcrumb'),
          navigation: '/email-digest'
        }}
      >
        <PageContent bottomPadding="sm">
          <PageContentHeader>
            <PageHeader
              title={t('routes.emailDigest.title')}
              instructions={t('routes.emailDigest.description')}
            />
          </PageContentHeader>
          <DataGrid
            store={emailDigestStore}
            testIdKey={EmailDigestRouteSelectors.dataGridKey}
            createColumnDefinitions={t =>
              createColumnDefinitions(t, emailDigestStore)
            }
            onRowClicked={handleRowClick(emailDigestStore)}
            customActions={
              <Button
                testIdKey={EmailDigestRouteSelectors.createButtonKey}
                iconBefore={<StandardIcon type="create" />}
                onClick={handleCreate(emailDigestStore)}
              >
                {t('routes.emailDigest.toolbar.createButton')}
              </Button>
            }
            urlSync={{
              routePattern: '/email-digest',
              urlState
            }}
          />
        </PageContent>
      </Page>
      <Drawer drawerStore={emailDigestStore.drawerStore} showHeader={false} />
    </>
  )
})
