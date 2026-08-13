import { useRef } from 'react'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { Button } from '@/service-design-system'
import { StandardIcon } from '../../ui/StandardIcon'

/**
 * Renders a value with a copy button that reads the displayed text directly
 * from the DOM, so the copied text always matches what the user sees.
 */
export function InfoCardCopyValue({
  value,
  label,
  onCopy,
  testIdKey
}: {
  value: React.ReactNode
  label: React.ReactNode
  onCopy: (text: string) => void
  testIdKey?: string
}) {
  const valueRef = useRef<HTMLSpanElement>(null)
  return (
    <div className="flex items-center gap-2">
      <span
        ref={valueRef}
        className="font-medium"
        data-testid={ClaimFlowRouteSelectors.infoCardValue}
        data-testid-key={testIdKey}
      >
        {value}
      </span>
      <Button
        variant="ghost"
        iconBefore={<StandardIcon type="copy" />}
        className="px-2"
        onClick={() => onCopy(valueRef.current?.textContent?.trim() ?? '')}
        data-testid={ClaimFlowRouteSelectors.infoCardCopyButton}
        data-testid-key={testIdKey}
      />
    </div>
  )
}
