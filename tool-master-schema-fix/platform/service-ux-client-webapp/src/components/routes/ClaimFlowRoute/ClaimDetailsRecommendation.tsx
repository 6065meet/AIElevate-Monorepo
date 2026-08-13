import { useNavigate } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { Schemas } from '@/library-common-resources/schemas'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  Button,
  EMPTY_VALUE_DISPLAY,
  useDarkMode
} from '@/service-design-system'
import type { ClaimEntity } from '@/src/entities/ClaimEntity'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { ExportType, usePageExport } from '@/src/hooks/usePageExport'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { urlWithAllOrganizations } from '@/src/utils/organizationIdsSearchParam'
import { StandardIcon } from '../../ui/StandardIcon'
import { UnresolvableClaimMessage } from './ClaimDetailsModal'
import type { PrintTabEnum } from './ClaimDetailsRecommendationPrint'
import { ServiceHeader } from './ClaimDetailsServices'
import { extractLegacyServiceDenialCodes } from './legacyDenialCodes'
import MetricTag from './MetricTag'

const TRANS_BASE = 'routes.claimFlow.1.claim.recommendation' as const

interface ServiceRecommendationListProps {
  services: Schemas.Service[]
  claimEntity: ClaimEntity
}

export function ServiceRecommendationList({
  services,
  claimEntity
}: ServiceRecommendationListProps) {
  return (
    <>
      {services.map((service, index) => (
        <div
          key={`${index}-${service.id}`}
          className="flex flex-col"
          data-testid={ClaimFlowRouteSelectors.serviceRecommendationItem}
          data-testid-key={service.id}
        >
          {/* Service header */}
          <ServiceHeader
            key={`${service.id}-${index}`}
            service={service}
            claimEntity={claimEntity}
            hidePotentialAmount={true}
          />

          {/* Denial Reason */}
          <div
            data-testid={ClaimFlowRouteSelectors.serviceRecommendationSummary}
            data-testid-key={service.id}
          >
            <ReactMarkdown remarkPlugins={[remarkBreaks]}>
              {service.recommendation?.summary || EMPTY_VALUE_DISPLAY}
            </ReactMarkdown>
          </div>
        </div>
      ))}
    </>
  )
}

interface ClaimDetailsRecommendationProps {
  claimEntity: ClaimEntity
  printTab?: PrintTabEnum
  id?: string
}

export default function ClaimDetailsRecommendation({
  claimEntity,
  printTab
}: ClaimDetailsRecommendationProps) {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { exportPage } = usePageExport()
  const logger = useDebugLog()
  const isDarkMode = useDarkMode()
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  // Handle print detection
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (printTab) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p') {
        event.preventDefault()
        // Redirect to the dedicated print page
        navigate({
          to: '/print/claim-flow/$id/recommendation',
          params: {
            id: claimEntity.uniqueId
          }
        })
      }
    }
    window.addEventListener('keydown', handleKeyDown, { capture: true })

    // Remove event listeners on cleanup
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true })
    }
  }, [navigate, printTab])

  // Reset scroll position when cycling claims
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current?.scrollTo({ top: 0 })
    }
  }, [claimEntity.uniqueId])

  // Handler to copy 837Analysis to clipboard
  const handleCopyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(
        claimEntity.services
          .map(service => {
            const statusLabel = t(claimEntity.getServiceStatusKey(service))
            const isDenied = claimEntity.isServiceDenied(service)
            // v1 legacy: per-service CARC/RARC lines pulled from the raw
            // adjustments (mirrors the pre-refactor clipboard output). v2 no
            // longer re-aggregates on the client — see
            // legacyDenialCodes.extractLegacyServiceDenialCodes.
            const denialCodeLines = isDenied
              ? extractLegacyServiceDenialCodes(service.adjustments)
                  .map(code =>
                    t('routes.claimFlow.1.claim.services.denialCode', { code })
                  )
                  .join('\n')
              : ''

            return `
${service?.procedure?.description || EMPTY_VALUE_DISPLAY} (${service?.procedure?.value}) — ${statusLabel}
${denialCodeLines ? `${denialCodeLines}\n` : ''}${service.recommendation?.summary || EMPTY_VALUE_DISPLAY}
`
          })
          .join('')
      )
      toast({
        title: t(`${TRANS_BASE}.copySuccess.title`),
        description: t(`${TRANS_BASE}.copySuccess.description`),
        variant: 'success'
      })
    } catch (err) {
      logger.error(
        'Failed to copy recommendation to clipboard:',
        getExceptionMessage(err)
      )
      toast({
        title: t(`${TRANS_BASE}.copyFailure.title`),
        description: t(`${TRANS_BASE}.copyFailure.description`),
        variant: 'destructive'
      })
    }
  }

  // Handler to download recommendation as PDF.
  // Error toasts are managed entirely by usePageExport to avoid duplicate notifications.
  const handleDownloadRecommendation = async () => {
    const url = new URL(window.location.origin)
    url.pathname = '/print/claim-flow/$id/recommendation'.replace(
      '$id',
      claimEntity.uniqueId
    )
    await exportPage({
      // A single claim is addressed by id — request all organizations so the headless
      // renderer never filters this claim out via a preference-based org scope.
      url: urlWithAllOrganizations(url.toString()),
      type: ExportType.PDF,
      fileName: t(`${TRANS_BASE}.downloadFilename`, {
        id: claimEntity.id
      })
    })
  }

  if (claimEntity.isUnsolvable()) {
    return (
      <div className="px-6">
        <UnresolvableClaimMessage />
      </div>
    )
  }

  return (
    <div className="px-6 pb-0 h-full flex flex-col">
      {/* Fixed header */}
      <div className="flex items-center gap-2 pb-4 mb-4 sticky top-0 z-10 border-b border-gray-200 dark:border-gray-500">
        <span
          className="font-semibold text-base"
          data-testid={ClaimFlowRouteSelectors.recommendationConfidenceLabel}
          data-testid-key="label"
        >
          {t(`${TRANS_BASE}.confidenceScore`)}
        </span>
        <div
          data-testid={ClaimFlowRouteSelectors.recommendationConfidenceScore}
          data-testid-key="value"
        >
          <MetricTag
            value={`${claimEntity.confidenceScore}%`}
            variant="positive"
          />
        </div>
        {!printTab && (
          <div className="ml-auto flex gap-4">
            <div
              data-testid={ClaimFlowRouteSelectors.recommendationCopyButton}
              data-testid-key="copy"
            >
              <Button
                variant="outline"
                subVariant="primary"
                iconBefore={<StandardIcon type="copy" />}
                onClick={handleCopyToClipboard}
                aria-label={t('common.labels.copy')}
              >
                {t('common.labels.copy')}
              </Button>
            </div>
            <div
              data-testid={ClaimFlowRouteSelectors.recommendationDownloadButton}
              data-testid-key="download"
            >
              <Button
                variant="outline"
                subVariant="primary"
                iconBefore={<StandardIcon type="download" />}
                onClick={handleDownloadRecommendation}
                aria-label={t('common.labels.download')}
              >
                {t('common.labels.download')}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Services list */}
      <div
        className="flex-1 -mr-6 pr-6 screen:overflow-y-auto"
        ref={scrollContainerRef}
      >
        <div
          className={`prose prose-sm max-w-none list-decimal list-inside space-y-6 text-inherit ${!printTab && isDarkMode ? 'prose-invert' : ''}`}
        >
          <ServiceRecommendationList
            services={claimEntity.services}
            claimEntity={claimEntity}
          />
        </div>
      </div>
    </div>
  )
}
