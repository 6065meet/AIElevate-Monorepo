import { TestSelectors } from '@/library-common-resources/testing'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.truePay.contractDetails.contractId' as const
const TRANS_BASE_UPLOADING = `${TRANS_BASE}.uploading` as const
const TRANS_BASE_PROCESSING = `${TRANS_BASE}.processing` as const

interface ContractProcessingCardProps {
  isUploading?: boolean
}

export const ContractProcessingCard = ({
  isUploading = false
}: ContractProcessingCardProps) => {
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
        <CardTitle iconLeft={<StandardIcon type="viewDetails" size={20} />}>
          {t(
            isUploading
              ? `${TRANS_BASE_UPLOADING}.title`
              : `${TRANS_BASE_PROCESSING}.title`
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {t(
          isUploading
            ? `${TRANS_BASE_UPLOADING}.description`
            : `${TRANS_BASE_PROCESSING}.description`
        )}
      </CardContent>
    </Card>
  )
}
