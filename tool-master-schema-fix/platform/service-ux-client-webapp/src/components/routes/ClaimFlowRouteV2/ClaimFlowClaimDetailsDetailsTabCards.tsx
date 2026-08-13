import { useRouter } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { ClaimFlowClaimDetailCardsSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { DisplayValue, Skeleton, Stack } from '@/service-design-system'
import { ClaimFlowAllowedAmountLink } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowAllowedAmountLink'
import { ClaimFlowAmountsCard } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowAmountsCard'
import { ClaimFlowClaimDetailsContractLink } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimDetailsContractLink'
import { ClaimFlowDenialCodeTagsWithTooltip } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowDenialCodeTagsWithTooltip'
import {
  ClaimFlowDetailsInfoCard,
  type ClaimFlowDetailsInfoCardItem
} from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowDetailsInfoCard'
import { Loader } from '@/src/components/ui/Loader'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { isAppealDeadlineUrgent } from '@/src/libs/helpers/appealDeadline'
import { dateFormatter } from '@/src/libs/helpers/dates'
import type { ClaimFlowClaimDetailsRouteStore } from '@/src/stores/ClaimFlowClaimDetailsRouteStore'

const TRANS_BASE = 'routes.claimFlow.2.claimDetails.tabs.details.cards' as const

interface ClaimFlowClaimDetailsDetailsTabCardsProps {
  routeStore: ClaimFlowClaimDetailsRouteStore
}

export const ClaimFlowClaimDetailsDetailsTabCards = observer(
  function ClaimFlowClaimDetailsDetailsTabCards({
    routeStore
  }: ClaimFlowClaimDetailsDetailsTabCardsProps) {
    const { t } = useTypedI18n()
    const router = useRouter()
    const claim = routeStore.claim
    const appealDeadline = routeStore.appealDeadline ?? undefined
    const dateOfService = routeStore.detailsTabDateOfService
    const contractId = routeStore.detailsTabContractId
    const contractName = routeStore.detailsTabContractName
    const denialCodeItems = routeStore.detailsTabDenialCodeItems

    const contractStandardChargesLocation =
      routeStore.contractStandardChargesLocation
    const contractStandardChargesHref = contractStandardChargesLocation
      ? router.buildLocation(contractStandardChargesLocation).href
      : null

    const allowedAmountAction = (
      <ClaimFlowAllowedAmountLink
        href={contractStandardChargesHref}
        amount={claim?.allowedAmount}
        testIdKey={ClaimFlowClaimDetailCardsSelectors.allowedAmountLinkKey}
      />
    )

    const denialCodesValue = (
      <ClaimFlowDenialCodeTagsWithTooltip items={denialCodeItems} />
    )

    const contractValue = contractStandardChargesHref ? (
      <Loader stores={routeStore.contractNameLoader}>
        {({ isLoading }) =>
          isLoading ? (
            <Skeleton className="h-5 w-32" />
          ) : (
            <DisplayValue
              value={contractName ?? contractId}
              render={resolvedContractLabel => (
                <ClaimFlowClaimDetailsContractLink
                  href={contractStandardChargesHref}
                  label={resolvedContractLabel}
                  testIdKey={ClaimFlowClaimDetailCardsSelectors.contractLinkKey}
                />
              )}
            />
          )
        }
      </Loader>
    ) : (
      <DisplayValue
        value={t(`${TRANS_BASE}.information.fields.contractUnavailable`)}
      />
    )

    const appealDueDateLabel = appealDeadline
      ? dateFormatter(appealDeadline.toISOString()).display()
      : null
    const isAppealUrgent = isAppealDeadlineUrgent(
      routeStore.claimAppealDaysUntilDue
    )

    const appealDeadlineTermVariant = isAppealUrgent ? 'error' : 'normal'
    const appealDeadlineDetailsVariant = isAppealUrgent ? 'error' : 'normal'

    const informationItemsLeftColumn: ClaimFlowDetailsInfoCardItem[] = [
      {
        id: 'patientName',
        label: t(`${TRANS_BASE}.information.fields.patient`),
        value: (
          <DisplayValue
            value={claim?.patientName}
            normalization="entity-fallback"
          />
        )
      },
      {
        id: 'patientId',
        label: t(`${TRANS_BASE}.information.fields.patientId`),
        value: <DisplayValue value={claim?.patientId} />
      },
      {
        id: 'dateOfService',
        label: t(`${TRANS_BASE}.information.fields.dateOfService`),
        value: <DisplayValue value={dateOfService} />
      },
      {
        id: 'providerNpi',
        label: t(`${TRANS_BASE}.information.fields.providerNpi`),
        value: (
          <DisplayValue
            value={claim?.providerNpi}
            normalization="entity-fallback"
          />
        )
      }
    ]

    const informationItemsRightColumn: ClaimFlowDetailsInfoCardItem[] = [
      {
        id: 'payer',
        label: t(`${TRANS_BASE}.information.fields.payer`),
        value: (
          <DisplayValue
            value={claim?.payerName}
            normalization="entity-fallback"
          />
        )
      },
      {
        id: 'denialCodes',
        label: t(`${TRANS_BASE}.information.fields.denialCodes`),
        value: denialCodesValue
      },
      {
        id: 'contract',
        label: t(`${TRANS_BASE}.information.fields.contract`),
        value: contractValue
      },
      {
        id: 'appealDeadline',
        label: t(`${TRANS_BASE}.information.fields.appealDeadline`),
        value: <DisplayValue value={appealDueDateLabel} />,
        termVariant: appealDeadlineTermVariant,
        detailsVariant: appealDeadlineDetailsVariant
      }
    ]

    return (
      <Stack>
        <ClaimFlowAmountsCard
          heading={t(`${TRANS_BASE}.amounts.title`)}
          data={{
            billedAmount: {
              label: t(`${TRANS_BASE}.amounts.items.billedAmount`),
              value: claim?.billedAmount
            },
            allowedAmount: {
              label: t(`${TRANS_BASE}.amounts.items.allowedAmount`),
              value: claim?.allowedAmount,
              action: allowedAmountAction
            },
            paidAmount: {
              label: t(`${TRANS_BASE}.amounts.items.paidAmount`),
              value: claim?.paidAmount
            },
            deniedAmount: {
              label: t(`${TRANS_BASE}.amounts.items.deniedAmount`),
              value: claim?.deniedAmount
            },
            potentialRevenue: {
              label: t(`${TRANS_BASE}.amounts.items.potentialRevenue`),
              value: claim?.potentialAmount
            }
          }}
        />

        <ClaimFlowDetailsInfoCard
          heading={t(`${TRANS_BASE}.information.title`)}
          leftColumn={informationItemsLeftColumn}
          rightColumn={informationItemsRightColumn}
        />
      </Stack>
    )
  }
)
