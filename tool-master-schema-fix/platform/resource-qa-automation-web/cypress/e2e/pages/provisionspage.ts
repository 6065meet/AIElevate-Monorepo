import { TestSelectors } from '@/library-common-resources/testing'
import APIHelper from '../utils/apihelper'
import {
  ensureFilterPopoverOpen,
  openPickerFilter,
  sharedDataGridFilterPopoverConfig
} from '../utils/filterpopoverhelper'

const apiHelper = new APIHelper()

class ProvisionsPage {
  private buildId = Cypress.expose('build_id')

  clickCreateProvisionFinish() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'provision-drawer--save-button']
    ]).click()
  }

  enterProvisionName(provision: string) {
    const provisionName = `${provision}_build${this.buildId}`
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'provision-drawer--description-field']
    ])
      .should('be.visible')
      .clear()
      .type(provisionName)

    cy.writeFile('cypress/fixtures/runtime/provision.json', {
      getProvision: provisionName
    }).then(() => {
      try {
        apiHelper.logToPipeline(`Created provision name: ${provisionName}`)
      } catch (_error) {}
    })
  }

  enterSpaceProvisionName(text: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'provision-drawer--description-field']
    ])
      .should('be.visible')
      .clear()
      .type(text)
  }

  selectPlanForProvision(plan: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'provision-drawer--plan-select']
    ])
      .should('be.visible')
      .click()

    cy.getFromSelectors([[TestSelectors.components.ListBoxSelectors.item, plan]]).click()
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

  applyPlanFilterForProvision(plan: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'plan')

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
    cy.get('[role="gridcell"][col-id="plan"] span').should('be.visible').and('contains.text', plan)
  }

  applyProvisionFilterForProvisions(provision: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'description')
    cy.get('[role="dialog"] [data-testid="textfield--input"]').click().type(provision)
    cy.wait(200)
    cy.get('[data-testid="basic-picker--gridlistitem"] [data-testid="checkbox--input"]').click()
    cy.get('body').click(0, 0)
  }

  clickOnProvisionsIfNotChecked() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
  }

  verifyProvisions(provision: string) {
    cy.get('[role="gridcell"][col-id="description"] span')
      .should('be.visible')
      .and('contains.text', provision)
  }

  verifyPlanFilterOptions(expectedPlanFilters: string[]) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'plan')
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
    cy.wait(500)
    cy.get('[role="status"] p:nth-child(1)').should('be.visible').and('have.text', message)
  }

  clickProvision() {
    return cy.readFile('cypress/fixtures/runtime/provision.json').then(provision => {
      const provisionName = provision.getProvision
      cy.get(`[role="gridcell"][col-id="description"] span:contains(${provisionName})`)
        .should('be.visible')
        .first()
        .click()
    })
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

  verifyCancelButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'provision-drawer--cancel-button']
    ]).should('be.visible')
  }

  clickSaveChanges() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'provision-drawer--save-button']
    ]).click()
  }

  clickCancelFromEditDrawer() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'provision-drawer--cancel-button']
    ]).click()
  }

  verifyEditDrawerClose() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'provision-drawer--cancel-button']
    ]).should('not.exist')
  }

  verifyDialogMessage(message: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.paragraph.root,
        'unsaved-changes-dialog-message'
      ]
    ])
      .should('be.visible')
      .and('have.text', message)
  }

  verifyProvisionTextboxDisplayed() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'provision-drawer--description-field']
    ]).should('be.visible')
  }

  verifyDeleteDialogSubtitleMessage(message: string) {
    cy.get('[data-testid-key="delete-confirmation-modal"] p')
      .should('be.visible')
      .and('have.text', message)
  }

  clickOnCreateProvisionRequestBlock() {
    cy.intercept('**/api/true-pay/provisions', {
      statusCode: 500,
      body: {}
    })

    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'provision-drawer--save-button']
    ]).click()
  }

  clickSaveChangesAfterRequestBlock() {
    cy.intercept('**/api/true-pay/provisions/**', {
      statusCode: 500,
      body: {}
    })

    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'provision-drawer--save-button']
    ]).click()
  }

  clickDeleteAfterRequestBlock() {
    cy.intercept('**/api/true-pay/provisions/**', {
      statusCode: 500,
      body: {}
    })

    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-confirmation-modal-confirm-button'
      ]
    ]).click()
  }

  verifyCreateProvisionErrorMessage(message: string) {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.errorMessage]).should(
      'have.text',
      message
    )
  }
}

export default ProvisionsPage
