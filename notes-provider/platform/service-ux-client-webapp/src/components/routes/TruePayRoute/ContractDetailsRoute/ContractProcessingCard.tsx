import { FileSearchIcon } from 'lucide-react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface ContractProcessingCardProps {
  isUploading?: boolean
}

export const ContractProcessingCard = ({
  isUploading = false
}: ContractProcessingCardProps) => {
  const { t } = useTypedI18n()

  const titleKey = isUploading
    ? 'routes.truePay.contractDetails.contractId.uploading.title'
    : 'routes.truePay.contractDetails.contractId.processing.title'

  const descriptionKey = isUploading
    ? 'routes.truePay.contractDetails.contractId.uploading.description'
    : 'routes.truePay.contractDetails.contractId.processing.description'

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
          {t(titleKey)}
        </CardTitle>
      </CardHeader>
      <CardContent>{t(descriptionKey)}</CardContent>
    </Card>
  )
}
