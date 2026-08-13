import { LegacyTestSelectors } from '@/library-common-resources/testing/legacySelectors';

const pageSelectors = LegacyTestSelectors.pages.Claims

class ClaimsPage {

  clickOnClaimFlowLink() {
    cy.get(pageSelectors.navigation.claimsLink).click();
  }

  verifyClaimsPage(pageTitle: string) {
    cy.get(pageSelectors.headers.claimsPageTitle).should('be.visible').and('have.text', pageTitle);
  }

  applyEhrConnectionFilter() {
    cy.get(pageSelectors.filters.orgNameDropdown).click();
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string');
      cy.get(pageSelectors.filters.orgNameTextbox).click().clear().type(withTokenOrgName);
    });
    cy.get(pageSelectors.filters.orgNameCheckbox).click();
    cy.get(pageSelectors.general.bodyTag).click(0, 0);
  }

  applyEhrConnectionFilterWithName(ehrConnectionName: string) {
    cy.get(pageSelectors.filters.orgNameDropdown).click();
    cy.get(pageSelectors.filters.orgNameTextbox).click().clear().type(ehrConnectionName);
    cy.get(pageSelectors.filters.orgNameCheckbox).click();
    cy.get(pageSelectors.general.bodyTag).click(0, 0);
  }

  verifyTotalClaimsCount() {
    cy.get(pageSelectors.counts.claimsCount).should('be.visible');
  }

  applyClaimFilter(claimId: string, claimFilter: string) {
    cy.get(pageSelectors.filters.filterButton(claimFilter)).should('be.visible').click();
    cy.get(pageSelectors.filters.claimIdFilterTextbox).should('be.visible').click().type(claimId);
    cy.wait(500); //added static wait because claims are not rendering immediately
    cy.get(pageSelectors.filters.claimFilterCheckbox).should('be.visible').click();
    cy.get(pageSelectors.general.bodyTag).click(0, 0);
  }

  clickOnClaimId(claimId: string) {
    cy.get(pageSelectors.columns.claimIdColumn).contains(claimId).scrollIntoView().click();
  }

  verifyClaimIdInsideInterface(claimId: string) {
    cy.get(pageSelectors.headers.claimIdInterface).should('be.visible').contains(claimId);
  }

  verifyPatientIdInsideInterface(patientId: string) {
    cy.get(pageSelectors.claimDetails.patientId).should('be.visible').contains(patientId);
  }

  verifyTotalBilledAmountInsideInterface(billedAmount: string) {
    cy.get(pageSelectors.claimDetails.totalBilledAmount).should('be.visible').contains(billedAmount);
  }

  enterSearchText(searchText: string) {
    cy.get(pageSelectors.search.searchTextbox).click().type(searchText);
  }

  verifyEncounterId(encounterId: string) {
    cy.get(pageSelectors.columns.encounterIdColumn).should('be.visible').contains(encounterId);
  }

  verifyClaimId(claimId: string) {
    cy.get(pageSelectors.columns.claimId).should('be.visible').contains(claimId);
  }

  verifyPatientId(patientId: string) {
    cy.get(pageSelectors.columns.patientIdColumn).should('be.visible').contains(patientId);
  }

  verifyPatientName(patientName: string) {
    cy.get(pageSelectors.columns.patientNameColumn).should('be.visible').contains(patientName);
  }

  verifyPayer(payer: string) {
    cy.get(pageSelectors.columns.payerColumn).should('be.visible').contains(payer);
  }

  verifyEhrStatus() {
    cy.get(pageSelectors.columns.ehrStatusColumn).first().scrollIntoView().should('be.visible');
  }

  verifySearchTextbox() {
    cy.get(pageSelectors.search.searchTextbox).should('be.visible');
  }

  verifySearchPlaceholder(searchPlaceholder: string) {
    cy.get(pageSelectors.search.searchTextbox).should('be.visible').and('have.attr', 'placeholder', searchPlaceholder);
  }

  verifyMagnifyingGlassIcon() {
    cy.get(pageSelectors.search.searchMagnifyingGlass).should('be.visible');
  }

  verifyXIconInSearchTextbox() {
    cy.get(pageSelectors.search.searchXIcon).should('be.visible');
  }

  clickOnXIcon() {
    cy.get(pageSelectors.search.searchXIcon).should('be.visible').click();
  }

  verifyEmptySearchTextbox() {
    cy.get(pageSelectors.search.searchTextbox).should('have.attr', 'value', "");
  }

  verifyNoClaimsMessage(message: string) {
    cy.get(pageSelectors.messages.noClaimsMessage)
      .should('be.visible')
      .and('have.text', message);
  }

  clickOnClaimIdSortIndicator() {
    cy.get(pageSelectors.sortingIndicators.claimIdSortIndicator).click();
  }

  getClaimIdColumnData(): Cypress.Chainable<string[]> {
    return cy
      .get(pageSelectors.columns.claimId)
      .then(($cells) => {
        return [...$cells].map((cell) => cell.textContent?.trim() || "");
      });
  }

  verifySortClaimId(order: 'asc' | 'desc') {
    cy.wait(3000); // Added static wait for complete the sorting
    cy.scrollTo('bottom', { duration: 1000, ensureScrollable: false });
    this.getClaimIdColumnData().then((claimId) => {
      const actual = claimId.map((id) => id.trim());
      const expected = [...actual].sort((a, b) => a.localeCompare(b));

      if (order === 'desc') {
        expected.reverse();
      }

      console.log('Order type:', order);
      console.log('Actual order:', actual);
      console.log('Expected order:', expected);

      // Log mismatches
      actual.forEach((name, index) => {
        if (name !== expected[index]) {
          console.log(`Mismatch at index ${index}: "${name}" vs "${expected[index]}"`);
        }
      });

      expect(actual, `Claim IDs should be sorted in ${order}ending order`).to.deep.equal(expected);
    });
  }

  clickOnLastUpdatedSortIndicator() {
    cy.get(pageSelectors.sortingIndicators.lastUpdatedSortIndicator).click();
  }

  verifySortingReset() {
    this.getClaimIdColumnData().then((originalClaimIds) => {
      const originalOrder = originalClaimIds.map((id) => id.trim());

      // Now perform your sorting operations and reset
      this.clickOnClaimIdSortIndicator();
      cy.wait(300);

      this.clickOnClaimIdSortIndicator();
      cy.wait(300);

      this.clickOnClaimIdSortIndicator();
      cy.wait(300);

      this.clickOnLastUpdatedSortIndicator();
      cy.wait(300);

      this.clickOnLastUpdatedSortIndicator();

      // After reset, verify it matches the original
      cy.wait(2000);

      this.getClaimIdColumnData().then((resetClaimIds) => {
        const resetOrder = resetClaimIds.map((id) => id.trim());

        cy.log('Original order:', originalOrder);
        cy.log('Order after reset:', resetOrder);

        resetOrder.forEach((name, index) => {
          if (name !== originalOrder[index]) {
            cy.log(`Reset mismatch at index ${index}: "${name}" vs "${originalOrder[index]}"`);
          }
        });

       expect(resetOrder, 'Claim IDs should return to original order after reset').to.deep.equal(originalOrder);
      });
    });
  }

  refershPage() {
    cy.wait(300);
    cy.reload();
  }

  verifyUrlAfterSorting() {
    cy.url().should('include', 'sort=id&sortOrder=asc');
  }

  verifyDefaultSorting() {
    cy.url().should('include', 'sortOrder=desc');
  }

  verifyPotentialRevenue() {
     cy.get(pageSelectors.columns.payerColumn).should('be.visible').and('not.be.empty');
  }

  clickOnCloseIconToCloseClaimView() {
    cy.get(pageSelectors.claimDetails.closeIcon).click();
  }

  verifyScrollPoisition(claimId: string) {
    cy.get(pageSelectors.columns.claimIdColumn).contains(claimId).should('be.visible');
  }
}

export default ClaimsPage;
