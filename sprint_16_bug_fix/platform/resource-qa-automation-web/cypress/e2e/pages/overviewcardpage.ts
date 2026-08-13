import getEnvConfig from '../../config';
const config = getEnvConfig(Cypress.env('env') || 'test');

class OverviewCardPage {
  private totalClaimsResolvedSection = 'div.flex.flex-wrap.gap-2.justify-between:has(h3.font-bold:contains("Total Claims Resolved"))';
  private manualResolutionText = 'p.font-medium:contains("Manual Resolution")';
  private aiResolutionText = 'p.font-medium:contains("AI Resolution")'
  private aiSuccessRateSection = 'div.flex.flex-wrap.gap-2.justify-between:has(h3.font-bold:contains("AI Success Rate"))';
  private successRateChart = 'div[data-testid="dashboard-kpi-widget--ai_success_rate--chart"]';
  private revenuePotentialSection = 'div.flex.flex-wrap.gap-2.justify-between:has(h3.font-bold:contains("Revenue Potential"))';
  private enableFullAutomationButton = 'button .ailevate-button-label:contains("Enable Full Automation")';
  private revenuePotentialDataSection = 'p.font-medium:contains("revenue with Full Automation")';
  private writeOffRatioSection = '[data-testid="dashboard-kpi-widget--write_off_ratio"]';
  // private writeOffRatioGraph = `${this.writeOffRatioSection} svg.recharts-surface`;
  // private aiLegendLabel = 'div.flex.items-center:contains("AI")';
  // private manualLegendLabel = 'div.flex.items-center:contains("Manual")';

  verifyTotalClaimsResolvedSectionOnlyVisible() {
    cy.get(this.totalClaimsResolvedSection).should('be.visible');
  }

  verifyManualResolutionVisible() {
    cy.get(this.manualResolutionText).scrollIntoView().should('be.visible');
  }

  verifyAIResolutionVisible() {
    cy.get(this.aiResolutionText).scrollIntoView().should('be.visible');
  }

  verifyAISuccessRateSectionOnlyVisible() {
    cy.get(this.aiSuccessRateSection).scrollIntoView().should('be.visible');
  }

  verifyAISuccessRateChartVisible() {
    cy.get(this.successRateChart).scrollIntoView().should('be.visible');
  }

  verifyRevenuePotentialSectionVisible() {
    cy.get(this.revenuePotentialSection).scrollIntoView().should('be.visible');
  }

  verifyEnableFullAutomationButtonVisible() {
    cy.get(this.enableFullAutomationButton).scrollIntoView().should('be.visible');
  }

  verifyRevenuePotentialDataSectionVisible() {
    cy.get(this.revenuePotentialDataSection).scrollIntoView().should('be.visible');
  }

  verifyWriteOffRatioSectionVisible() {
    cy.get(this.writeOffRatioSection).scrollIntoView().should('be.visible');
  }

  verifyWriteOffRatioGraphVisible() {
    cy.get(this.writeOffRatioSection)
      .find('[data-testid="dashboard-kpi-widget--write_off_ratio--chart"] svg.recharts-surface')
      .scrollIntoView()
      .should('be.visible');
  }

  verifyAILegendLabelVisible() {
    cy.get(this.writeOffRatioSection)
      .contains('div.flex.items-center', 'AI')
      .scrollIntoView()
      .should('be.visible');
  }

  verifyManualLegendLabelVisible() {
    cy.get(this.writeOffRatioSection)
      .contains('div.flex.items-center', 'Manual')
      .scrollIntoView()
      .should('be.visible');
  }
}

export default OverviewCardPage;
