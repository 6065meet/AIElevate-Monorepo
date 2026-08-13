import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { PageContentLoadingSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import PageContent from './PageContent'
export default observer(({ children }: { children: ReactNode }) => {
  const { t } = useTypedI18n()
  return (
    <PageContent
      role="alert"
      aria-busy="true"
      data-testid={PageContentLoadingSelectors.container}
      aria-label={t('common.loading')}
    >
      {children}
    </PageContent>
  )
})
