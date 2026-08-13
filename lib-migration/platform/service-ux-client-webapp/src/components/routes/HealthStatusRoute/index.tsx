import {
  Card,
  CardContent,
  LoadingAnimation,
  PageTitle,
  Skeleton,
  Status
} from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetHealthStatusQuery } from '@/src/queries/useGetHealthStatusQuery'
import PageContent from '../../ui/PageContent'

export default observer(function HealthStatusRoute() {
  const { t } = useTypedI18n()
  const {
    data: healthStatusData,
    isLoading,
    error
  } = useGetHealthStatusQuery({})

  const status = error ? error.message : healthStatusData?.status

  return (
    <PageContent className="relative">
      <PageTitle className="relative">
        {t('routes.healthStatus.title')}{' '}
        {isLoading && <LoadingAnimation aria-busy="true" block="parent" />}
      </PageTitle>
      <div className="relative">
        {status ? (
          <Card className="mt-4 max-w-[400px]">
            <CardContent className="p-4">
              <Status
                isEnabled={!error}
                rightLabel={t('routes.healthStatus.statusLabel', {
                  status
                })}
              />
            </CardContent>
          </Card>
        ) : (
          <Skeleton className="w-200px h-100px" />
        )}
      </div>
    </PageContent>
  )
})
