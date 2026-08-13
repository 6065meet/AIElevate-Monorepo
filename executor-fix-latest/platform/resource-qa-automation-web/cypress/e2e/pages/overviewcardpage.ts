import { LegacyTestSelectors } from '@/library-common-resources/testing/legacySelectors'

const pageSelectors = LegacyTestSelectors.pages.OverviewCard

class OverviewCardPage {
  verifyTotalClaimsResolvedSectionOnlyVisible() {
    cy.get(pageSelectors.totalClaimsResolved.section).should('be.visible')
  }

  verifyManualResolutionVisible() {
    cy.get(pageSelectors.totalClaimsResolved.manualResolutionText)
      .scrollIntoView()
      .should('be.visible')
  }

  verifyAIResolutionVisible() {
    cy.get(pageSelectors.totalClaimsResolved.aiResolutionText).scrollIntoView().should('be.visible')
  }

  verifyAISuccessRateSectionOnlyVisible() {
    cy.get(pageSelectors.aiSuccessRate.section).scrollIntoView().should('be.visible')
  }

  verifyAISuccessRateChartVisible() {
    cy.get(pageSelectors.aiSuccessRate.successRateChart).scrollIntoView().should('be.visible')
  }

  verifyRevenuePotentialSectionVisible() {
    cy.get(pageSelectors.revenuePotential.section).scrollIntoView().should('be.visible')
  }

  verifyEnableFullAutomationButtonVisible() {
    cy.get(pageSelectors.revenuePotential.enableFullAutomationButton)
      .scrollIntoView()
      .should('be.visible')
  }

  verifyRevenuePotentialDataSectionVisible() {
    cy.get(pageSelectors.revenuePotential.revenuePotentialDataSection)
      .scrollIntoView()
      .should('be.visible')
  }

  verifyWriteOffRatioSectionVisible() {
    cy.get(pageSelectors.writeOffRatio.section).scrollIntoView().should('be.visible')
  }

  verifyWriteOffRatioGraphVisible() {
    cy.get(pageSelectors.writeOffRatio.graph).scrollIntoView().should('be.visible')
  }

  verifyAILegendLabelVisible() {
    cy.get(pageSelectors.writeOffRatio.section)
      .contains(pageSelectors.writeOffRatio.aiLegendLabel.split(':contains(')[0], 'AI')
      .scrollIntoView()
      .should('be.visible')
  }

  verifyManualLegendLabelVisible() {
    cy.get(pageSelectors.writeOffRatio.section)
      .contains(pageSelectors.writeOffRatio.manualLegendLabel.split(':contains(')[0], 'Manual')
      .scrollIntoView()
      .should('be.visible')
  }
}

export default OverviewCardPage
