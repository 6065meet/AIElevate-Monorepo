/**
 * Overview Card Page Selectors
 * Organized by sections and components within the overview cards
 */
export const OverviewCardPage = {
  /**
   * Total Claims Resolved section
   */
  totalClaimsResolved: {
    section:
      'div.flex.flex-wrap.gap-2.justify-between:has(h3.font-bold:contains("Total Claims Resolved"))',
    manualResolutionText: 'p.font-medium:contains("Manual Resolution")',
    aiResolutionText: 'p.font-medium:contains("AI Resolution")'
  },

  /**
   * AI Success Rate section
   */
  aiSuccessRate: {
    section:
      'div.flex.flex-wrap.gap-2.justify-between:has(h3.font-bold:contains("AI Success Rate"))',
    successRateChart:
      'div[data-testid="dashboard-kpi-widget--ai_success_rate--chart"]'
  },

  /**
   * Revenue Potential section
   */
  revenuePotential: {
    section:
      'div.flex.flex-wrap.gap-2.justify-between:has(h3.font-bold:contains("Revenue Potential"))',
    enableFullAutomationButton:
      'button .ailevate-button-label:contains("Enable Full Automation")',
    revenuePotentialDataSection:
      'p.font-medium:contains("revenue with Full Automation")'
  },

  /**
   * Write-Off Ratio section
   */
  writeOffRatio: {
    section: '[data-testid="dashboard-kpi-widget--write_off_ratio"]',
    graph:
      '[data-testid="dashboard-kpi-widget--write_off_ratio"] [data-testid="dashboard-kpi-widget--write_off_ratio--chart"] svg.recharts-surface',
    aiLegendLabel: 'div.flex.items-center:contains("AI")',
    manualLegendLabel: 'div.flex.items-center:contains("Manual")'
  }
} as const

export type OverviewCardPageSelectors = typeof OverviewCardPage
