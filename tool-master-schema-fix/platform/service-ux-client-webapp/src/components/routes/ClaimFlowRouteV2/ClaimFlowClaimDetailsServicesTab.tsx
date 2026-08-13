import { Ban, Check, Minus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import {
  ActionCard,
  BasicTag,
  BasicTagGroup,
  DenialCodes,
  Grid,
  Paragraph,
  Stack,
  Switch
} from '@/service-design-system'
import {
  handleDeniedServicesOnlyToggleChange,
  handleServiceCardClick
} from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimDetailsRoute.handlers'
import { Loader } from '@/src/components/ui/Loader'
import type {
  ClaimFlowClaimDetailsRouteStore,
  ClaimFlowClaimDetailsServiceCardAmountTone,
  ClaimFlowClaimDetailsServiceCardStatus
} from '@/src/stores/ClaimFlowClaimDetailsRouteStore'
import type { ClaimFlowBasicTagVariant } from './ClaimFlowUtilityBarTags'

interface ClaimFlowClaimDetailsServicesTabProps {
  routeStore: ClaimFlowClaimDetailsRouteStore
}

const CLAIM_DETAILS_FIELDS_TRANS_BASE =
  'routes.claimFlow.2.claimDetails.tabs.details.cards.information.fields' as const

const SERVICE_STATUS_TO_VARIANT: Record<
  ClaimFlowClaimDetailsServiceCardStatus,
  ClaimFlowBasicTagVariant
> = {
  denied: 'error',
  paid: 'success',
  adjusted: 'yellow'
}

/**
 * Resolves the icon to display inside the amount pill based on the card's amount tone.
 * - error (denied): Ban icon
 * - success (paid): Check icon
 * - yellow (adjusted): Minus icon
 */
function resolveAmountTagIcon(
  tone: ClaimFlowClaimDetailsServiceCardAmountTone
) {
  if (tone === 'error') {
    return <Ban size={14} aria-hidden />
  }

  if (tone === 'success') {
    return <Check size={14} aria-hidden />
  }

  return <Minus size={14} aria-hidden />
}

export default observer(function ClaimFlowClaimDetailsServicesTab({
  routeStore
}: ClaimFlowClaimDetailsServicesTabProps) {
  const onDeniedServicesOnlyToggleChange =
    handleDeniedServicesOnlyToggleChange(routeStore)
  const onServiceCardClick = handleServiceCardClick(routeStore)

  return (
    <Loader stores={[routeStore.loader, routeStore.servicesLoader]}>
      <Stack spacing={2}>
        <Grid container alignItems="center" justifyContent="space-between">
          <Grid size="grow">
            <Switch
              isSelected={routeStore.showDeniedServicesOnly}
              onChange={onDeniedServicesOnlyToggleChange}
              label={routeStore.servicesTabDeniedOnlyToggleLabel}
            />
          </Grid>

          <Grid size="auto">{routeStore.servicesTabVisibleCountLabel}</Grid>
        </Grid>

        {routeStore.servicesTabCardItems.length === 0 ? (
          <Paragraph variant="sub-text" tone="muted">
            {routeStore.servicesTabEmptyStateLabel}
          </Paragraph>
        ) : (
          <Stack spacing={2}>
            {routeStore.servicesTabCardItems.map(card => (
              <ActionCard
                key={card.id}
                tone={card.tone}
                title={card.title}
                onClick={() => onServiceCardClick(card.serviceId)}
                beforeTrailing={
                  <BasicTagGroup
                    items={[{ id: `${card.id}-amount` }]}
                    aria-label={card.amountLabel}
                    isInteractive={false}
                  >
                    {item => (
                      <BasicTag
                        key={item.id}
                        textValue={card.amountLabel}
                        shape="pill"
                        size="micro"
                        variant={card.amountTone}
                        leading={resolveAmountTagIcon(card.amountTone)}
                      >
                        {card.amountLabel}
                      </BasicTag>
                    )}
                  </BasicTagGroup>
                }
              >
                {/* Tags and description side-by-side per Figma: tags on the left, description text to the right. */}
                <Grid container alignItems="center" spacing={1}>
                  <Grid size="auto">
                    {card.denialCodeItems.length > 0 ? (
                      <DenialCodes
                        isInteractive={false}
                        items={card.denialCodeItems.map(item => ({
                          id: item.id,
                          code: item.code
                        }))}
                        aria-label={routeStore.t(
                          `${CLAIM_DETAILS_FIELDS_TRANS_BASE}.denialCodes`
                        )}
                      />
                    ) : (
                      <BasicTagGroup
                        items={[{ id: `${card.id}-status` }]}
                        isInteractive={false}
                        aria-label={card.statusLabel}
                      >
                        {item => (
                          <BasicTag
                            key={item.id}
                            textValue={card.statusLabel}
                            size="micro"
                            shape="tag"
                            variant={SERVICE_STATUS_TO_VARIANT[card.status]}
                          >
                            {card.statusLabel}
                          </BasicTag>
                        )}
                      </BasicTagGroup>
                    )}
                  </Grid>

                  <Grid size="grow">
                    <Paragraph variant="caption">{card.description}</Paragraph>
                  </Grid>
                </Grid>
              </ActionCard>
            ))}
          </Stack>
        )}
      </Stack>
    </Loader>
  )
})
