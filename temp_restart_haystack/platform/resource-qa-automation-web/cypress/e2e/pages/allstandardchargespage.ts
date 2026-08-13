import { TestSelectors } from '@/library-common-resources/testing'

class AllStandardPage {
  clickOnTruePay() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'side-menu-true-pay']
    ]).click()
  }

  clickOnCodeColumn() {
    cy.get('[role="columnheader"][col-id="code"]').click()
  }

  clickOnPayerColumnSortIndicator() {
    cy.get('[role="columnheader"][col-id="payerName"]').click()
  }

  clickOnCodeColumnTwice() {
    this.clickOnCodeColumn()
    cy.wait(500)

    this.clickOnCodeColumn()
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

  verifySortingResetForCodeColumn() {
    this.getCodeColumnData().then(originalClaimIds => {
      const originalOrder = originalClaimIds.map(id => id.trim())

      // Now perform your sorting operations and reset
      this.clickOnCodeColumn()
      cy.wait(500)

      this.clickOnCodeColumn()
      cy.wait(500)

      this.clickOnCodeColumn()
      cy.wait(500)

      this.clickOnPayerColumnSortIndicator()

      // After reset, verify it matches the original
      cy.wait(4000)

      this.getCodeColumnData().then(resetClaimIds => {
        const resetOrder = resetClaimIds.map(id => id.trim())

        cy.log('Original order:', originalOrder)
        cy.log('Order after reset:', resetOrder)

        resetOrder.forEach((name, index) => {
          if (name !== originalOrder[index]) {
            cy.log(`Reset mismatch at index ${index}: "${name}" vs "${originalOrder[index]}"`)
          }
        })

        expect(resetOrder, 'Code IDs should return to original order after reset').to.deep.equal(
          originalOrder
        )
      })
    })
  }

  enterSearchText(search: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'Search standard charges']
    ]).type(search)
  }

  verifyCount() {
    cy.get('span.text-sm').should('be.visible')
  }

  verifyPayerNameLogo() {
    cy.get('[role="columnheader"][col-id="payerName"]').should('be.visible')
  }

  verifyCPTName(text: string) {
    cy.getFromSelectors([
      TestSelectors.components.TagSelectors.group.container,
      TestSelectors.components.TagSelectors.container
    ])
      .should('be.visible')
      .and('have.attr', 'aria-label', text)
  }

  verifyCode(code: string) {
    cy.get('[role="gridcell"][col-id="code"] span').should('be.visible').and('contains.text', code)
  }

  verifyPlan(plan: string) {
    cy.get('[role="gridcell"][col-id="plan"] span').should('be.visible').and('contains.text', plan)
  }

  verifyDesc(desc: string) {
    cy.get('[role="gridcell"][col-id="description"] span')
      .first()
      .scrollIntoView()
      .should('be.visible')
      .and('contains.text', desc)
  }

  verifyMethodology(method: string) {
    cy.get('[role="gridcell"][col-id="description"] span').first().scrollIntoView()
    cy.get('[role="gridcell"][col-id="methodology"] span')
      .first()
      .scrollIntoView()
      .should('be.visible')
      .and('contains.text', method)
  }

  verifyContract(contract: string) {
    cy.get('.ag-center-cols-viewport').scrollTo(1200, 0)
    cy.get('P[data-testid="contract-name-cell"]')
      .should('be.visible')
      .and('contains.text', contract)
  }

  verifySetting(setting: string) {
    cy.get('.ag-center-cols-viewport').scrollTo(1100, 0)
    cy.get('[role="gridcell"][col-id="setting"] span')
      .first()
      .scrollIntoView()
      .should('be.visible')
      .and('contains.text', setting)
  }

  verifyPayerNote(payerNote: string) {
    cy.get('.ag-center-cols-viewport').scrollTo('right')
    cy.get('[role="gridcell"][col-id="additionalPayerNotes"] span')
      .first()
      .scrollIntoView()
      .should('be.visible')
      .and('contains.text', payerNote)
  }

  verifyModifier(modifiers: string) {
    cy.get('.ag-center-cols-viewport').scrollTo('right')
    cy.get('[role="gridcell"][col-id="modifiers"] span')
      .first()
      .scrollIntoView()
      .should('be.visible')
      .and('contains.text', modifiers)
  }

  applyPayerFilter(payer: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'payerName']])
      .should('be.visible')
      .click()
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

  applyContractFilter(contract: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'contractId']])
      .should('be.visible')
      .click()
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(contract)
    cy.wait(1000)
    cy.getFromSelectors([TestSelectors.components.CheckboxSelectors.input]).click()
    cy.get('body').click(0, 0)
  }

  applyCodeFilter(code: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'code']])
      .should('be.visible')
      .click()
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(code)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, code]]).click()
    cy.get('body').click(0, 0)
  }

  clearFilterIfVisible() {
    cy.wait(1500)
    cy.get('body').then($body => {
      const clearBtn = $body.find('[data-testid-key="Clear all filters"]')

      if (clearBtn.length > 0) {
        cy.getFromSelectors([
          [TestSelectors.components.ButtonSelectors.container, 'Clear all filters']
        ]).click()
      }
    })
  }

  applyCodeTypeFilter(codeType: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'codeType']])
      .should('be.visible')
      .click()
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(codeType)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, codeType]]).click()
    cy.get('body').click(0, 0)
  }

  applyPlanFilter(plan: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'plan']])
      .should('be.visible')
      .click()
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(plan)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, plan]]).click()
    cy.get('body').click(0, 0)
  }

  clickOnMethodologyIfNotChecked() {
    cy.getFromSelectors([
      [TestSelectors.components.FilterToggleCheckboxSelectors.checkbox, 'methodology'],
      TestSelectors.components.CheckboxSelectors.labelContainer,
      TestSelectors.components.CheckboxSelectors.input
    ]).then($el => {
      if ($el.attr('data-selected') !== 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
    cy.get('body').click(0, 0)
  }

  clickOnPlusIcon() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'Add Filter']
    ]).click()
  }

  applyMethodologyFilter(methodology: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'methodology']])
      .should('be.visible')
      .click()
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
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'Clear all filters']])
      .should('be.visible')
      .click()
  }

  verifyClearFilterButtonNotVisible() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'Clear all filters']
    ]).should('not.exist')
  }

  clickOnEstimatedAmountIfNotChecked() {
    cy.getFromSelectors([
      [TestSelectors.components.FilterToggleCheckboxSelectors.checkbox, 'estimated-amount'],
      TestSelectors.components.CheckboxSelectors.labelContainer,
      TestSelectors.components.CheckboxSelectors.input
    ]).then($el => {
      if ($el.attr('data-selected') !== 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
    cy.get('body').click(0, 0)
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
    cy.getFromSelectors([[TestSelectors.components.SelectSelectors.trigger, 'estimatedAmount']])
      .should('be.visible')
      .click()
  }

  clickOnContractedRateIfNotChecked() {
    cy.getFromSelectors([
      [TestSelectors.components.FilterToggleCheckboxSelectors.checkbox, 'contracted-rate'],
      TestSelectors.components.CheckboxSelectors.labelContainer,
      TestSelectors.components.CheckboxSelectors.input
    ]).then($el => {
      if ($el.attr('data-selected') !== 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
    cy.get('body').click(0, 0)
  }

  clickOnContractedRateFilter() {
    cy.getFromSelectors([[TestSelectors.components.SelectSelectors.trigger, 'contractedRate']])
      .should('be.visible')
      .click()
  }

  clickOnMinimumChargeIfNotChecked() {
    cy.getFromSelectors([
      [TestSelectors.components.FilterToggleCheckboxSelectors.checkbox, 'minimum-charge'],
      TestSelectors.components.CheckboxSelectors.labelContainer,
      TestSelectors.components.CheckboxSelectors.input
    ]).then($el => {
      if ($el.attr('data-selected') !== 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
    cy.get('body').click(0, 0)
  }

  clickOnMinimumChargesFilter() {
    cy.getFromSelectors([[TestSelectors.components.SelectSelectors.trigger, 'minimumCharge']])
      .should('be.visible')
      .click()
  }

  clickOnMaximumChargeIfNotChecked() {
    cy.getFromSelectors([
      [TestSelectors.components.FilterToggleCheckboxSelectors.checkbox, 'maximum-charge'],
      TestSelectors.components.CheckboxSelectors.labelContainer,
      TestSelectors.components.CheckboxSelectors.input
    ]).then($el => {
      if ($el.attr('data-selected') !== 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
    cy.get('body').click(0, 0)
  }

  clickOnMaximumChargesFilter() {
    cy.getFromSelectors([[TestSelectors.components.SelectSelectors.trigger, 'maximumCharge']])
      .should('be.visible')
      .click()
  }

  clickOnGrossChargeIfNotChecked() {
    cy.getFromSelectors([
      [TestSelectors.components.FilterToggleCheckboxSelectors.checkbox, 'gross-charge'],
      TestSelectors.components.CheckboxSelectors.labelContainer,
      TestSelectors.components.CheckboxSelectors.input
    ]).then($el => {
      if ($el.attr('data-selected') !== 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
    cy.get('body').click(0, 0)
  }

  clickOnGrossChargesFilter() {
    cy.getFromSelectors([[TestSelectors.components.SelectSelectors.trigger, 'grossCharge']])
      .should('be.visible')
      .click()
  }

  clickOnDiscountCashIfNotChecked() {
    cy.getFromSelectors([
      [TestSelectors.components.FilterToggleCheckboxSelectors.checkbox, 'discounted-cash'],
      TestSelectors.components.CheckboxSelectors.labelContainer,
      TestSelectors.components.CheckboxSelectors.input
    ]).then($el => {
      if ($el.attr('data-selected') !== 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
    cy.get('body').click(0, 0)
  }

  clickOnDiscountCashFilter() {
    cy.getFromSelectors([[TestSelectors.components.SelectSelectors.trigger, 'discountedCash']])
      .should('be.visible')
      .click()
  }

  clickOnStandardChargesIfNotChecked() {
    cy.getFromSelectors([
      [TestSelectors.components.FilterToggleCheckboxSelectors.checkbox, 'standard-charge-%'],
      TestSelectors.components.CheckboxSelectors.labelContainer,
      TestSelectors.components.CheckboxSelectors.input
    ]).then($el => {
      if ($el.attr('data-selected') !== 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
    cy.get('body').click(0, 0)
  }

  clickOnStandardChargesFilter() {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'standardChargePercentage']
    ])
      .should('be.visible')
      .click()
  }
}

export default AllStandardPage
