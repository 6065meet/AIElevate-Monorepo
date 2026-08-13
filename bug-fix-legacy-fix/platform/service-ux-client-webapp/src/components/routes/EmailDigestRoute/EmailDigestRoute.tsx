import { observer } from 'mobx-react-lite'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageHeader from '@/src/components/ui/PageHeader'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'

/**
 * Email Digest route component
 * Creates, edits, and manages automated email digest schedules
 */
export default observer(function EmailDigestRoute() {
  const { t } = useTypedI18n()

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
        {/* Table content will be added here */}
        <div className="p-4">Email Digest content coming soon...</div>
      </PageContent>
    </Page>
  )
})
