import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { DataGrid } from '@/src/components/ui/DataGrid'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageHeader from '@/src/components/ui/PageHeader'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { createColumnDefinitions } from './EmailDigestColumnDefinitions'

/**
 * Email Digest route component
 * Creates, edits, and manages automated email digest schedules
 */
export default observer(function EmailDigestRoute() {
  const { t } = useTypedI18n()
  const { emailDigestStore } = useStores()
  const urlState = useSearch({
    from: ROUTES.EMAIL_DIGEST
  })

  return (
    <Page
      breadcrumb={{
        label: t('routes.emailDigest.breadcrumb'),
        navigation: ROUTES.EMAIL_DIGEST
      }}
    >
      <PageContent>
        <PageContentHeader>
          <PageHeader
            title={t('routes.emailDigest.title')}
            instructions={t('routes.emailDigest.description')}
          />
        </PageContentHeader>
        <DataGrid
          store={emailDigestStore}
          createColumnDefinitions={createColumnDefinitions}
          urlSync={{
            routePattern: ROUTES.EMAIL_DIGEST,
            urlState
          }}
        />
      </PageContent>
    </Page>
  )
})
