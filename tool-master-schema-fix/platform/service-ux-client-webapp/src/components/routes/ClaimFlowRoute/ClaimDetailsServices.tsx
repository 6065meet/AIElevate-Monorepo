import {
  BanIcon,
  ExpandIcon,
  FilePlusIcon,
  LightbulbIcon,
  ShrinkIcon,
  ThumbsDownIcon,
  ThumbsUpIcon
} from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo, useState } from 'react'
import type { Schemas } from '@/library-common-resources/schemas'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  DisplayValue,
  Switch,
  TextField
} from '@/service-design-system'
import PotentialRevenueWithFinancialBreakdown from '@/src/components/ui/PotentialRevenueWithFinancialBreakdown'
import type { ClaimEntity } from '@/src/entities/ClaimEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { StandardIcon } from '../../ui/StandardIcon'
import AppealDetails from './AppealDetails'
import ClaimDetailAmounts from './ClaimDetailAmounts'
import { UnresolvableClaimMessage } from './ClaimDetailsModal'
import DenialCode from './DenialCode'
import { extractLegacyServiceDenialCodes } from './legacyDenialCodes'
import MetricTag from './MetricTag'

const iconSize = 18

interface FeedbackSectionProps {
  service: Schemas.Service
  claimEntity: ClaimEntity
}

const FeedbackSection = observer(
  ({ service, claimEntity }: FeedbackSectionProps) => {
    const { t } = useTypedI18n()
    const { claimDetailsStore } = useStores()
    const [feedbackText, setFeedbackText] = useState('')

    const feedback = claimDetailsStore.getServiceFeedback(service.id)

    const handleThumbsUp = () => {
      const wasThumbsUp = feedback.thumbsUp
      claimDetailsStore.setServiceThumbsUp(service.id, claimEntity.orgId)

      // Only send feedback if we're selecting thumbs up (not deselecting)
      if (!wasThumbsUp) {
        claimDetailsStore.sendServiceFeedback(service.id)
      }
    }

    const handleThumbsDown = () => {
      claimDetailsStore.setServiceThumbsDown(service.id, claimEntity.orgId)
    }

    const handleFeedbackTextChange = (value: string) => {
      setFeedbackText(value)
      claimDetailsStore.setServiceFeedbackText(service.id, value)
    }

    const handleSendFeedback = () => {
      claimDetailsStore.sendServiceFeedback(service.id)
      setFeedbackText('')
    }

    const handleCloseSuccess = () => {
      claimDetailsStore.hideServiceFeedbackSuccess(service.id)
    }

    const handleCancelFeedback = () => {
      claimDetailsStore.hideServiceFeedbackInput(service.id)
    }

    if (feedback.showSuccessMessage) {
      return (
        <div className="flex gap-2 items-center justify-between bg-token-success-bg border border-token-success-border rounded-md px-3 py-2">
          <span className="text-sm font-medium">
            {t('routes.claimFlow.1.claim.services.recommendation.thankYouNote')}
          </span>
          <Button
            variant="ghost"
            size="sm"
            iconBefore={<StandardIcon type="close" />}
            onClick={handleCloseSuccess}
            className="p-1 h-auto"
            aria-label={t('common.labels.close')}
          />
        </div>
      )
    }

    return (
      <div className="flex gap-2 items-center" style={{ minHeight: '36px' }}>
        <div
          className="flex gap-2 items-center"
          style={{ transform: 'scale(0.7)', transformOrigin: 'top left' }}
        >
          <Button
            variant={feedback.thumbsUp ? 'default' : 'outline'}
            iconAfter={<ThumbsUpIcon />}
            className="px-3 py-2"
            onClick={handleThumbsUp}
            aria-label={t(
              'routes.claimFlow.1.claim.services.recommendation.thumbsUp'
            )}
            data-testid={ClaimFlowRouteSelectors.thumbsUpButton}
          />
          <Button
            variant={feedback.thumbsDown ? 'default' : 'outline'}
            iconAfter={<ThumbsDownIcon />}
            className="px-3 py-2"
            onClick={handleThumbsDown}
            aria-label={t(
              'routes.claimFlow.1.claim.services.recommendation.thumbsDown'
            )}
            data-testid={ClaimFlowRouteSelectors.thumbsDownButton}
          />
        </div>
        {feedback.showFeedbackInput && (
          <>
            <div className="flex-1 -ml-8">
              <TextField
                placeholder={t(
                  'routes.claimFlow.1.claim.services.recommendation.feedbackPlaceholder'
                )}
                autoFocus={true}
                className="w-full"
                value={feedbackText}
                onChange={handleFeedbackTextChange}
                aria-label={t(
                  'routes.claimFlow.1.claim.services.recommendation.feedbackAriaLabel'
                )}
                onKeyDown={e => {
                  if (e.key === 'Escape') {
                    handleCancelFeedback()
                  }
                }}
                data-testid={ClaimFlowRouteSelectors.feedbackInput}
                data-testid-key={service.id}
              />
            </div>

            <Button
              size="sm"
              onClick={handleSendFeedback}
              isDisabled={!feedbackText.trim()}
              data-testid={ClaimFlowRouteSelectors.sendFeedbackButton}
              data-testid-key={service.id}
            >
              {t('common.labels.send')}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="mr-4"
              onClick={handleCancelFeedback}
              data-testid={ClaimFlowRouteSelectors.cancelFeedbackButton}
              data-testid-key={service.id}
            >
              {t('common.labels.cancel')}
            </Button>
          </>
        )}
      </div>
    )
  }
)

