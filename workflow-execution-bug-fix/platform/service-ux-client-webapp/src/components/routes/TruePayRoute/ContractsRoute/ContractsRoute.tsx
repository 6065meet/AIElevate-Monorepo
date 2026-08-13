import { PageTitle } from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import PageContent from '../../../ui/PageContent'

export default observer(function ContractsRoute() {
  const { t } = useTypedI18n()

  return (
    <PageContent className="relative">
      <PageTitle>{t('routes.truePay.contracts.title')}</PageTitle>
      <div className="relative">
        <p>TBD...</p>
      </div>
    </PageContent>
  )
})
