import { TestSelectors } from '@/library-common-resources/testing'
import {
  clearAllFiltersIfEnabled,
  closeFilterPopover,
  ensureFilterPopoverOpen,
  openPickerFilter,
  openSelectFilter,
  sharedDataGridFilterPopoverConfig,
  openSelectFilterAfterScroll
} from '../utils/filterpopoverhelper'
import { dragAndDropColumns, validateOrderByIndex } from '../utils/commonhelper'

class AllStandardPage {
  clickOnTruePay() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'side-menu-true-pay']
    ]).click()
  }

  clickOnCodeColumn() {
    cy.wait(2000)
    cy.get('[role="columnheader"][col-id="code"]').click()
  }

  clickOnPayerColumnSortIndicator() {
    cy.get('[role="columnheader"][col-id="payerName"]').click()
  }

  getCodeColumnData(): Cypress.Chainable<string[]> {
    return cy.get('[role="gridcell"][col-id="code"] span').then($cells => {
      return [...$cells].map(cell => cell.textContent?.trim() || '')
    })
  }

  verifySortCode(order: 'asc' | 'desc') {
    cy.wait(4000) // Added static wait for complete the sorting
    cy.scrollTo('bottom', { duration: 1000, ensureScrollable: false })
    this.getCodeColumnData().then(code => {
      const actual = code.map(id => id.trim())
      const expected = [...actual].sort((a, b) => a.localeCompare(b))

      if (order === 'desc') {
        expected.reverse()
      }

      console.log('Order type:', order)
      console.log('Actual order:', actual)
      console.log('Expected order:', expected)

      // Log mismatches
      actual.forEach((name, index) => {
        if (name !== expected[index]) {
          console.log(`Mismatch at index ${index}: "${name}" vs "${expected[index]}"`)
        }
      })

      expect(actual, `Code IDs should be sorted in ${order}ending order`).to.deep.equal(expected)
    })
  }

  enterSearchText(search: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
    ]).type(search)
  }

  enterSearchWithRecentlyCreatedContract() {
    return cy.readFile('cypress/fixtures/runtime/contract.json').then(contract => {
      const searchValue = contract.contractName

      cy.getFromSelectors([
        [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
      ]).type(searchValue)
    })
  }

  verifyCount() {
    cy.get('span.text-sm').should('be.visible')
  }

  verifyPayerNameLogo(text: string) {
    cy.get('[col-id="payerName"] [data-testid="avatar--fallback"]')
      .first()
      .should('be.visible')
      .and('contains.text', text)
  }

  verifyCPTName(text: string) {
    cy.get('[role="gridcell"][col-id="codeType"] [data-testid="tag--label"] span > span')
      .should('be.visible')
      .and('contains.text', text)
  }

  verifyCode(code: string) {
    cy.get('[role="gridcell"][col-id="code"] span').should('be.visible').and('contains.text', code)
  }

  verifyPlan(plan: string) {
    cy.get('.ag-center-cols-viewport').scrollTo(200, 0)
    cy.get('[role="gridcell"][col-id="plan"] span').should('be.visible').and('contains.text', plan)
  }

  verifyDesc(desc: string) {
    cy.wait(500)
    cy.get('[role="gridcell"][col-id="description"] span')
      .first()
      .scrollIntoView()
      .should('be.visible')
      .and('contains.text', desc)
  }

  verifyMethodology(method: string) {
    cy.wait(1500)
    cy.get('[role="gridcell"][col-id="description"] span').first().scrollIntoView()
    cy.get('[role="gridcell"][col-id="methodology"] span')
      .first()
      .scrollIntoView()
      .should('be.visible')
      .and('contains.text', method)
  }

  verifyContract() {
    return cy.readFile('cypress/fixtures/runtime/contract.json').then(contract => {
      const searchValue = contract.contractName

      cy.get('.ag-center-cols-viewport').scrollTo(1200, 0)
      cy.get('P[data-testid="contract-name-cell"]')
        .should('be.visible')
        .and('contains.text', searchValue)
    })
  }

  verifySetting(setting: string) {
    cy.wait(2000)
    cy.get('.ag-center-cols-viewport').scrollTo(1380, 0)
    cy.get('[role="gridcell"][col-id="setting"] span')
      .first()
      .scrollIntoView()
      .should('be.visible')
      .and('contains.text', setting)
  }

  verifyPayerNote(payerNote: string) {
    cy.wait(500)
    cy.get('.ag-center-cols-viewport').scrollTo('right')
    cy.get('[role="gridcell"][col-id="additionalPayerNotes"] span')
      .first()
      .scrollIntoView()
      .should('be.visible')
      .and('contains.text', payerNote)
  }

  verifyModifier(modifiers: string) {
    cy.wait(1500)
    cy.get('.ag-center-cols-viewport').scrollTo('right')
    cy.get('[role="gridcell"][col-id="modifiers"] span')
      .first()
      .scrollIntoView()
      .should('be.visible')
      .and('contains.text', modifiers)
  }

  applyPayerFilter(payer: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'payerName')
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(payer)
    cy.getFromSelectors([
      [TestSelectors.webapp.DataGridSelectors.filters.payerOption.containerKey, payer],
      TestSelectors.components.TypographySelectors.paragraph.root
    ]).click()
    cy.get('body').click(0, 0)
  }

  applyContractFilter() {
    return cy.readFile('cypress/fixtures/runtime/contract.json').then(contract => {
      const contractValue = contract.contractName
      cy.wait(2000)
      cy.get('[data-testid="filter-popover--trigger"]').click()
      cy.wait(2000)
      cy.getFromSelectors([
        [TestSelectors.components.PickerSelectors.button, 'contractName']
      ]).click()
      cy.wait(3000)
      cy.getFromSelectors([
        TestSelectors.components.PickerSelectors.dialog,
        TestSelectors.components.InputSelectors.input
      ]).type(contractValue)
      cy.wait(1000)
      cy.getFromSelectors([TestSelectors.components.CheckboxSelectors.input]).click()
      cy.get('body').click(0, 0)
    })
  }

  applyCodeFilter(code: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'code')
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(code)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, code]]).click()
    cy.get('body').click(0, 0)
  }

  clearFilterIfVisible() {
    cy.wait(1500)
    clearAllFiltersIfEnabled(sharedDataGridFilterPopoverConfig)
  }

  applyCodeTypeFilter(codeType: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'codeType')
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(codeType)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, codeType]]).click()
    cy.get('body').click(0, 0)
  }

  applyPlanFilter(plan: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'plan')
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(plan)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, plan]]).click()
    cy.get('body').click(0, 0)
  }

  clickOnPlusIcon() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
  }

  applyMethodologyFilter(methodology: string) {
    cy.wait(1000)
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'methodology')
    cy.wait(3000)
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(methodology)
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.gridlistitem, methodology]
    ]).click()
    cy.get('body').click(0, 0)
  }

  clickOnClearFilterButton() {
    clearAllFiltersIfEnabled(sharedDataGridFilterPopoverConfig)
  }

  verifyClearFilterButtonNotVisible() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
    cy.getFromSelectors([TestSelectors.components.FilterPopoverSelectors.clearAllButton])
      .should('be.visible')
      .shouldBeDisabled()
    closeFilterPopover()
  }

  clickOnEstimatedAmountIfNotChecked() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
  }

  verifyFilterOptionVisible(expectedFilters: string[]) {
    cy.wait(1000)
    expectedFilters.forEach(filter => {
      cy.get('[data-testid="select--listbox"] [data-testid="listbox--item"]')
        .contains(filter)
        .should('be.visible')
    })
    cy.get('body').click(0, 0)
  }

  clickOnEstimatedAmountFilter() {
    openSelectFilter(sharedDataGridFilterPopoverConfig, 'estimatedAmount')
  }

  clickOnContractedRateIfNotChecked() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
  }

  clickOnContractedRateFilter() {
    openSelectFilter(sharedDataGridFilterPopoverConfig, 'contractedRate')
  }

  clickOnMinimumChargeIfNotChecked() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
  }

  clickOnMinimumChargesFilter() {
    openSelectFilterAfterScroll(sharedDataGridFilterPopoverConfig, 'minimumCharge')
  }

  clickOnMaximumChargeIfNotChecked() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
  }

  clickOnMaximumChargesFilter() {
    openSelectFilterAfterScroll(sharedDataGridFilterPopoverConfig, 'maximumCharge')
  }

  clickOnGrossChargeIfNotChecked() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
  }

  clickOnGrossChargesFilter() {
    openSelectFilter(sharedDataGridFilterPopoverConfig, 'grossCharge')
  }

  clickOnDiscountCashIfNotChecked() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
  }

  clickOnDiscountCashFilter() {
    openSelectFilterAfterScroll(sharedDataGridFilterPopoverConfig, 'discountedCash')
  }

  clickOnStandardChargesIfNotChecked() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
  }

  clickOnStandardChargesFilter() {
    openSelectFilterAfterScroll(sharedDataGridFilterPopoverConfig, 'standardChargePercentage')
  }

  verifyDeletedContractNotPresentInList() {
    return cy.readFile('cypress/fixtures/runtime/contract.json').then(contract => {
      const contractValue = contract.contractName
      cy.get('[data-testid="filter-popover--trigger"]').click()
      cy.getFromSelectors([
        [TestSelectors.components.PickerSelectors.button, 'contractName']
      ]).click()
      cy.getFromSelectors([
        TestSelectors.components.PickerSelectors.dialog,
        TestSelectors.components.InputSelectors.input
      ]).type(contractValue)
      cy.wait(1000)
      cy.get('[data-testid="basic-picker--no-results"]').should('be.visible')
    })
  }

  dragAndDropCodeTypeColumn() {
    dragAndDropColumns(
      '[role="columnheader"][col-id="codeType"]',
      '[role="columnheader"][col-id="payerName"]'
    )
  }

  validateAllStandardChargesHeaderColumnOrder() {
    validateOrderByIndex(
      '[role="columnheader"][col-id="codeType"]',
      '[role="columnheader"][col-id="payerName"]',
      ['Code Type', 'Payer']
    )
  }

  verifyPinEstimatedColumn() {
    validateOrderByIndex(
      '[role="columnheader"][col-id="contractedRate"]',
      '[role="columnheader"][col-id="estimatedAmount"]',
      ['Contracted Rate', 'Estimated Amount']
    )
  }

  verifyPinPlanColumn() {
    validateOrderByIndex(
      '[role="columnheader"][col-id="estimatedAmount"]',
      '[role="columnheader"][col-id="plan"]',
      ['Estimated Amount', 'Plan']
    )
  }

  clickPayerColumnCheckbox() {
    cy.get('[aria-label="Payer Column"]').click()
  }
}

export default AllStandardPage
