import { observer } from 'mobx-react-lite'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const TopClaimsTab = observer(function TopClaimsTab() {
  const { t } = useTypedI18n()

  return (
    <div className="flex items-center justify-center h-full text-muted-foreground p-4">
      {t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.comingSoon'
      )}
    </div>
  )
})
