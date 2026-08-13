import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { Button } from '@/service-design-system'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { StandardIcon } from '../../ui/StandardIcon'
import { ClaimStatusRenderer } from './ClaimFlowRoute'

export interface InfoCardProps {
  title: string
  children?: React.ReactNode
  data?: Array<{
    label: string
    value: string
    showCopy?: boolean
    fullWidth?: boolean
    icon?: React.ReactNode
  }>
  className?: string
  testIdKey?: string // Add optional test ID key for the card
}

export default function InfoCard({
  title,
  children,
  data,
  className = '',
  testIdKey
}: InfoCardProps) {
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const { error: logError } = useDebugLog()

  // Utility to copy value to clipboard with toast feedback
  const handleCopyToClipboard = (value: string, label: string) => async () => {
    try {
      await navigator.clipboard.writeText(value)
      toast({
        title: t('routes.claimFlow.claim.overview.copySuccess.title'),
        description: t(
          'routes.claimFlow.claim.overview.copySuccess.description',
          { label }
        ),
        variant: 'success'
      })
    } catch (err) {
      logError('Failed to copy to clipboard', err)
      toast({
        title: t('routes.claimFlow.claim.overview.copyFailure.title'),
        description: t(
          'routes.claimFlow.claim.overview.copyFailure.description',
          { label }
        ),
        variant: 'destructive'
      })
    }
  }

  if (data) {
    // Separate items by layout type
    const fullWidthItems = data.filter(item => item.fullWidth)
    const gridItems = data.filter(item => !item.fullWidth)

    // Further separate full width items into those at the top and those at the bottom
    const topFullWidthItems = fullWidthItems.slice(0, 1) // First full width item (typically ID)
    const bottomFullWidthItems = fullWidthItems.slice(1) // Remaining full width items

    return (
      <div
        className={`flex-1 border border-[#CACACA] dark:border-gray-500 rounded-md p-4 ${className}`}
        data-testid={ClaimFlowRouteSelectors.infoCard}
        data-testid-key={testIdKey}
      >
        <h2 className="text-[16px] font-bold mb-6">{title}</h2>
        <div className="space-y-4">
          {/* Top full width items (like IDs) */}
          {topFullWidthItems.map((item, index) => (
            <div key={`top-${index}-${item.label}`}>
              <div
                className="text-xs opacity-80 -mb-1"
                data-testid={ClaimFlowRouteSelectors.infoCardLabel}
                data-testid-key={item.label.toLowerCase().replace(/\s+/g, '-')}
              >
                {item.label}
              </div>
              {item.showCopy ? (
                <div className="flex items-center gap-2">
                  <span
                    className="font-medium"
                    data-testid={ClaimFlowRouteSelectors.infoCardValue}
                    data-testid-key={item.label
                      .toLowerCase()
                      .replace(/\s+/g, '-')}
                  >
                    {item.value}
                  </span>
                  <Button
                    variant="ghost"
                    iconBefore={<StandardIcon type="copy" />}
                    className="px-2"
                    onClick={handleCopyToClipboard(item.value, item.label)}
                    data-testid={ClaimFlowRouteSelectors.infoCardCopyButton}
                    data-testid-key={item.label
                      .toLowerCase()
                      .replace(/\s+/g, '-')}
                  />
                </div>
              ) : (
                <div
                  className="font-semibold flex items-center gap-2"
                  data-testid={ClaimFlowRouteSelectors.infoCardValue}
                  data-testid-key={item.label
                    .toLowerCase()
                    .replace(/\s+/g, '-')}
                >
                  {item.icon}
                  {item.value}
                </div>
              )}
            </div>
          ))}

          {/* Grid items (two columns) */}
          {gridItems.length > 0 && (
            <div className="grid grid-cols-2 gap-x-8 gap-y-6">
              {gridItems.map((item, index) => (
                <div key={`grid-${index}-${item.label}`}>
                  <div
                    className="text-xs opacity-80 mb-1"
                    data-testid={ClaimFlowRouteSelectors.infoCardLabel}
                    data-testid-key={item.label
                      .toLowerCase()
                      .replace(/\s+/g, '-')}
                  >
                    {item.label}
                  </div>
                  <div
                    className="font-medium flex items-center gap-2"
                    data-testid={ClaimFlowRouteSelectors.infoCardValue}
                    data-testid-key={item.label
                      .toLowerCase()
                      .replace(/\s+/g, '-')}
                  >
                    {item.label ===
                    t(
                      'routes.claimFlow.claim.overview.claimInformation.claimStatus'
                    ) ? (
                      <ClaimStatusRenderer
                        claimStatus={ClaimDomain.typeguards.ensureClaimStatus(
                          item.value
                        )}
                      />
                    ) : (
                      <>
                        {item.icon}
                        {item.value}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Bottom full width items (like Payer) */}
          {bottomFullWidthItems.map((item, index) => (
            <div key={`bottom-${index}-${item.label}`}>
              <div
                className="text-xs opacity-80 mb-1"
                data-testid={ClaimFlowRouteSelectors.infoCardLabel}
                data-testid-key={item.label.toLowerCase().replace(/\s+/g, '-')}
              >
                {item.label}
              </div>
              <div
                className="font-medium flex items-center gap-2"
                data-testid={ClaimFlowRouteSelectors.infoCardValue}
                data-testid-key={item.label.toLowerCase().replace(/\s+/g, '-')}
              >
                {item.icon}
                {item.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // Fallback to children if no data provided
  return (
    <div
      className={`flex-1 border border-[#CACACA] dark:border-gray-500 rounded-md p-6 ${className}`}
    >
      <h2 className="text-[16px] font-medium mb-6">{title}</h2>
      {children}
    </div>
  )
}
