import { contains } from 'cypress/types/jquery';
import getEnvConfig from '../../config';
const config = getEnvConfig(Cypress.env('env') || 'test');

class ClaimsPage {
  private claimsLink: string;
  private claimsPageTitle: string;
  private orgNameDropdown: string;
  private orgNameTextbox: string;
  private orgNameCheckbox: string;
  private bodyTag: string;
  private claimsCount: string;
  private claimIdColumn: string;
  private filterButton: (option: string) => string;
  private claimIdFilterTextbox: string;
  private claimFilterCheckbox: string;
  private claimIdInterface: string;
  private patientId: string;
  private totalBilledAmount: string;
  private searchTextbox: string;
  private encounterIdColumn: string;
  private claimId: string;
  private patientNameColumn: string;
  private patientIdColumn: string;
  private payerColumn: string;
  private ehrStatusColumn: string;

  constructor() {
    this.claimsLink = 'a[aria-label="Claim Flow"]';
    this.claimsPageTitle = 'div[data-testid="page-content"] h1';
    this.orgNameDropdown = 'header button[data-testid="basic-picker--button"]';
    this.orgNameTextbox = 'input[placeholder="Organization Name"]';
    this.orgNameCheckbox = 'div[data-testid="basic-picker--gridlistitem"] label';
    this.bodyTag = 'body';
    this.claimsCount = 'span[data-testid="fancy-data-table-page-description"]';
    this.claimIdColumn = 'div.ag-center-cols-container div[col-id="id"]';
    this.filterButton = (option: string) => `div.items-center button[data-testid="basic-picker--button"] span:contains(${option})`;
    this.claimIdFilterTextbox = 'input[placeholder="Claim ID"]';
    this.claimFilterCheckbox = 'label[slot="selection"] div';
    this.claimIdInterface = 'div.items-center > h1';
    this.patientId = 'div.font-normal span:nth-child(4)';
    this.totalBilledAmount = 'button[aria-label="metric-billedAmount"] div.font-bold span';
    this.searchTextbox = 'input[aria-label="Search claims"]';
    this.encounterIdColumn = 'div[col-id="encounterId"][role="gridcell"]';
    this.claimId = 'div[col-id="id"][role="gridcell"]';
    this.patientNameColumn = 'div[col-id="patientName"][role="gridcell"]';
    this.patientIdColumn = 'div[col-id="patientId"][role="gridcell"]';
    this.payerColumn = 'div[col-id="payer"][role="gridcell"]';
    this.ehrStatusColumn = 'div[aria-label="Complete"]';
  }

  clickOnClaimFlowLink() {
    cy.get(this.claimsLink).click();
  }

  verifyClaimsPage(pageTitle: string) {
    cy.get(this.claimsPageTitle).should('be.visible').and('have.text', pageTitle);
  }

  applyEhrConnectionFilter() {
    cy.get(this.orgNameDropdown).click();
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string'); 
      cy.get(this.orgNameTextbox).click().clear().type(withTokenOrgName); 
    });
    cy.get(this.orgNameCheckbox).click();
    cy.get(this.bodyTag).click(0, 0);
  }

  applyEhrConnectionFilterWithName(ehrConnectionName: string) {
    cy.get(this.orgNameDropdown).click();
    cy.get(this.orgNameTextbox).click().clear().type(ehrConnectionName);
    cy.get(this.orgNameCheckbox).click();
    cy.get(this.bodyTag).click(0, 0);
  }

  verifyTotalClaimsCount() {
    cy.get(this.claimsCount).should('contain.text', 12);
  }

  applyClaimFilter(claimId: string, claimFilter: string) {
    cy.get(this.filterButton(claimFilter)).should('be.visible').click();
    cy.get(this.claimIdFilterTextbox).should('be.visible').click().type(claimId);
    cy.wait(500); //added static wait because claims are not rendering immediately
    cy.get(this.claimFilterCheckbox).should('be.visible').click();
    cy.get(this.bodyTag).click(0, 0);
  }

  clickOnClaimId(claimId: string) {
     cy.get(this.claimIdColumn).contains(claimId).click();
  }

  verifyClaimIdInsideInterface(claimId: string) {
    cy.get(this.claimIdInterface).should('be.visible').contains(claimId);
  }

  verifyPatientIdInsideInterface(patientId: string) {
    cy.get(this.patientId).should('be.visible').contains(patientId);
  }

   verifyTotalBilledAmountInsideInterface(billedAmount: string) {
    cy.get(this.totalBilledAmount).should('be.visible').contains(billedAmount);
  }

  enterSearchText(searchText: string) {
    cy.get(this.searchTextbox).click().type(searchText);
  }

  verifyEncounterId(encounterId: string) {
    cy.get(this.encounterIdColumn).should('be.visible').contains(encounterId);
  }

  verifyClaimId(claimId: string) {
    cy.get(this.claimId).should('be.visible').contains(claimId);
  }

  verifyPatientId(patientId: string) {
    cy.get(this.patientIdColumn).should('be.visible').contains(patientId);
  }

  verifyPatientName(patientName: string) {
    cy.get(this.patientNameColumn).should('be.visible').contains(patientName);
  }

  verifyPayer(payer: string) {
    cy.get(this.payerColumn).should('be.visible').contains(payer);
  }

  verifyEhrStatus() {
    cy.get(this.ehrStatusColumn).should('be.visible');
  }
}

export default ClaimsPage;
