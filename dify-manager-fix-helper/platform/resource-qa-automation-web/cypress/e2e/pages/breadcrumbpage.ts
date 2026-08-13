import { LegacyTestSelectors } from '@/library-common-resources/testing/legacySelectors';

const pageSelectors = LegacyTestSelectors.pages.Breadcrumb

class BreadcrumbPage {
  verifyBreadcrumbVisible() {
    cy.get(pageSelectors.container.breadcrumb).should('be.visible');
  }

  verifyBreadcrumbVisibleafterscroll() {
    cy.scrollTo('bottom', { ensureScrollable: false });
    cy.get(pageSelectors.container.breadcrumb).should('be.visible');
  }

  clickConfiguration() {
    cy.get(pageSelectors.buttons.configurationButton).click();
  }

  clickMagicLink() {
    cy.get(pageSelectors.buttons.magicLinkButton).click();
  }

  minimizeScreen() {
    cy.viewport(500, 800);
  }

  hoverOverEllipses() {
    cy.get(pageSelectors.truncation.threeDotsEllipses).click({ force: true });
  }

  verifyTooltipShown() {
    cy.get(pageSelectors.truncation.tooltipMessage).should('be.visible');
  }

  verifyBreadcrumbTruncated() {
    cy.get(pageSelectors.truncation.threeDotsEllipses).should('exist');
  }

  verifyTruncatedPagesShown() {
    cy.get('[role="menu"], [role="listbox"]').should('be.visible');
  }
}

export default BreadcrumbPage;
