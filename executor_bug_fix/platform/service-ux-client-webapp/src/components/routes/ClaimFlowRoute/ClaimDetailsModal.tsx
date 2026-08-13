import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Minimize2Icon,
  User,
  X
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Key } from 'react-aria-components'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  BasicTag,
  BasicTagGroup,
  Button,
  Dialog,
  LoadingAnimation,
  Tab,
  TabList,
  Tabs
} from '@/service-design-system'
import PotentialRevenueWithFinancialBreakdown from '@/src/components/ui/PotentialRevenueWithFinancialBreakdown'
import type { ClaimEntity } from '@/src/entities/ClaimEntity'
import { useEnvironment, useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { safeGetLocalStorageItem } from '@/src/libs/helpers/localStorage'
import ClaimDetailsFiles from './ClaimDetailsFiles'
import ClaimDetailsLog from './ClaimDetailsLog'
import ClaimDetailsOverview from './ClaimDetailsOverview'
import ClaimDetailsRecommendation from './ClaimDetailsRecommendation'
import { PrintTabEnum } from './ClaimDetailsRecommendationPrint'
import ClaimDetailsServices from './ClaimDetailsServices'
import MetricTag from './MetricTag'
import { isOnGivenTabs, isValidTab, type ValidTab } from './tabs'

interface ClaimDetailsModalProps {
  isOpen: boolean
  onClose?: () => void
  claimEntity?: ClaimEntity
  canGoPrevious: boolean
  canGoNext: boolean
  onPreviousClaim?: () => void
  onNextClaim?: () => void
  printTab?: PrintTabEnum
  initialTab?: ValidTab
  onTabChange?: (tab: ValidTab) => void
}

interface ModalHeaderProps {
  selectedTab: string
  onSelectionChange?: (key: Key) => void
  onClose?: () => void
  claimEntity?: ClaimEntity
  printTab?: PrintTabEnum
}

interface ModalFooterProps {
  onPreviousTab: () => void
  onNextTab: () => void
  canGoPrevious: boolean
  canGoNext: boolean
}

export const ModalHeader = ({
  selectedTab,
  onSelectionChange,
  onClose,
  claimEntity,
  printTab
}: ModalHeaderProps) => {
  const { t } = useTypedI18n()
  const environment = useEnvironment()
  const { userStore } = useStores()
  const potentialAmount = claimEntity?.totals.potential_amount

  return (
    <div>
      {/* Header */}
      <div
        className="flex items-center justify-between p-4 pb-2"
        data-testid={ClaimFlowRouteSelectors.modalHeader}
        data-testid-key="main"
      >
        <div className="flex items-center gap-3">
          <h1
            className="text-xl min-h-[25px] items-start font-semibold text-gray-900 dark:text-white"
            data-testid={ClaimFlowRouteSelectors.modalTitle}
            data-testid-key="claim-id"
          >
            {claimEntity ? (
              <>
                {t('routes.claimFlow.claim.title')}: {claimEntity.id}
              </>
            ) : (
              t('common.loading')
            )}
          </h1>

          {!claimEntity?.isUnsolvable() &&
            potentialAmount !== undefined &&
            potentialAmount > 0 && (
              <PotentialRevenueWithFinancialBreakdown
                claim={claimEntity}
                data-testid={ClaimFlowRouteSelectors.modalPotentialRevenue}
                data-testid-key="header"
              />
            )}
        </div>
        <div className="flex items-center">
          {printTab === PrintTabEnum.RECOMMENDATION ? (
            <div className="flex items-center gap-2 pb-2 top-[50px]">
              <span className="font-semibold text-sm">
                {t('routes.claimFlow.claim.recommendation.confidenceScore')}
              </span>
              {claimEntity ? (
                <MetricTag
                  value={`${claimEntity.confidenceScore}%`}
                  variant="positive"
                />
              ) : (
                t('common.loading')
              )}
            </div>
          ) : (
            <div>
              {!printTab && (
                <>
                  {safeGetLocalStorageItem(environment.localStorage, 'DEBUG', {
                    toBoolean: true
                  }) && (
                    <Button
                      variant="link"
                      iconBefore={<Minimize2Icon size={20} />}
                      aria-label={t('common.labels.minimize')}
                      isDisabled={true} // Disable minimize for now
                      data-testid={ClaimFlowRouteSelectors.modalButton}
                      data-testid-key="minimize"
                    />
                  )}
                  <Button
                    variant="link"
                    onClick={onClose}
                    aria-label={t('common.labels.close')}
                    iconBefore={<X size={20} />}
                    data-testid={ClaimFlowRouteSelectors.modalButton}
                    data-testid-key="close"
                  />
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Subheader */}
      <div
        className="flex items-center gap-6 p-4 pt-0 border-b border-gray-200 dark:border-gray-500"
        data-testid={ClaimFlowRouteSelectors.modalSubheader}
        data-testid-key="patient-info"
      >
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-sm font-normal opacity-65">
            {claimEntity ? (
              <>
                <User size={14} />
                <span>{claimEntity.patientName}</span>
                <span className="px-2">•</span>
                <span>{claimEntity.patientId}</span>
                <span className="px-2">•</span>
                <span>{claimEntity.lastUpdatedDisplay}</span>
              </>
            ) : (
              <>&nbsp;</>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      {!printTab && (
        <div className="pt-4">
          <Tabs
            selectedKey={selectedTab}
            onSelectionChange={onSelectionChange}
            disabledKeys={claimEntity?.isUnsolvable() ? ['log', 'files'] : []}
            data-testid={ClaimFlowRouteSelectors.modalTabs}
            data-testid-key="navigation"
          >
            <TabList
              variant="underlined"
              aria-label={t('routes.claimFlow.claim.services.title')}
              className="px-6"
            >
              <Tab
                key="overview"
                id="overview"
                variant="underlined"
                data-testid={ClaimFlowRouteSelectors.modalTab}
                data-testid-key="overview"
              >
                {t('routes.claimFlow.claim.overview.title')}
              </Tab>
              <Tab
                variant="underlined"
                key="services"
                id="services"
                data-testid={ClaimFlowRouteSelectors.modalTab}
                data-testid-key="services"
              >
                {t('routes.claimFlow.claim.services.title')}
                <BasicTagGroup
                  items={[
                    {
                      id: 'services-count',
                      name: claimEntity?.services.length || 0
                    }
                  ]}
                  className="inline-block ml-2"
                  aria-label={String(claimEntity?.services.length || 0)}
                >
                  {(item: { id: string; name: number }) => (
                    <BasicTag
                      key={item.id}
                      textValue={String(item.name)}
                      size="nano"
                      variant="active"
                    >
                      {item.name}
                    </BasicTag>
                  )}
                </BasicTagGroup>
              </Tab>
              <Tab
                variant="underlined"
                key="recommendation"
                id="recommendation"
                data-testid={ClaimFlowRouteSelectors.modalTab}
                data-testid-key="recommendation"
              >
                {t('routes.claimFlow.claim.recommendation.title')}
              </Tab>
              {userStore.currentUserCan('VIEW_AI_AGENT_LOGS') && (
                <Tab
                  variant="underlined"
                  key="log"
                  id="log"
                  data-testid={ClaimFlowRouteSelectors.modalTab}
                  data-testid-key="log"
                >
                  {t('routes.claimFlow.claim.logs.title')}
                </Tab>
              )}
              <Tab
                variant="underlined"
                key="files"
                id="files"
                data-testid={ClaimFlowRouteSelectors.modalTab}
                data-testid-key="files"
              >
                {t('routes.claimFlow.claim.files.title')}
                {!claimEntity?.isUnsolvable() && (
                  <BasicTagGroup
                    items={[
                      {
                        id: 'files-count',
                        name: claimEntity?.filesArray.length || 0
                      }
                    ]}
                    className="inline-block ml-2"
                    aria-label={String(claimEntity?.filesArray.length || 0)}
                  >
                    {(item: { id: string; name: number }) => (
                      <BasicTag
                        key={item.id}
                        textValue={String(item.name)}
                        size="nano"
                        variant="active"
                      >
                        {item.name}
                      </BasicTag>
                    )}
                  </BasicTagGroup>
                )}
              </Tab>
            </TabList>
          </Tabs>
          <hr className="mx-6 mt-[2px] border-gray-200 dark:border-gray-600" />
        </div>
      )}
    </div>
  )
}

const ModalFooter = ({
  onPreviousTab,
  onNextTab,
  canGoPrevious,
  canGoNext
}: ModalFooterProps) => {
  const { t } = useTypedI18n()
  return (
    <div
      className="flex w-full justify-between items-center p-6"
      data-testid={ClaimFlowRouteSelectors.modalFooter}
      data-testid-key="navigation"
    >
      <div>
        <Button
          variant="outline"
          subVariant="primary"
          onClick={onPreviousTab}
          iconBefore={<ChevronLeft />}
          isDisabled={!canGoPrevious}
          aria-label={t('routes.claimFlow.claim.previousClaim')}
          data-testid={ClaimFlowRouteSelectors.modalButton}
          data-testid-key="previous-claim"
        >
          {t('routes.claimFlow.claim.previousClaim')}
        </Button>
      </div>
      <div>
        <Button
          variant="outline"
          subVariant="primary"
          onClick={onNextTab}
          iconAfter={<ChevronRight />}
          isDisabled={!canGoNext}
          aria-label={t('routes.claimFlow.claim.nextClaim')}
          data-testid={ClaimFlowRouteSelectors.modalButton}
          data-testid-key="next-claim"
        >
          {t('routes.claimFlow.claim.nextClaim')}
        </Button>
      </div>
    </div>
  )
}

export const UnresolvableClaimMessage = () => {
  const { t } = useTypedI18n()
  return (
    <div className="flex flex-col">
      <div className="text-sm p-4 rounded-lg bg-[#F8D4D4] dark:bg-red-900/30 border border-[#DC2626] dark:border-red-800">
        <div className="flex items-start gap-2">
          <div className="mr-2">
            <AlertTriangle size={20} />
          </div>
          <div className="flex-1">
            <div className="font-bold">
              {t('routes.claimFlow.claim.unresolvable.title')}
            </div>
            <p className="pt-2">
              {t('routes.claimFlow.claim.unresolvable.description')}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ClaimDetailsModal({
  isOpen,
  onClose,
  claimEntity,
  canGoPrevious,
  canGoNext,
  onPreviousClaim,
  onNextClaim,
  printTab,
  initialTab = 'overview',
  onTabChange
}: ClaimDetailsModalProps) {
  const [selectedTab, setSelectedTab] = useState(initialTab)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  // Reset scroll position when cycling claims
  useEffect(() => {
    if (claimEntity && scrollContainerRef.current) {
      scrollContainerRef.current?.scrollTo({ top: 0 })
    }
  }, [claimEntity?.id])

  // Update selected tab when initialTab changes
  useEffect(() => {
    setSelectedTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    if (claimEntity) {
      // If claim is unresolvable then ensure user is on the Overview tab
      if (
        claimEntity.isUnsolvable() &&
        isOnGivenTabs(['log', 'files'], selectedTab)
      ) {
        setSelectedTab('overview')
        onTabChange?.('overview')
      }
    }
  }, [claimEntity?.id, selectedTab, onTabChange])

  const onSelectionChange = (key: Key) => {
    const tab = String(key)
    if (!isValidTab(tab)) return

    setSelectedTab(tab)
    onTabChange?.(tab)
  }

  return (
    <Dialog
      className="min-w-[1080px] p-0 border-none"
      isOpen={isOpen}
      isDismissable={false}
      closeButton={false}
      modal={true}
      data-testid={ClaimFlowRouteSelectors.modal}
      title={
        <ModalHeader
          selectedTab={selectedTab}
          onSelectionChange={onSelectionChange}
          onClose={onClose}
          claimEntity={claimEntity}
        />
      }
      footerContent={
        <ModalFooter
          onPreviousTab={onPreviousClaim || (() => {})}
          onNextTab={onNextClaim || (() => {})}
          canGoPrevious={canGoPrevious}
          canGoNext={canGoNext}
        />
      }
    >
      <div
        className="flex flex-col text-sm h-[calc(100vh-350px)] max-h-[580px]"
        data-testid={ClaimFlowRouteSelectors.modalContent}
        data-testid-key="main"
      >
        {!claimEntity ? (
          <LoadingAnimation block="parent" />
        ) : (
          <>
            {/* Overview tab */}
            {selectedTab === 'overview' && (
              <ClaimDetailsOverview
                claimEntity={claimEntity}
                onViewServices={() => setSelectedTab('services')}
              />
            )}

            {/* Other tab content */}
            {selectedTab === 'services' && (
              <ClaimDetailsServices claimEntity={claimEntity} />
            )}

            {selectedTab === 'recommendation' && (
              <ClaimDetailsRecommendation
                claimEntity={claimEntity}
                printTab={printTab}
              />
            )}

            {selectedTab === 'log' && <ClaimDetailsLog id={claimEntity.id} />}

            {selectedTab === 'files' && (
              <ClaimDetailsFiles claimEntity={claimEntity} />
            )}
          </>
        )}
      </div>
    </Dialog>
  )
}
