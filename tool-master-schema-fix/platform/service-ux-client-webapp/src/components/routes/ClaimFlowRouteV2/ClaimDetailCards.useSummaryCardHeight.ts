import { useLayoutEffect, useRef, useState } from 'react'
import { isMobileViewport } from '@/src/hooks/useMobile'

/**
 * Matches the summary card height to the recommended-actions card on desktop
 * so long markdown content scrolls instead of reflowing the entire row.
 */
export function useSummaryCardHeight() {
  const recommendedActionsCardRef = useRef<HTMLDivElement>(null)
  const [summaryCardHeight, setSummaryCardHeight] = useState<number>()

  useLayoutEffect(() => {
    const recommendedActionsCard = recommendedActionsCardRef.current

    if (!recommendedActionsCard) {
      return undefined
    }

    const updateSummaryCardHeight = () => {
      if (isMobileViewport(window.innerWidth)) {
        setSummaryCardHeight(undefined)
        return
      }

      const nextHeight = Math.round(
        recommendedActionsCard.getBoundingClientRect().height
      )

      if (!nextHeight) {
        return
      }

      setSummaryCardHeight(currentHeight =>
        currentHeight === nextHeight ? currentHeight : nextHeight
      )
    }

    updateSummaryCardHeight()

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateSummaryCardHeight)

      return () => {
        window.removeEventListener('resize', updateSummaryCardHeight)
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      updateSummaryCardHeight()
    })

    resizeObserver.observe(recommendedActionsCard)
    window.addEventListener('resize', updateSummaryCardHeight)

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', updateSummaryCardHeight)
    }
  }, [])

  return {
    recommendedActionsCardRef,
    summaryCardHeight
  }
}
