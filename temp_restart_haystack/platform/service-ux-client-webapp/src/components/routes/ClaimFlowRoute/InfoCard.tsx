import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { InfoCardCopyValue } from './InfoCardCopyValue'

const TRANS_BASE = 'routes.claimFlow.1.claim.overview'
const labelTestIdKey = (label: string) =>
  label.toLowerCase().replace(/\s+/g, '-')

export interface InfoCardProps {
  title: React.ReactNode
  children?: React.ReactNode
  data?: Array<{
    label: string
    value: React.ReactNode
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
  const handleCopyToClipboard = (text: string, label: string) => {
    const labelString = label
    navigator.clipboard
      .writeText(text)
      .then(() => {
        toast({
          title: t(`${TRANS_BASE}.copySuccess.title`),
          description: t(`${TRANS_BASE}.copySuccess.description`, {
            label: labelString
          }),
          variant: 'success'
        })
      })
      .catch(err => {
        logError('Failed to copy to clipboard', err)
        toast({
          title: t(`${TRANS_BASE}.copyFailure.title`),
          description: t(`${TRANS_BASE}.copyFailure.description`, {
            label: labelString
          }),
          variant: 'destructive'
        })
      })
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
          {topFullWidthItems.map(item => (
            <div key={`top-${item.label}`}>
              <div
                className="text-xs opacity-80 -mb-1"
                data-testid={ClaimFlowRouteSelectors.infoCardLabel}
                data-testid-key={labelTestIdKey(item.label)}
              >
                {item.label}
              </div>
              {item.showCopy ? (
                <InfoCardCopyValue
                  value={item.value}
                  label={item.label}
                  onCopy={text => handleCopyToClipboard(text, item.label)}
                  testIdKey={labelTestIdKey(item.label)}
                />
              ) : (
                <div
                  className="font-semibold flex items-center gap-2"
                  data-testid={ClaimFlowRouteSelectors.infoCardValue}
                  data-testid-key={labelTestIdKey(item.label)}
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
              {gridItems.map(item => (
                <div key={`grid-${item.label}`}>
                  <div
                    className="text-xs opacity-80 mb-1"
                    data-testid={ClaimFlowRouteSelectors.infoCardLabel}
                    data-testid-key={labelTestIdKey(item.label)}
                  >
                    {item.label}
                  </div>
                  <div
                    className="font-medium flex items-center gap-2"
                    data-testid={ClaimFlowRouteSelectors.infoCardValue}
                    data-testid-key={labelTestIdKey(item.label)}
                  >
                    {item.icon}
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Bottom full width items (like Payer) */}
          {bottomFullWidthItems.map(item => (
            <div key={`bottom-${item.label}`}>
              <div
                className="text-xs opacity-80 mb-1"
                data-testid={ClaimFlowRouteSelectors.infoCardLabel}
                data-testid-key={labelTestIdKey(item.label)}
              >
                {item.label}
              </div>
              <div
                className="font-medium flex items-center gap-2"
                data-testid={ClaimFlowRouteSelectors.infoCardValue}
                data-testid-key={labelTestIdKey(item.label)}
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
