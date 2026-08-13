import { Heading } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

// Custom component to display when there are no rows
export const NoRowsOverlay = () => {
  const { t } = useTypedI18n()
  return (
    <div className="h-full flex flex-col items-center justify-center">
      <Heading level={2} variant="h6" className="mb-2">
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.noData.title'
        )}
      </Heading>
      <p className="text-token-base-text-50 text-center max-w-md">
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.noData.description'
        )}
      </p>
    </div>
  )
}
