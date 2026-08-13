import { User as UserIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { Button, DisplayValue } from '@/service-design-system'
import type { ClaimEntity } from '@/src/entities/ClaimEntity'
import { sortDenialCodeMap } from '@/src/helpers/denialCodes'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import ClaimDetailAmounts from './ClaimDetailAmounts'
import { UnresolvableClaimMessage } from './ClaimDetailsModal'
import { ClaimStatusRenderer } from './ClaimFlowRoute'
import DenialCode from './DenialCode'
import InfoCard from './InfoCard'
import { computeLegacyClaimDenialCodeCounts } from './legacyDenialCodes'
import PatientIdDisplay from './PatientIdDisplay'

interface ClaimDetailsOverviewProps {
  claimEntity: ClaimEntity
  onViewServices: () => void
}

export default function ClaimDetailsOverview({
  claimEntity,
  onViewServices
}: ClaimDetailsOverviewProps) {
  const { t } = useTypedI18n()
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  // Reset scroll position when cycling claims
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current?.scrollTo({ top: 0 })
    }
  }, [claimEntity.id])

  return (
    <div className="h-full flex flex-col">
      {/* Unresolvable */}
      {claimEntity.isUnsolvable() && (
        <div className="mx-6 mb-4">
          <UnresolvableClaimMessage />
        </div>
      )}

      <div
        className={`flex-1 screen:overflow-y-auto px-6 ${!claimEntity.isUnsolvable() ? 'pt-4' : ''}`}
        ref={scrollContainerRef}
      >
        {/* Total Amounts */}
        <h2 className="text-[16px] font-bold mb-2">
          {t('routes.claimFlow.1.claim.metrics.title')}
        </h2>
        <ClaimDetailAmounts
          data={claimEntity.totals}
          isNested={false}
          hidePotentialAmount={claimEntity.isUnsolvable()}
        />

        {/* Middle: Two columns - Claim Information and Encounter Information */}
        <div className="flex gap-[18px] mb-6">
          {/* Left: Claim Information card */}
          <InfoCard
            title={t(
              'routes.claimFlow.1.claim.overview.claimInformation.title'
            )}
            className="max-w-[640px]"
            testIdKey="claim-information"
            data={[
              {
                label: t(
                  'routes.claimFlow.1.claim.overview.claimInformation.patientId'
                ),
                value: <PatientIdDisplay value={claimEntity.patientId} />,
                showCopy: claimEntity.patientId !== null,
                fullWidth: true
              },
              {
                label: t(
                  'routes.claimFlow.1.claim.overview.claimInformation.patientName'
                ),
                value: claimEntity.patientName,
                icon: <UserIcon size={16} />
              },
              {
                label: t(
                  'routes.claimFlow.1.claim.overview.claimInformation.claimStatus'
                ),
                value: (
                  <ClaimStatusRenderer
                    claimStatus={ClaimDomain.typeguards.ensureClaimStatus(
                      claimEntity.status
                    )}
                  />
                )
              },
              {
                label: t(
                  'routes.claimFlow.1.claim.overview.claimInformation.payer'
                ),
                value: <DisplayValue value={claimEntity.payerName} />,
                fullWidth: true
              }
            ]}
          />

          {/* Right: Encounter Information card */}
          <InfoCard
            title={t(
              'routes.claimFlow.1.claim.overview.encounterInformation.title'
            )}
            testIdKey="encounter-information"
            data={[
              {
                label: t(
                  'routes.claimFlow.1.claim.overview.encounterInformation.encounterId'
                ),
                value: claimEntity.encounter.id,
                showCopy: true,
                fullWidth: true
              },
              {
                label: t(
                  'routes.claimFlow.1.claim.overview.encounterInformation.provider'
                ),
                value: <DisplayValue value={claimEntity.providerName} />
              },
              {
                label: t(
                  'routes.claimFlow.1.claim.overview.encounterInformation.providerNpi'
                ),
                value: <DisplayValue value={claimEntity.providerNpi} />
              },
              {
                label: t(
                  'routes.claimFlow.1.claim.overview.encounterInformation.checkedIn'
                ),
                value: claimEntity.checkinDisplay
              },
              {
                label: t(
                  'routes.claimFlow.1.claim.overview.encounterInformation.checkedOut'
                ),
                value: claimEntity.checkoutDisplay
              }
            ]}
          />
        </div>

        {/* Bottom: Service Overview */}
        <div>
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-[16px] font-bold">
              {t('routes.claimFlow.1.claim.overview.serviceOverview.title')}
            </h2>
            <Button
              variant="ghost"
              className="font-normal underline"
              onClick={onViewServices}
              data-testid={ClaimFlowRouteSelectors.viewServicesButton}
              data-testid-key="overview"
            >
              {t(
                'routes.claimFlow.1.claim.overview.serviceOverview.viewServices'
              )}
            </Button>
          </div>

          <div className="flex gap-8">
            {/* Total Number of Services */}
            <div className="w-[260px] flex-0 flex items-center justify-end gap-4">
              <div
                className="text-[64px] font-semibold"
                data-testid={ClaimFlowRouteSelectors.serviceMetricValue}
                data-testid-key="total-services"
              >
                {claimEntity.services.length}
              </div>
              <div className="max-w-[150px] text-[20px] font-semibold opacity-70 leading-[130%]">
                {t(
                  'routes.claimFlow.1.claim.overview.serviceOverview.totalNumberOfServices'
                )}
              </div>
            </div>

            {/* Services Denied */}
            <div className="w-[320px] flex items-center justify-center gap-4 -mt-4 pt-4 -mb-4 pb-4 border-l border-r border-token-base-border">
              <div
                className="text-[64px] font-semibold"
                data-testid={ClaimFlowRouteSelectors.serviceMetricValue}
                data-testid-key="services-denied"
              >
                {claimEntity.servicesDenied.length}
              </div>
              <div className="max-w-[85px] text-[20px] font-semibold opacity-70 leading-[130%]">
                {t(
                  'routes.claimFlow.1.claim.overview.serviceOverview.servicesDenied'
                )}
              </div>
            </div>

            {/* Most Frequent Denial Codes */}
            <div className="flex-1 flex flex-col items-start">
              <div className="mb-2 flex flex-wrap gap-1">
                {sortDenialCodeMap(
                  computeLegacyClaimDenialCodeCounts(claimEntity.services)
                ).map(([code, count]) => (
                  <DenialCode key={code} value={code} count={count} />
                ))}
              </div>
              <div className="text-[20px] font-semibold opacity-70 leading-[130%]">
                {t(
                  'routes.claimFlow.1.claim.overview.serviceOverview.mostFrequentDenialCodes'
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
