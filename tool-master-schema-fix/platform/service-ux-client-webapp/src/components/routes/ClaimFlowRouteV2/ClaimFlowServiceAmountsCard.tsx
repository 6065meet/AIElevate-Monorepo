import { useRouter } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { ClaimFlowClaimDetailCardsSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { ClaimFlowAllowedAmountLink } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowAllowedAmountLink'
import { ClaimFlowAmountsCard } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowAmountsCard'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ClaimFlowServiceDetailsRouteStore } from '@/src/stores/ClaimFlowServiceDetailsRouteStore'

const TRANS_BASE = 'routes.claimFlow.2.serviceDetails'
const FINANCIAL_TRANS_BASE = 'common.financial' as const

interface ClaimFlowServiceAmountsCardProps {
  routeStore: ClaimFlowServiceDetailsRouteStore
}

export const ClaimFlowServiceAmountsCard = observer(
  function ClaimFlowServiceAmountsCard({
    routeStore
  }: ClaimFlowServiceAmountsCardProps) {
    const { t } = useTypedI18n()
    const router = useRouter()
    const paymentBreakdown = routeStore.serviceDetails?.payment

    const allowedAmountLocation = routeStore.contractStandardChargesLocation
    const allowedAmountHref = allowedAmountLocation
      ? router.buildLocation(allowedAmountLocation).href
      : null

    return (
      <ClaimFlowAmountsCard
        heading={t(`${TRANS_BASE}.shell.cards.amounts`)}
        data={{
          billedAmount: {
            label: t(`${FINANCIAL_TRANS_BASE}.billedAmount`),
            value: paymentBreakdown?.billed_amount
          },
          allowedAmount: {
            label: t(`${FINANCIAL_TRANS_BASE}.allowedAmount`),
            value: paymentBreakdown?.allowed_amount,
            action: (
              <ClaimFlowAllowedAmountLink
                href={allowedAmountHref}
                amount={paymentBreakdown?.allowed_amount}
                testIdKey={
                  ClaimFlowClaimDetailCardsSelectors.allowedAmountLinkKey
                }
              />
            )
          },
          paidAmount: {
            label: t(`${FINANCIAL_TRANS_BASE}.paidAmount`),
            value: paymentBreakdown?.paid_amount
          },
          deniedAmount: {
            label: t(`${FINANCIAL_TRANS_BASE}.deniedAmount`),
            value: paymentBreakdown?.denied_amount
          },
          potentialRevenue: {
            label: t(`${FINANCIAL_TRANS_BASE}.potentialAmount`),
            value: paymentBreakdown?.potential_amount
          }
        }}
      />
    )
  }
)
