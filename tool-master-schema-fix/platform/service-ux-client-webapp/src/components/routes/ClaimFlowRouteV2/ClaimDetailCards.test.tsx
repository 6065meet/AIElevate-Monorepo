import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ClaimFlowClaimDetailCardsSelectors,
  ContextHelpSelectors
} from '@/library-common-resources/testing/selectors/webapp'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import {
  ActionCardSelectors,
  CardSelectors,
  TagSelectors,
  TypographySelectors
} from '@/service-design-system/selectors/components'
import type { ClaimDetailRecommendedAction } from '@/src/stores/ClaimFlowClaimDetailsRouteStore'
import { wrapper } from '@/src/test/TestWrapper'
import { ClaimDetailCards } from './ClaimDetailCards'

const originalResizeObserver = globalThis.ResizeObserver
const DEFAULT_TOOLTIP_DELAY_MS = 1500

class ImmediateResizeObserver implements ResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}

  observe() {
    queueMicrotask(() => {
      this.callback([], this)
    })
  }

  unobserve() {}

  disconnect() {}
}

function createDomRect(height: number): DOMRect {
  return {
    x: 0,
    y: 0,
    width: 400,
    height,
    top: 0,
    right: 400,
    bottom: height,
    left: 0,
    toJSON: () => ({})
  }
}

function createRecommendedAction(
  overrides?: Partial<ClaimDetailRecommendedAction>
): ClaimDetailRecommendedAction {
  return {
    id: 'svc-1-appeal_admin',
    serviceId: 'svc-1',
    title: 'Appeal 99214',
    description:
      'Submit updated diagnosis documentation to support moderate complexity visit level.',
    actionPath: 'appeal_admin',
    tone: 'positive',
    ...overrides
  }
}

async function withTooltipTimers(run: () => Promise<void>) {
  vi.useRealTimers()
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval']
  })

  try {
    await run()
  } finally {
    vi.useRealTimers()
    vi.setSystemTime(new Date('2025-04-17T12:00:00Z'))
  }
}

