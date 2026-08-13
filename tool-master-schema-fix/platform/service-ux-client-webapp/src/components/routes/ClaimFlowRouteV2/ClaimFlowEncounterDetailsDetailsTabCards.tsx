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
import { ClaimFlowRecoveryTimelineCard } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowRecoveryTimeline'
import { Loader } from '@/src/components/ui/Loader'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  isAppealDeadlineUrgent,
  resolveDaysUntilDueFromAppealDeadline
} from '@/src/libs/helpers/appealDeadline'
import { dateFormatter } from '@/src/libs/helpers/dates'
import type { ClaimFlowEncounterDetailsRouteStore } from '@/src/stores/ClaimFlowEncounterDetailsRouteStore'

const TRANS_BASE =
  'routes.claimFlow.2.encounterDetails.tabs.details.cards' as const

interface ClaimFlowEncounterDetailsDetailsTabCardsProps {
  routeStore: ClaimFlowEncounterDetailsRouteStore
}

export const ClaimFlowEncounterDetailsDetailsTabCards = observer(
  function ClaimFlowEncounterDetailsDetailsTabCards({
    routeStore
  }: ClaimFlowEncounterDetailsDetailsTabCardsProps) {
    const { t } = useTypedI18n()
    const router = useRouter()
    const encounter = routeStore.encounter

    if (!encounter) return null

    const contractId = routeStore.detailsTabContractId
    const contractName = routeStore.detailsTabContractName

    const contractStandardChargesLocation =
      routeStore.contractStandardChargesLocation
    const contractStandardChargesHref = contractStandardChargesLocation
      ? router.buildLocation(contractStandardChargesLocation).href
      : null

    const dateOfServiceLabel = dateFormatter(encounter.dateOfService).display()
    const appealDueDateLabel = encounter.appealDeadline
      ? dateFormatter(encounter.appealDeadline).display()
      : null
    const daysUntilDue = resolveDaysUntilDueFromAppealDeadline(
      encounter.appealDeadline
    )
    const isAppealUrgent = isAppealDeadlineUrgent(daysUntilDue)

    const appealDeadlineTermVariant = isAppealUrgent ? 'error' : 'normal'
    const appealDeadlineDetailsVariant = isAppealUrgent ? 'error' : 'normal'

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

    const allowedAmountAction = (
      <ClaimFlowAllowedAmountLink
        href={contractStandardChargesHref}
        amount={encounter.allowedAmount}
        testIdKey={ClaimFlowClaimDetailCardsSelectors.allowedAmountLinkKey}
      />
    )

    const denialCodesValue = (
      <ClaimFlowDenialCodeTagsWithTooltip
        items={routeStore.detailsTabDenialCodeItems}
      />
    )

    const informationItemsLeftColumn: ClaimFlowDetailsInfoCardItem[] = [
      {
        id: 'patientName',
        label: t(`${TRANS_BASE}.information.fields.patient`),
        value: (
          <DisplayValue
            value={encounter.patientName}
            normalization="entity-fallback"
          />
        )
      },
      {
        id: 'patientId',
        label: t(`${TRANS_BASE}.information.fields.patientId`),
        value: <DisplayValue value={encounter.patientId} />
      },
      {
        id: 'dateOfService',
        label: t(`${TRANS_BASE}.information.fields.dateOfService`),
        value: <DisplayValue value={dateOfServiceLabel} />
      },
      {
        id: 'providerNpi',
        label: t(`${TRANS_BASE}.information.fields.providerNpi`),
        value: (
          <DisplayValue
            value={encounter.providerNpi}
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
            value={encounter.payer.name}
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
        <ClaimFlowRecoveryTimelineCard
          timeline={routeStore.timeline}
          timelineLoader={routeStore.timelineLoader}
          showServiceLineControls
        />

        <ClaimFlowAmountsCard
          heading={t(`${TRANS_BASE}.amounts.title`)}
          data={{
            billedAmount: {
              label: t(`${TRANS_BASE}.amounts.items.billedAmount`),
              value: encounter.billedAmount
            },
            allowedAmount: {
              label: t(`${TRANS_BASE}.amounts.items.allowedAmount`),
              value: encounter.allowedAmount,
              action: allowedAmountAction
            },
            paidAmount: {
              label: t(`${TRANS_BASE}.amounts.items.paidAmount`),
              value: encounter.paidAmount
            },
            deniedAmount: {
              label: t(`${TRANS_BASE}.amounts.items.deniedAmount`),
              value: encounter.deniedAmount
            },
            potentialRevenue: {
              label: t(`${TRANS_BASE}.amounts.items.potentialRevenue`),
              value: encounter.potentialAmount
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
