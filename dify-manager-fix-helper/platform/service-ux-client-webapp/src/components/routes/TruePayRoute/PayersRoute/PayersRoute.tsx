import { observer } from 'mobx-react-lite'
import { PageTitle } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import PageContent from '../../../ui/PageContent'

export default observer(function PayersRoute() {
  const { t } = useTypedI18n()

  return (
    <PageContent className="relative">
      <PageTitle>{t('routes.truePay.payers.title')}</PageTitle>
      <div className="relative">
        <p>TBD...</p>
      </div>
    </PageContent>
  )
})