describe('ClaimDetailCards', () => {
  const originalGetBoundingClientRect =
    HTMLElement.prototype.getBoundingClientRect

  beforeEach(() => {
    globalThis.ResizeObserver = ImmediateResizeObserver

    HTMLElement.prototype.getBoundingClientRect =
      function getBoundingClientRect() {
        if (
          this.getAttribute('data-testid') === CardSelectors.container &&
          this.getAttribute('data-testid-key') ===
            ClaimFlowClaimDetailCardsSelectors.recommendedActionsCardKey
        ) {
          return createDomRect(396)
        }

        return createDomRect(200)
      }
  })

  afterEach(() => {
    HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect

    if (originalResizeObserver) {
      globalThis.ResizeObserver = originalResizeObserver
    } else {
      // Reflect avoids asserting ResizeObserver optional on globalThis just to
      // satisfy the delete operator; runtime behavior is identical.
      Reflect.deleteProperty(globalThis, 'ResizeObserver')
    }
  })

  it('renders the claim summary markdown, syncs its height, and scrolls all recommended actions within a three-card viewport', async () => {
    render(
      <ClaimDetailCards
        denialReasoning={[
          '# Denial reasoning',
          '',
          'This claim includes three service lines totaling **$275.00** in billed charges, with **$28.00** reimbursed and **$247.00** denied. The office visit (**99214**) was denied for a **diagnosis inconsistency**.',
          '',
          'Review the [payer guidance](https://example.com/payer-guidance) before resubmission.'
        ].join('\n')}
        claimReviewLastUpdatedAt={null}
        isClaimDenied
        isClaimFullyPaid={false}
        confidenceScore={97}
        recommendedActions={[
          createRecommendedAction(),
          createRecommendedAction({
            id: 'svc-2-appeal_admin',
            serviceId: 'svc-2',
            title: 'Appeal 93000',
            description:
              'Attach progress note documenting cardiac symptoms to justify ECG order.'
          }),
          createRecommendedAction({
            id: 'svc-3-corrected_claim',
            serviceId: 'svc-3',
            title: 'Correct 36415',
            description:
              'Resubmit with corrected coding and documentation for the lab draw.',
            actionPath: 'corrected_claim'
          }),
          createRecommendedAction({
            id: 'svc-4-review',
            serviceId: 'svc-4',
            title: 'Review 93010',
            description: 'This action should not be rendered.',
            actionPath: 'unclear',
            tone: 'neutral'
          })
        ]}
        onActionClick={() => undefined}
      />,
      { wrapper }
    )

    const summaryCard = document.querySelector(
      `[data-testid="${CardSelectors.container}"][data-testid-key="${ClaimFlowClaimDetailCardsSelectors.summaryCardKey}"]`
    )
    const summaryCardContent = summaryCard?.querySelector(
      `[data-testid="${CardSelectors.content}"]`
    )
    const summaryCardContentBody = summaryCardContent?.firstElementChild
    const recommendedActionsCard = document.querySelector(
      `[data-testid="${CardSelectors.container}"][data-testid-key="${ClaimFlowClaimDetailCardsSelectors.recommendedActionsCardKey}"]`
    )
    const recommendedActionsCardContent = recommendedActionsCard?.querySelector(
      `[data-testid="${CardSelectors.content}"]`
    )
    const recommendedActionsCardContentBody =
      recommendedActionsCardContent?.firstElementChild
    const actionCards = screen.getAllByTestId(ActionCardSelectors.container)
    const denialReasoningText = screen.getByText(
      /This claim includes three service lines totaling/i
    )
    const headingFallbackText = screen.getByText('Denial reasoning')
    const linkFallbackText = screen.getByText(/Review the payer guidance/i)

    expect(summaryCard).not.toBeNull()
    expect(summaryCardContent).not.toBeNull()
    expect(summaryCardContentBody).not.toBeNull()
    expect(recommendedActionsCard).not.toBeNull()
    expect(recommendedActionsCardContent).not.toBeNull()
    expect(recommendedActionsCardContentBody).not.toBeNull()

    if (!(summaryCardContentBody instanceof HTMLElement)) {
      throw new Error('Expected summary card content body')
    }

    if (!(summaryCard instanceof HTMLElement)) {
      throw new Error('Expected summary card element')
    }

    await waitFor(() => {
      expect(summaryCard).toHaveStyle({ height: '396px' })
    })

    expect(summaryCard).toHaveAttribute(
      'data-testid-key',
      ClaimFlowClaimDetailCardsSelectors.summaryCardKey
    )
    expect(summaryCardContent).toHaveClass('flex', 'flex-col')
    expect(summaryCardContent?.getAttribute('style')).toBeNull()
    expect(summaryCardContentBody).toHaveClass(
      'ailevate-card-content-body',
      'overflow-y-auto'
    )
    expect(summaryCardContentBody.getAttribute('style')).toBeNull()
    expect(recommendedActionsCard).toHaveAttribute(
      'data-testid-key',
      ClaimFlowClaimDetailCardsSelectors.recommendedActionsCardKey
    )
    expect(recommendedActionsCardContent).toHaveClass('flex', 'flex-col')
    expect(recommendedActionsCardContentBody).toHaveClass(
      'ailevate-card-content-body',
      'overflow-y-auto'
    )

    expect(denialReasoningText).toBeVisible()
    expect(headingFallbackText).toBeVisible()
    expect(linkFallbackText).toBeVisible()
    expect(
      within(summaryCard).getByText('$247.00', { selector: 'strong' })
    ).toBeVisible()

    expect(actionCards).toHaveLength(4)
    expect(actionCards[0]).toHaveAttribute(
      'data-testid-key',
      formatTestIdKey(
        ClaimFlowClaimDetailCardsSelectors.recommendedActionRowKeyFormat,
        { actionId: 'svc-1-appeal_admin' }
      )
    )
    expect(screen.getByText('Appeal 99214.')).toBeInTheDocument()
    expect(screen.getByText('Appeal 93000.')).toBeInTheDocument()
    expect(screen.getByText('Correct 36415.')).toBeInTheDocument()
    expect(screen.getByText('Review 93010.')).toBeInTheDocument()
  })

  it('shows empty state messages when denial reasoning is null and there are no recommended actions', () => {
    render(
      <ClaimDetailCards
        denialReasoning={null}
        claimReviewLastUpdatedAt={null}
        isClaimDenied
        isClaimFullyPaid={false}
        confidenceScore={40}
        recommendedActions={[]}
      />,
      { wrapper }
    )

    const summaryEmptyState = document.querySelector(
      `[data-testid="${TypographySelectors.paragraph.root}"][data-testid-key="${ClaimFlowClaimDetailCardsSelectors.summaryCardEmptyStateKey}"]`
    )
    const recommendedActionsEmptyState = document.querySelector(
      `[data-testid="${TypographySelectors.paragraph.root}"][data-testid-key="${ClaimFlowClaimDetailCardsSelectors.recommendedActionsEmptyStateKey}"]`
    )

    expect(summaryEmptyState).not.toBeNull()
    expect(recommendedActionsEmptyState).not.toBeNull()

    expect(summaryEmptyState).toBeVisible()
    expect(summaryEmptyState).toHaveTextContent(
      "Denial details aren't available for this claim. Review details and supporting documentation manually."
    )
    expect(recommendedActionsEmptyState).toBeVisible()
    expect(recommendedActionsEmptyState).toHaveTextContent(
      'No actions are available for this claim. Review the denied services manually.'
    )
  })

  it('shows paid-in-full empty state messages when the claim has been paid in full', () => {
    render(
      <ClaimDetailCards
        denialReasoning={null}
        claimReviewLastUpdatedAt={null}
        isClaimDenied={false}
        isClaimFullyPaid
        confidenceScore={97}
        recommendedActions={[]}
      />,
      { wrapper }
    )

    const summaryCard = document.querySelector(
      `[data-testid="${CardSelectors.container}"][data-testid-key="${ClaimFlowClaimDetailCardsSelectors.summaryCardKey}"]`
    )
    const summaryEmptyState = document.querySelector(
      `[data-testid="${TypographySelectors.paragraph.root}"][data-testid-key="${ClaimFlowClaimDetailCardsSelectors.summaryCardEmptyStateKey}"]`
    )
    const recommendedActionsEmptyState = document.querySelector(
      `[data-testid="${TypographySelectors.paragraph.root}"][data-testid-key="${ClaimFlowClaimDetailCardsSelectors.recommendedActionsEmptyStateKey}"]`
    )
    const recommendedActionsCard = document.querySelector(
      `[data-testid="${CardSelectors.container}"][data-testid-key="${ClaimFlowClaimDetailCardsSelectors.recommendedActionsCardKey}"]`
    )

    expect(
      summaryCard?.querySelector(`[data-testid="${CardSelectors.title}"]`)
    ).toHaveTextContent('Denial Reasoning')
    expect(summaryEmptyState).toBeVisible()
    expect(summaryEmptyState).toHaveTextContent(
      "Denial details aren't available for this resolved claim."
    )
    expect(recommendedActionsEmptyState).toBeVisible()
    expect(recommendedActionsEmptyState).toHaveTextContent(
      'No action needed. This claim has been paid in full.'
    )
    expect(
      recommendedActionsCard?.querySelector(
        `[data-testid="${TagSelectors.group.container}"]`
      )
    ).not.toBeInTheDocument()
  })

  it('shows the full recommended action text in a tooltip when hovering a clamped action row', async () => {
    await withTooltipTimers(async () => {
      render(
        <ClaimDetailCards
          denialReasoning="Denied for documentation mismatch."
          claimReviewLastUpdatedAt={null}
          isClaimDenied
          isClaimFullyPaid={false}
          confidenceScore={97}
          recommendedActions={[createRecommendedAction()]}
          onActionClick={() => undefined}
        />,
        { wrapper }
      )

      const tooltipKey = formatTestIdKey(
        ClaimFlowClaimDetailCardsSelectors.recommendedActionTooltipKeyFormat,
        { actionId: 'svc-1-appeal_admin' }
      )
      const tooltipTrigger = document.querySelector(
        `[data-testid="${ContextHelpSelectors.trigger}"][data-testid-key="${tooltipKey}"]`
      )

      if (!(tooltipTrigger instanceof HTMLElement)) {
        throw new Error('Expected recommended action tooltip trigger')
      }

      fireEvent.mouseEnter(tooltipTrigger)

      expect(
        screen.queryByTestId(ContextHelpSelectors.tooltip)
      ).not.toBeInTheDocument()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(DEFAULT_TOOLTIP_DELAY_MS - 1)
      })

      expect(
        screen.queryByTestId(ContextHelpSelectors.tooltip)
      ).not.toBeInTheDocument()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1)
      })

      const tooltip = screen.getByTestId(ContextHelpSelectors.tooltip)

      expect(tooltip).toHaveAttribute('data-testid-key', tooltipKey)
      expect(within(tooltip).getByText('Appeal 99214.')).toBeVisible()
      expect(
        within(tooltip).getByText(
          /Submit updated diagnosis documentation to support moderate complexity visit level\./i
        )
      ).toBeVisible()
    })
  })

  it('shows the full recommended action text when the action row receives keyboard focus', async () => {
    await withTooltipTimers(async () => {
      render(
        <ClaimDetailCards
          denialReasoning="Denied for documentation mismatch."
          claimReviewLastUpdatedAt={null}
          isClaimDenied
          isClaimFullyPaid={false}
          confidenceScore={97}
          recommendedActions={[createRecommendedAction()]}
          onActionClick={() => undefined}
        />,
        { wrapper }
      )

      const rowKey = formatTestIdKey(
        ClaimFlowClaimDetailCardsSelectors.recommendedActionRowKeyFormat,
        { actionId: 'svc-1-appeal_admin' }
      )
      const actionRow = document.querySelector(
        `[data-testid="${ActionCardSelectors.container}"][data-testid-key="${rowKey}"]`
      )

      if (!(actionRow instanceof HTMLElement)) {
        throw new Error('Expected recommended action row')
      }

      fireEvent.focus(actionRow)

      await act(async () => {
        await vi.advanceTimersByTimeAsync(DEFAULT_TOOLTIP_DELAY_MS)
      })

      const tooltip = screen.getByTestId(ContextHelpSelectors.tooltip)

      expect(within(tooltip).getByText('Appeal 99214.')).toBeVisible()
      expect(
        within(tooltip).getByText(
          /Submit updated diagnosis documentation to support moderate complexity visit level\./i
        )
      ).toBeVisible()
    })
  })
})
