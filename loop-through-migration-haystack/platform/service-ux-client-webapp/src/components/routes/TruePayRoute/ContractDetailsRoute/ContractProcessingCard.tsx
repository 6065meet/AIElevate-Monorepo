import { FileSearchIcon } from 'lucide-react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const ContractProcessingCard = () => {
  const { t } = useTypedI18n()

  return (
    <Card
      minHeight="sm"
      alignContent="center"
      justifyContent="center"
      testIdKey={
        TestSelectors.pages.ContractDetailsRouteSelectors.processing.cardKey
      }
    >
      <CardHeader>
        <CardTitle iconLeft={<FileSearchIcon size={20} />}>
          {t('routes.truePay.contractDetails.contractId.processing.title')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {t('routes.truePay.contractDetails.contractId.processing.description')}
      </CardContent>
    </Card>
  )
}
