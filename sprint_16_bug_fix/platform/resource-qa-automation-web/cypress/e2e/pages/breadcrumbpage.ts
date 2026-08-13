import getEnvConfig from '../../config';
const config = getEnvConfig(Cypress.env('env') || 'test');

class BreadcrumbPage {
  private breadcrumb: string;
  private configurationButton: string;
  private magicLinkButton: string;
  private threeDotsEllipses: string;
  private tooltipMessage: string;

  constructor() {
    this.breadcrumb = 'header.ailds--basic-header';
    this.configurationButton = 'a[aria-label="Configuration"]';
    this.magicLinkButton = 'a[href="/config/auth/magiclink"]';
    this.threeDotsEllipses = 'span[role="presentation"]:contains("…")';
    this.tooltipMessage = 'span.absolute.left-2.flex.size-4.items-center.justify-center';
  }

  verifyBreadcrumbVisible() {
    cy.get(this.breadcrumb).should('be.visible');
  }

  verifyBreadcrumbVisibleafterscroll() {
    cy.scrollTo('bottom', { ensureScrollable: false });
    cy.get(this.breadcrumb).should('be.visible');
  }

  clickConfiguration() {
    cy.get(this.configurationButton).click();
  }

  clickMagicLink() {
    cy.get(this.magicLinkButton).click();
  }

  minimizeScreen() {
    cy.viewport(500, 800); 
  }

  hoverOverEllipses() {
    cy.get(this.threeDotsEllipses).click({ force: true });
  }

  verifyTooltipShown() {
    cy.get(this.tooltipMessage).should('be.visible');
  }

  verifyBreadcrumbTruncated() {
    cy.get(this.threeDotsEllipses).should('exist');
  }

  verifyTruncatedPagesShown() {
    cy.get('[role="menu"], [role="listbox"]').should('be.visible');
  }
}

export default BreadcrumbPage;
