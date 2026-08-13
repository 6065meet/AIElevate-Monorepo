import { AlertTriangleIcon } from 'lucide-react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Alert } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import PageContent from '../../../ui/PageContent'
import PageContentHeader from '../../../ui/PageContentHeader'
import PageHeader from '../../../ui/PageHeader'

interface ContractDetailsNoAccessProps {
  contractId: string
}

export const ContractDetailsNoAccess = ({
  contractId
}: ContractDetailsNoAccessProps) => {
  const { t } = useTypedI18n()

  return (
    <PageContent>
      <PageContentHeader>
        <PageHeader
          title={t('routes.truePay.contractDetails.contractId.title', {
            contractName: `Contract ${contractId}`
          })}
          instructions={t(
            'routes.truePay.contractDetails.contractId.description'
          )}
        />
      </PageContentHeader>
      <Alert
        variant="warn"
        icon={<AlertTriangleIcon className="w-4 h-4" />}
        header={t('common.errors.noAccessTitle')}
        testIdKey={
          TestSelectors.pages.ContractDetailsRouteSelectors.noAccess
            .containerKey
        }
      >
        {t('common.errors.noAccessDescription')}
      </Alert>
    </PageContent>
  )
}