interface ServiceHeaderProps {
  service: Schemas.Service
  claimEntity: ClaimEntity
  hidePotentialAmount?: boolean
}

export function ServiceHeader({
  service,
  claimEntity,
  hidePotentialAmount
}: ServiceHeaderProps) {
  const { t, i18n } = useTypedI18n()

  // v1 legacy: extract per-service denial codes from the raw adjustments so the
  // pre-refactor accordion header UX is preserved. v2 reads pre-aggregated
  // `denial_code_items` from the services-list endpoint (see
  // `ClaimFlowClaimDetailsRouteStore._loadServicesTabDenialCodeItems`).
  const denialCodes = extractLegacyServiceDenialCodes(service.adjustments)

  const denialCodeTags = (codes: string[]) => {
    return codes.map((code: string, index: number) => (
      <DenialCode
        key={`${index}-${code}`}
        value={i18n.t('routes.claimFlow.1.claim.services.denialCode', { code })}
        icon={<BanIcon size={iconSize} />}
        size="sm"
      />
    ))
  }

  return (
    <div className="flex justify-between items-center w-full mr-4">
      <div className="flex-1 text-left">
        <div className="text-base font-bold flex items-center gap-2">
          <DisplayValue value={service?.procedure?.description} />
          {!hidePotentialAmount &&
            service?.payment?.potential_amount &&
            service.payment.potential_amount > 0 && (
              <PotentialRevenueWithFinancialBreakdown
                amounts={service.payment}
                data-testid={ClaimFlowRouteSelectors.servicePotentialRevenue}
                data-testid-key={service.id}
              />
            )}
        </div>
        <div className="flex gap-1 text-sm opacity-80 mt-1">
          <FilePlusIcon size={iconSize} className="mt-[3px]" />
          {service?.procedure?.value}
        </div>
      </div>
      <div className="flex-none">
        <div className="text-right">
          <div
            className="flex text-token-error-text font-medium"
            data-testid={ClaimFlowRouteSelectors.serviceRecommendationStatus}
            data-testid-key={service.id}
          >
            {claimEntity.isServiceDenied(service) &&
              denialCodeTags(denialCodes)}
            {claimEntity.isServicePaid(service) && (
              <MetricTag
                value={t('common.labels.paid')}
                variant="positive"
                iconVariant="check"
                isSquare={true}
              />
            )}
            {claimEntity.isServiceAdjusted(service) && (
              <MetricTag
                value={t('common.labels.adjusted')}
                variant="warning"
                isSquare={true}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

interface ClaimDetailsServicesProps {
  claimEntity: ClaimEntity
}

export default observer(function ClaimDetailsServices({
  claimEntity
}: ClaimDetailsServicesProps) {
  const { t, tPlural } = useTypedI18n()
  const { claimDetailsStore } = useStores()

  useEffect(() => {
    claimDetailsStore.setCurrentClaimId(claimEntity.uniqueId)
  }, [claimEntity.uniqueId, claimDetailsStore])

  // Computed property to filter services based on denied-only toggle
  const filteredServices = useMemo(
    () =>
      claimDetailsStore.showDeniedServicesOnly
        ? claimEntity.servicesDenied
        : claimEntity.services,
    [claimEntity.services, claimDetailsStore.showDeniedServicesOnly]
  )

  const serviceIds = filteredServices.map(service => service.id)

  // Check if all accordions are expanded or collapsed for button states
  const areAllExpanded =
    serviceIds.length > 0 &&
    serviceIds.every(id => claimDetailsStore.expandedAccordions.includes(id))
  const areAllCollapsed = claimDetailsStore.expandedAccordions.length === 0

  const handleExpandAll = () => {
    claimDetailsStore.expandAllAccordions(serviceIds)
  }

  const handleCollapseAll = () => {
    claimDetailsStore.collapseAllAccordions()
  }

  const handleDeniedServicesToggle = (value: boolean) => {
    claimDetailsStore.setShowDeniedServicesOnly(value)
  }

  const handleAccordionChange = (value: string[]) => {
    claimDetailsStore.setExpandedAccordions(value)
  }

  const denialReason = (svc: Schemas.Service) => {
    return svc?.adjustments
      ?.filter(
        (adjustment: Schemas.Adjustment) =>
          !!adjustment?.description && adjustment.description !== ''
      )
      ?.map((adjustment: Schemas.Adjustment, index: number) => (
        <div key={`${index}-${adjustment.carc_code}`} className="flex mt-4">
          <DenialCode
            value={t('routes.claimFlow.1.claim.services.denialReason')}
            icon={<BanIcon size={iconSize} />}
            size="sm"
          />
          <div className="mt-1 ml-2">{adjustment.description}</div>
        </div>
      ))
  }

  return (
    <div className="flex flex-col h-full px-6">
      {/* Static header */}
      <div className="flex mb-2">
        <div className="flex-1">
          <Switch
            isSelected={claimDetailsStore.showDeniedServicesOnly}
            onChange={handleDeniedServicesToggle}
            data-testid={ClaimFlowRouteSelectors.viewDeniedServicesToggle}
            data-testid-key="services-tab"
            label={
              <span className="text-xs opacity-80">
                {t('routes.claimFlow.1.claim.services.viewDeniedServicesOnly')}
              </span>
            }
          />
        </div>
        <div className="flex-none flex gap-2">
          <Button
            variant="outline"
            size="sm"
            iconAfter={<ExpandIcon size={18} />}
            onClick={handleExpandAll}
            isDisabled={areAllExpanded}
            data-testid={ClaimFlowRouteSelectors.expandAllServicesButton}
            data-testid-key="services-tab"
          />
          <Button
            variant="outline"
            size="sm"
            iconAfter={<ShrinkIcon size={18} />}
            onClick={handleCollapseAll}
            isDisabled={areAllCollapsed}
            data-testid={ClaimFlowRouteSelectors.collapseAllServicesButton}
            data-testid-key="services-tab"
          />
          <span
            className="pt-[6px] mx-2 opacity-80"
            data-testid={ClaimFlowRouteSelectors.serviceCountLabel}
            data-testid-key="services-tab"
          >
            {tPlural('routes.claimFlow.1.claim.services.services', {
              count: filteredServices.length
            })}
          </span>
        </div>
      </div>

      {/* Accordion list of services */}
      <div className="flex flex-col h-full overflow-y-scroll overflow-x-hidden max-w-[1056px] -mr-6 pr-4">
        <div className="flex-1">
          <Accordion
            type="multiple"
            value={claimDetailsStore.expandedAccordions}
            onValueChange={handleAccordionChange}
            testIdKey="claim-services-accordion"
          >
            {filteredServices.map((service, index) => (
              <AccordionItem
                value={service.id}
                key={`${index}-${service.id}`}
                className="bg-transparent dark:bg-transparent border border-token-base-border rounded-[6px] mb-6"
                testIdKey={`service-item-${service.id}`}
                data-testid={ClaimFlowRouteSelectors.serviceAccordionItem}
                data-testid-key={service.id}
              >
                <AccordionTrigger
                  className="px-4 py-4 hover:no-underline"
                  testIdKey={`service-trigger-${service.id}`}
                  data-testid={ClaimFlowRouteSelectors.serviceAccordionTrigger}
                  data-testid-key={service.id}
                >
                  <ServiceHeader
                    service={service}
                    claimEntity={claimEntity}
                    hidePotentialAmount={!claimEntity.isServiceDenied(service)}
                  />
                </AccordionTrigger>
                <AccordionContent testIdKey={`service-content-${service.id}`}>
                  {/* Amounts */}
                  {/* FIXME replace the `0` for adjustedAmount below with `service.payment.adjustedAmount` or similar */}
                  <ClaimDetailAmounts
                    data={service.payment}
                    isNested={true}
                    hidePotentialAmount={
                      !claimEntity.isServiceDenied(service) ||
                      claimEntity.isUnsolvable()
                    }
                    adjustedAmount={claimEntity.sumAdjustedAmounts(service)}
                  />

                  {/* Appeals */}
                  <AppealDetails
                    data={claimEntity.recommendationDiff(service)}
                  />

                  {/* Unresolvable */}
                  {claimEntity.isUnsolvable() && <UnresolvableClaimMessage />}

                  {/* Denial Reason */}
                  {!claimEntity.isUnsolvable() &&
                    claimEntity.isServiceDenied(service) &&
                    denialReason(service)}

                  {/* Paid Message */}
                  {!claimEntity.isUnsolvable() &&
                    claimEntity.isServicePaid(service) && (
                      <div className="flex gap-2 mt-4">
                        <MetricTag
                          value={t('common.labels.paid')}
                          variant="positive"
                          iconVariant="check"
                          isSquare={true}
                        />
                        <div>
                          {t('routes.claimFlow.1.claim.services.paidMessage')}
                        </div>
                      </div>
                    )}

                  {/* Recommendation */}
                  {!claimEntity.isUnsolvable() &&
                    claimEntity.isServiceDenied(service) && (
                      <div className="flex mt-4">
                        <DenialCode
                          value={t(
                            'routes.claimFlow.1.claim.services.recommendation.title'
                          )}
                          icon={<LightbulbIcon size={18} />}
                          size="sm"
                          className="text-token-base-text bg-token-nav-active-bg"
                        />

                        {/* Feedback */}
                        <div className="flex flex-col gap-4 mt-1 ml-2">
                          <div>
                            <DisplayValue
                              value={service?.recommendation?.summary}
                            />
                          </div>
                          <FeedbackSection
                            service={service}
                            claimEntity={claimEntity}
                          />
                        </div>
                      </div>
                    )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </div>
  )
})
