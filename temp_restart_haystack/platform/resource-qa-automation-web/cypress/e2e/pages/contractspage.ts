import { TestSelectors } from '@/library-common-resources/testing'
import { DataTable } from '@badeball/cypress-cucumber-preprocessor'

class ContractsPage {
  clickOnContractsTab() {
    cy.wait(3000)
    cy.getFromSelectors([
      [
        TestSelectors.components.TabsSelectors.tab,
        TestSelectors.pages.TruePayRouteSelectors.tabs.contractsTabKey
      ]
    ])
      .should('be.visible')
      .click()
  }

  verifyColumns(expectedColumns: string[]) {
    expectedColumns.slice(0, expectedColumns.length - 1).forEach(filter => {
      cy.get('span[data-ref="eText"]').contains(filter).should('be.visible')
    })
  }

  applyPayerFilter(payer: string) {
    cy.wait(2000)
    cy.get('button[data-size="sm"][data-testid="basic-picker--button"]')
      .first()
      .should('be.visible')
      .click()
    cy.get('[role="dialog"] [data-testid="textfield--input"]').type(payer)
    cy.wait(200)
    cy.get('[role="dialog"] p[data-testid="paragraph--root"]').first().click()
    cy.get('body').click(0, 0)
  }

  verifyPayerInList(payer: string) {
    cy.get('p[data-testid="paragraph--root"]').should('be.visible').and('have.text', payer)
  }

  verifyPayerNotInList(payer: string) {
    cy.get('p[data-testid="paragraph--root"]').should('be.visible').and('have.not.text', payer)
  }

  enterContractNameInSearch(contractName: string) {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Search...']])
      .click()
      .type(contractName)
  }

  verifyContractInList(contractName: string) {
    cy.get('[role="gridcell"][col-id="contractName"] span')
      .should('be.visible')
      .and('contains.text', contractName)
  }

  clickOnFilterClearIcon() {
    cy.get('body').then($body => {
      const el = $body.find('[data-testid="basic-picker--clear-button"]')
      if (el.length) {
        cy.wrap(el).click()
      }
    })
  }

  clickOnContractName() {
    cy.wait(500)
    cy.get('[role="gridcell"][col-id="contractName"]').should('be.visible').click()
  }

  verifyMethodologyIcon() {
    cy.get('[role="gridcell"][col-id="methodologyIcon"]').should('be.visible')
  }

  verifyGridTreeOpen() {
    cy.get('body').then($body => {
      if ($body.find('[role="treeitem"]').length === 0) {
        this.clickColumnFromGrid()
      }
    })
  }

  verifyContractsStandandardChargesColumns(expectedColumns: string[]) {
    this.verifyGridTreeOpen()

    expectedColumns.forEach(column => {
      cy.contains('[role="treeitem"]', column, { timeout: 10000 }).then($el => {
        cy.wrap($el)
          .scrollIntoView({ offset: { top: -100, left: -100 } })
          .should('be.visible')
      })
    })
  }

  clickColumnFromGrid() {
    cy.wait(2000)
    cy.get('[data-ref="eToggleButton"]').should('be.visible').click()
  }

  verifyCodeTypeDisable() {
    this.verifyGridTreeOpen()
    cy.get('[role="treeitem"] [data-ref="eInput"]').first().should('be.disabled')
  }

  getCodeTypeColumnData(): Cypress.Chainable<string[]> {
    return cy
      .get('[role="rowgroup"] [data-testid="tag--container"] span:nth-child(2)')
      .then($cells => {
        return [...$cells].map(cell => cell.textContent?.trim() || '')
      })
  }

  verifySortCodeType(order: 'asc' | 'desc') {
    cy.wait(1000) // Added static wait for complete the sorting
    cy.scrollTo('bottom', { duration: 1000, ensureScrollable: false })
    this.getCodeTypeColumnData().then(codeType => {
      const actual = codeType.map(id => id.trim())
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

      expect(actual, `Code type should be sorted in ${order}ending order`).to.deep.equal(expected)
    })
  }

  verifyContractPageOpen(title: string) {
    cy.getFromSelectors([TestSelectors.components.TypographySelectors.pageTitle.root])
      .should('be.visible')
      .and('contain.text', title)
  }

  verifyOptionsInOpenContract(expectedColumns: string[]) {
    expectedColumns.forEach(columns => {
      cy.get('div[data-testid="tabs--tab"]').contains(columns).should('be.visible')
    })
  }

  clickOnModifiers() {
    cy.getFromSelectors([
      [TestSelectors.components.TabsSelectors.tab, 'contract-details-route--modifiers-tab']
    ])
      .should('be.visible')
      .click()
  }

  verifyAddModifiersButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'contract-modifiers-route--create-button'
      ]
    ]).should('be.visible')
  }

  verifyAddFilterButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'Add Filter']
    ]).should('be.visible')
  }

  verifyColumnButton() {
    cy.get('[data-ref="eToggleButton"]').should('be.visible')
  }

  enterModifierInSearch(modifier: string) {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Search modifiers']])
      .click()
      .type(modifier)
  }

  clickProvisions() {
    cy.getFromSelectors([
      [
        TestSelectors.components.TabsSelectors.tab,
        'contract-details-route--contract-provisions-tab'
      ]
    ]).click()
  }

  verifyEmptyModifierSearchTextBox() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'Search modifiers']
    ]).should('be.empty')
  }

  clickProvisionsTabFromContract() {
    cy.getFromSelectors([
      [
        TestSelectors.components.TabsSelectors.tab,
        'contract-details-route--contract-provisions-tab'
      ]
    ])
      .should('be.visible')
      .click()
  }

  applyPlanFilterForProvision(plan: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'plan']])
      .should('be.visible')
      .click()

    cy.get('[role="dialog"] [data-testid="textfield--input"]').click().type(plan)

    cy.wait(200)

    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, plan]]).then(
      $el => {
        const isSelected = $el.attr('data-selected') === 'true'
        if (!isSelected) {
          cy.wrap($el).click()
        }
      }
    )
    cy.get('body').click(0, 0)
  }

  verifyPlanInProvisions(plan: string) {
    cy.get('[role="gridcell"][col-id="plan"] span').should('be.visible').and('have.text', plan)
  }

  applyProvisionFilterForProvisions(provision: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'description']])
      .should('be.visible')
      .click()
    cy.get('[role="dialog"] [data-testid="textfield--input"]').click().type(provision)
    cy.wait(200)
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.gridlistitem, provision],
      TestSelectors.components.CheckboxSelectors.input
    ]).click()
    cy.get('body').click(0, 0)
  }

  clickOnProvisionsIfNotChecked() {
    cy.getFromSelectors([
      [TestSelectors.components.FilterToggleCheckboxSelectors.checkbox, 'provision'],
      TestSelectors.components.CheckboxSelectors.labelContainer,
      TestSelectors.components.CheckboxSelectors.input
    ]).then($el => {
      if ($el.attr('data-selected') !== 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
    cy.get('body').click(0, 0)
  }

  verifyProvisions(provision: string) {
    cy.get('[role="gridcell"][col-id="description"] span')
      .should('be.visible')
      .and('contains.text', provision)
  }

  verifyPlanFilterOptions(expectedPlanFilters: string[]) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'plan']])
      .should('be.visible')
      .click()
    cy.wait(500)
    expectedPlanFilters.forEach(filter => {
      cy.get('[data-testid="basic-picker--gridlistitem"] span.contents').contains(filter)
    })
  }

  enterSearchInProvision(search: string) {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Search provisions']])
      .click()
      .clear()
      .type(search)
  }

  verifyProvisionError(message: string) {
    cy.get('[role="status"] p:nth-child(1)').should('be.visible').and('have.text', message)
  }

  clickCreateProvision() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'contract-provisions-route--create-button'
      ]
    ])
      .should('be.visible')
      .click()
  }

  clickProvision(provision: string) {
    cy.get(`[role="gridcell"][col-id="description"] span:contains(${provision})`)
      .should('be.visible')
      .click()
  }

  getProvisionColumnData(): Cypress.Chainable<string[]> {
    return cy.get('[role="gridcell"][col-id="description"] span').then($cells => {
      return [...$cells].map(cell => cell.textContent?.trim() || '')
    })
  }

  verifySortProvisions(order: 'asc' | 'desc') {
    cy.wait(1000) // Added static wait for complete the sorting
    cy.scrollTo('bottom', { duration: 1000, ensureScrollable: false })
    this.getProvisionColumnData().then(codeType => {
      const actual = codeType.map(id => id.trim())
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

      expect(actual, `Code type should be sorted in ${order}ending order`).to.deep.equal(expected)
    })
  }

  getPlanColumnData(): Cypress.Chainable<string[]> {
    return cy.get('[role="gridcell"][col-id="plan"] span').then($cells => {
      return [...$cells].map(cell => cell.textContent?.trim() || '')
    })
  }

  verifySortPlan(order: 'asc' | 'desc') {
    cy.wait(1000) // Added static wait for complete the sorting
    cy.scrollTo('bottom', { duration: 1000, ensureScrollable: false })
    this.getPlanColumnData().then(codeType => {
      const actual = codeType.map(id => id.trim())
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

      expect(actual, `Code type should be sorted in ${order}ending order`).to.deep.equal(expected)
    })
  }

  clickOnPlanColumnHeader() {
    cy.get('[role="columnheader"][col-id="plan"]').should('be.visible')
    cy.wait(200) // allow AG Grid to render indicators
    cy.get('[role="columnheader"][col-id="plan"]').then($col => {
      if ($col.find('span[data-ref="eSortAsc"]:visible').length === 0) {
        cy.wrap($col).click()
      }
    })
  }
}

export default ContractsPage
