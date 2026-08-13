import { useTypedI18n } from '@/src/hooks/useTypedI18n'

// Custom component to display when there are no rows
export const NoRowsOverlay = () => {
  const { t } = useTypedI18n()
  return (
    <div className="h-full flex flex-col items-center justify-center">
      <h2 className="text-lg font-semibold mb-2">
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.noData.title'
        )}
      </h2>
      <p className="text-muted-foreground text-center max-w-md">
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.noData.description'
        )}
      </p>
    </div>
  )
}
