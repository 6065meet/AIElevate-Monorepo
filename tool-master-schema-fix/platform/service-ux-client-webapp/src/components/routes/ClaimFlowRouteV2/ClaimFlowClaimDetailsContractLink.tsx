import { useLayoutEffect, useRef, useState } from 'react'
import { Link, Tooltip, TooltipTrigger } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'

interface ClaimFlowClaimDetailsContractLinkProps {
  href: string
  label: string
  testIdKey?: string
}

const CONTRACT_LINK_ICON_SIZE = 14

// Width reserved beside the label for the trailing external-link icon, the
// link's internal gap, and a small buffer, so the icon is never clipped when the
// label truncates.
const CONTRACT_LINK_RESERVED_WIDTH = CONTRACT_LINK_ICON_SIZE + 16

/**
 * Contract link for the claim-details information card.
 *
 * Caps the contract-name label to the width actually available in its cell so
 * wide screens show as much of the name as fits, truncating with an ellipsis
 * when it would overflow. The full name is surfaced in a tooltip only while the
 * label is truncated.
 */
export function ClaimFlowClaimDetailsContractLink({
  href,
  label,
  testIdKey
}: ClaimFlowClaimDetailsContractLinkProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)

  const [maxLabelWidth, setMaxLabelWidth] = useState<number | null>(null)
  const [isTruncated, setIsTruncated] = useState(false)

  useLayoutEffect(() => {
    const container = containerRef.current

    if (!container) {
      return
    }

    const updateAvailableWidth = () => {
      const availableWidth =
        container.clientWidth - CONTRACT_LINK_RESERVED_WIDTH

      setMaxLabelWidth(Math.max(0, availableWidth))
    }

    updateAvailableWidth()

    const resizeObserver = new ResizeObserver(updateAvailableWidth)
    resizeObserver.observe(container)

    return () => resizeObserver.disconnect()
  }, [])

  useLayoutEffect(() => {
    const labelElement = labelRef.current

    if (!labelElement) {
      return
    }

    setIsTruncated(labelElement.scrollWidth > labelElement.clientWidth)
  }, [maxLabelWidth, label])

  return (
    <div ref={containerRef} className="flex w-full min-w-0 justify-end">
      <TooltipTrigger isDisabled={!isTruncated}>
        <Link
          href={href}
          variant="inline-link"
          subVariant="text"
          testIdKey={testIdKey}
          iconAfter={
            <StandardIcon type="externalLink" size={CONTRACT_LINK_ICON_SIZE} />
          }
        >
          <span
            ref={labelRef}
            className="inline-block truncate align-bottom"
            style={
              maxLabelWidth === null ? undefined : { maxWidth: maxLabelWidth }
            }
          >
            {label}
          </span>
        </Link>
        <Tooltip>{label}</Tooltip>
      </TooltipTrigger>
    </div>
  )
}
