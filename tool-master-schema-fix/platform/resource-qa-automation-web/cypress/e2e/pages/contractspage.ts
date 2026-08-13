import { TestSelectors } from '@/library-common-resources/testing'
import {
  getDayBeforeYesterdayAriaLabel,
  getTomorrowAriaLabel,
  getYesterdayAriaLabel,
  getTodayAriaLabel
} from '../utils/dateUtils'
import { dragAndDropColumns, validateOrderByIndex } from '../utils/commonhelper'
import EhrConnectionPage from './ehrconnectionautomationpage'
import APIHelper from '../utils/apihelper'
import {
  ensureFilterPopoverOpen,
  openPickerFilter,
  sharedDataGridFilterPopoverConfig
} from '../utils/filterpopoverhelper'

const apiHelper = new APIHelper()
const ehrConnectionPage = new EhrConnectionPage()

class ContractsPage {
  private buildId = Cypress.expose('build_id')
  private url = Cypress.expose('APP_URL')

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

  verifyContractsTab() {
    cy.wait(3000)
    cy.getFromSelectors([
      [
        TestSelectors.components.TabsSelectors.tab,
        TestSelectors.pages.TruePayRouteSelectors.tabs.contractsTabKey
      ]
    ]).should('be.visible')
  }

  verifyColumns(expectedColumns: string[]) {
    expectedColumns.slice(0, expectedColumns.length - 1).forEach(filter => {
      cy.get('span[data-ref="eText"]').contains(filter).should('be.visible')
    })
  }

  applyPayerFilter(payer: string) {
    cy.wait(2000)
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'payerName')
    cy.get('[role="dialog"] [data-testid="textfield--input"]').type(payer)
    cy.wait(200)
    cy.get('[role="dialog"] p[data-testid="paragraph--root"]').first().click()
    cy.get('body').click(0, 0)
  }

  verifyPayerInList(payer: string) {
    cy.get('p[data-testid="paragraph--root"]').should('be.visible').and('contains.text', payer)
  }

  verifyPayerNotInList(payer: string) {
    cy.get('p[data-testid="paragraph--root"]').should('be.visible').and('have.not.text', payer)
  }

  enterContractNameInSearch(contractName: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
    ])
      .click()
      .type(contractName)
  }

  enterContractNameWithRecentlyCreatedInSearch() {
    return cy.readFile('cypress/fixtures/runtime/contract.json').then(contract => {
      const searchValue = contract.contractName
      cy.getFromSelectors([
        [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
      ])
        .click()
        .type(searchValue)
    })
  }

  verifyContractInList() {
    cy.wait(500)
    return cy.readFile('cypress/fixtures/runtime/contract.json').then(contract => {
      const searchValue = contract.contractName
      cy.get('[role="gridcell"][col-id="contractName"] span')
        .should('be.visible')
        .and('contains.text', searchValue)
    })
  }

  verifyContractInListWithName(contractName: string) {
    cy.wait(500)
    cy.get('[role="gridcell"][col-id="contractName"] span')
      .should('be.visible')
      .and('contains.text', contractName)
  }

  clickOnContractName() {
    cy.wait(700)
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

  verifyColumnsInRightSideGrid(expectedColumns: string[]) {
    this.verifyGridTreeOpen()

    cy.get('.ag-column-select-virtual-list-viewport').scrollTo('bottom')

    expectedColumns.forEach(column => {
      cy.contains('.ag-column-select-virtual-list-item', column, {
        timeout: 10000
      }).should('exist')
    })
  }

  clickColumnFromGrid() {
    cy.wait(3000)
    cy.get('[data-ref="eToggleButton"]').then($btn => {
      const expanded = $btn.attr('aria-expanded')

      if (expanded !== 'true') {
        cy.wrap($btn).click()
      }
    })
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

  verifyContractPageOpen() {
    return cy.readFile('cypress/fixtures/runtime/contract.json').then(contract => {
      const title = contract.contractName
      cy.getFromSelectors([TestSelectors.components.TypographySelectors.pageTitle.root])
        .should('be.visible')
        .and('contain.text', title)
    })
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
    cy.getFromSelectors([TestSelectors.components.FilterPopoverSelectors.trigger]).should(
      'be.visible'
    )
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

  clickCreateContract() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'contracts-route--create-button']
    ]).click()
  }

  enterContractName(contractName: string) {
    const getContractName = `${contractName} ${apiHelper.randomAlpha()}build${this.buildId}`
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'create-contract-route--contract-name-field']
    ])
      .click()
      .clear()
      .type(getContractName)

    cy.writeFile('cypress/fixtures/runtime/contract.json', {
      contractName: getContractName
    }).then(() => {
      try {
        apiHelper.logToPipeline(`Created contract name: ${contractName}`)
      } catch (_error) {}
    })
  }

  selectPayer(payer: string) {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'create-contract-route--payer-field']
    ]).click()

    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Select payer']])
      .click()
      .type(payer)

    cy.get(`[aria-label="${payer}"]`).should('be.visible').click()
    cy.get('body').click(0, 0)
  }

  selectOrganization() {
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string')
      cy.getFromSelectors([
        [
          TestSelectors.components.PickerSelectors.button,
          'create-contract-route--organization-field'
        ]
      ]).click()
      cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Select organizations']])
        .clear()
        .type(withTokenOrgName)
      cy.getFromSelectors([TestSelectors.components.CheckboxSelectors.input]).click()
      cy.get('body').click(0, 0)
    })
  }

  selectTodayFromEffectiveDate() {
    const ariaLabel = getTodayAriaLabel()
    cy.getFromSelectors([
      [
        TestSelectors.components.DatePickerSelectors.basicDatePicker.dateInput,
        'create-contract-route--effective-date-field'
      ]
    ])
      .click()
      .type(ariaLabel)
  }

  selectTomorrowEndDate() {
    const ariaLabel = getTomorrowAriaLabel()
    cy.getFromSelectors([
      [
        TestSelectors.components.DatePickerSelectors.basicDatePicker.dateInput,
        'create-contract-route--end-date-field'
      ]
    ])
      .click()
      .type(ariaLabel)
  }

  selectYesterdayEffectiveDate() {
    const ariaLabel = getDayBeforeYesterdayAriaLabel()

    cy.getFromSelectors([
      [
        TestSelectors.components.DatePickerSelectors.basicDatePicker.fieldGroup,
        'create-contract-route--effective-date-field'
      ]
    ]).type(ariaLabel)

    cy.get('body').click(0, 0)
  }

  selectYesterdayEndDate() {
    const ariaLabel = getYesterdayAriaLabel()
    cy.getFromSelectors([
      [
        TestSelectors.components.DatePickerSelectors.basicDatePicker.dateInput,
        'create-contract-route--end-date-field'
      ]
    ])
      .click()
      .type(ariaLabel)
  }

  uploadStandardCharges() {
    cy.get('input[type="file"]').selectFile('cypress/fixtures/runtime/contract.csv', {
      force: true
    })
  }

  clickCompleteCreateContract() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'create-contract-route--upload-button']
    ]).click()
  }

  clickGoToContractButton() {
    cy.wait(3500) // wait until upload process complete
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'create-contract-route--uploading-modal-go-to-contract-button'
      ]
    ])
      .should('be.visible')
      .click()
  }

  clickActiveContractButton() {
    cy.getFromSelectors(
      [
        [
          TestSelectors.components.ButtonSelectors.container,
          'contract-details-route--activate-button'
        ]
      ],
      { timeout: 360000 }
    )
      .should('be.visible')
      .click()
  }

  clickConfrimAndActiveNewContract() {
    cy.getFromSelectors([
      [
        TestSelectors.components.DialogSelectors.confirmDialog.confirmButton,
        'contract-details-route--activate-confirm-button'
      ]
    ])
      .should('be.visible')
      .click()
  }

  verifyCreateContractTitle(title: string) {
    cy.getFromSelectors([
      [TestSelectors.components.TypographySelectors.pageTitle.root, 'create-contract-route--title']
    ])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyCreateContractDesc(description: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.PageInstructionsSelectors.container,
        'create-contract-route--description'
      ]
    ])
      .should('be.visible')
      .and('have.text', description)
  }

  verifyBreadcrumb(expectedItems: string[]) {
    cy.wait(500)
    cy.get('ol[aria-label="Breadcrumbs"]:visible')
      .first()
      .within(() => {
        cy.get('a[data-testid="breadcrumbs--link"], span[data-testid="breadcrumbs--page"]')
          .filter(':visible')
          .then($els => {
            const actualTexts = [...$els].map(el => el.textContent?.trim()).filter(Boolean)

            cy.log('Breadcrumb actual:', actualTexts)

            expect(actualTexts).to.deep.equal(expectedItems)
          })
      })
  }

  verifyHeaderSection(header: string) {
    cy.get('h2[data-testid="heading--root"]').should('contains.text', header)
  }

  verifyContractFieldValidationMessage(message: string) {
    cy.get(
      '[data-testid-key="create-contract-route--contract-name-field"] [data-testid="textfield--error-message"]'
    ).should('have.text', message)
  }

  verifyPayerFieldValidationMessage(message: string) {
    cy.get(
      '[data-testid-key="create-contract-route--payer-field"] [data-testid="field--error"]'
    ).should('have.text', message)
  }

  verifyOrgnizationFieldValidationMessage(message: string) {
    cy.get(
      '[data-testid-key="create-contract-route--organization-field"] [data-testid="field--error"]'
    ).should('have.text', message)
  }

  verifyEffectiveDateFieldValidationMessage(message: string) {
    cy.get(
      '[data-testid-key="create-contract-route--effective-date-field"] [data-testid="date-picker--basic-error-message"]'
    ).should('have.text', message)
  }

  verifyEndDateFieldValidationMessage(message: string) {
    cy.get(
      '[data-testid-key="create-contract-route--end-date-field"] [data-testid="date-picker--basic-error-message"]'
    ).should('have.text', message)
  }

  enterPayerInPayerSearch(payer: string) {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'create-contract-route--payer-field']
    ]).click()

    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Select payer']])
      .click()
      .type(payer)
  }

  verifyPayerInSearchSuggestion(payer: string) {
    cy.get(`[aria-label="${payer}"]`).should('be.visible').and('have.length', 1)
    cy.get('body').click(0, 0)
  }

  verifyNoResultMessage(message: string) {
    cy.get('[data-testid="basic-picker--no-results"]').should('have.text', message)
  }

  verifyOrgnizationCount() {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'create-contract-route--organization-field']
    ]).click()

    cy.get('div[data-testid="basic-picker--gridlistitem"]')
      .its('length')
      .then(uiCount => {
        ehrConnectionPage.getTotalOrgCount().then(apiCount => {
          expect(uiCount).to.eq(apiCount)
        })
      })
  }

  clickCSVDownload() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'create-contract-route--download-template-button'
      ]
    ]).click()
  }

  clickCSVFailedDownload() {
    cy.intercept('**/api/true-pay/contracts/template**', {
      statusCode: 500,
      body: {}
    })

    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'create-contract-route--download-template-button'
      ]
    ]).click()
  }

  clickEffectiveDateCalendarIcon() {
    cy.getFromSelectors([
      [
        TestSelectors.components.DatePickerSelectors.basicDatePicker.calendarButton,
        'create-contract-route--effective-date-field'
      ]
    ]).click()
  }

  clickEndDateCalendarIcon() {
    cy.getFromSelectors([
      [
        TestSelectors.components.DatePickerSelectors.basicDatePicker.calendarButton,
        'create-contract-route--end-date-field'
      ]
    ]).click()
  }

  verifyOpenCalendar() {
    cy.get('div[data-testid="date-picker-content-popover"] [data-today="true"]').should(
      'be.visible'
    )
    cy.get('body').click(0, 0)
  }

  enterEffectiveDate(date: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.DatePickerSelectors.basicDatePicker.dateInput,
        'create-contract-route--effective-date-field'
      ]
    ])
      .click()
      .type(date)
  }

  enterEndDate(date: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.DatePickerSelectors.basicDatePicker.dateInput,
        'create-contract-route--end-date-field'
      ]
    ])
      .click()
      .type(date)
  }

  clickCancelButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'create-contract-route--cancel-button']
    ])
      .scrollIntoView()
      .should('be.visible')
      .click()
  }

  clickKabobMenu() {
    cy.wait(500)
    cy.openBasicMenuTrigger([[TestSelectors.components.MenuSelectors.basic.trigger, 'Actions']])
  }

  clickOptionFromKabobMenu(option: string) {
    cy.getFromSelectors([[TestSelectors.components.MenuSelectors.item, option]]).click()
  }

  enterDeactivateText(text: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'delete-confirmation-modal-confirm-text-field'
      ]
    ]).type(text)
  }

  clickDeactivatePopUpButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-confirmation-modal-confirm-button'
      ]
    ]).click()
  }

  verifyDisableDeactivateButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-confirmation-modal-confirm-button'
      ]
    ]).should('be.disabled')
  }

  verifyStatusInListPage(status: string) {
    cy.wait(2000)
    cy.get('.ag-center-cols-viewport').scrollTo(1100, 0)
    cy.getFromSelectors([
      [TestSelectors.components.TagSelectors.container, status.toLowerCase()]
    ]).should('be.visible')
  }

  clickCancelButtonFromDeactivatePopup() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-confirmation-modal-cancel-button'
      ]
    ]).click()
  }

  verifySearchInListPage() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
    ]).should('be.visible')
  }

  verifySearchInContractActivationPage() {
    cy.getFromSelectors(
      [[TestSelectors.components.InputSelectors.input, 'Search standard charges']],
      { timeout: 10000 }
    ).should('be.visible')
  }

  verifyActivateContractPopupLabel(label: string) {
    cy.getFromSelectors([TestSelectors.components.DialogSelectors.confirmDialog.title]).should(
      'have.text',
      label
    )
  }

  verifyActivateContractPopupSubHeader(label: string) {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.confirmDialog.description
    ]).should('contains.text', label)
  }

  verifyCancelButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.DialogSelectors.confirmDialog.cancelButton,
        'contract-details-route--activate-cancel-button'
      ]
    ]).should('be.visible')
  }

  clickCancelButtonFromPopup() {
    cy.getFromSelectors([
      [
        TestSelectors.components.DialogSelectors.confirmDialog.cancelButton,
        'contract-details-route--activate-cancel-button'
      ]
    ]).click()
  }

  verifyContractNotActivated(status: string) {
    cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, status]]).should(
      'be.visible'
    )
  }

  clickContractNameFromList() {
    cy.get('[role="gridcell"][col-id="contractName"]').should('be.visible').first().click()
  }

  triggerCronJobToExpireContract() {
    return cy
      .getCookie('connect.sid')
      .should('exist')
      .then(cookie => {
        if (!cookie?.name || !cookie.value) {
          throw new Error('connect.sid cookie missing')
        }

        return cy.request({
          method: 'POST',
          url: `${this.url}/api/cron-jobs/expire-contracts/run`,
          headers: {
            Cookie: `${cookie.name}=${cookie.value}`,
            'Content-Type': 'application/json'
          },
          failOnStatusCode: false
        })
      })
      .then(response => {
        // ===== RESPONSE LOGGING =====
        apiHelper.logToPipeline('===== RESPONSE START =====')
        apiHelper.logToPipeline(`Status: ${response.status}`)
        apiHelper.logToPipeline(`Headers: ${JSON.stringify(response.headers, null, 2)}`)
      })
  }

  verifyActiveContractButtonNotVisible() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'contract-details-route--activate-button'
      ]
    ]).should('not.exist')
  }

  verifyDeleteOptionInKabobMenu(option: string) {
    cy.getFromSelectors([[TestSelectors.components.MenuSelectors.item, option]]).should(
      'be.visible'
    )
    cy.get('body').click(0, 0)
  }

  enterDeleteConfirmationText(text: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'delete-confirmation-modal-confirm-text-field'
      ]
    ]).type(text)
  }

  clickDeleteConfirmationButtonAfterBlockAPI() {
    cy.intercept('DELETE', '**/api/true-pay/contracts/**', req => {
      req.reply({
        statusCode: 500,
        body: { message: 'Forced error' }
      })
    }).as('contract')

    // trigger UI action that causes request
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-confirmation-modal-confirm-button'
      ]
    ]).click()

    cy.wait('@contract')
  }

  clickDeleteConfirmationButton() {
    cy.wait(300)
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-confirmation-modal-confirm-button'
      ]
    ]).click()
  }

  getTotalContractsCount() {
    cy.wait(3000)
    return cy
      .get('div > span.text-sm', { timeout: 10000 })
      .invoke('text')
      .then(text => {
        return Number(text.trim().match(/^\d+/)?.[0] ?? 0)
      })
  }

  captureInitialContractCount() {
    return this.getTotalContractsCount().then(count => {
      cy.wrap(count).as('initialContractCount')
    })
  }

  expectContractCountDecreasedByOne() {
    cy.get('@initialContractCount').then(initial => {
      const initialCount = Number(initial)

      this.getTotalContractsCount().then(current => {
        expect(current).to.eq(initialCount - 1)
      })
    })
  }

  verifyDeleteErrorMessage(message: string) {
    cy.wait(1000)
    cy.get('[data-testid="delete-confirmation-modal-error-title"]').should('have.text', message)
  }

  verifyAlertDesc(desc: string) {
    cy.get('[data-testid="alert--description"]').should('contains.text', desc)
  }

  verifyConfirmText(text: string) {
    cy.get('[data-testid="delete-confirmation-modal-confirm-label"]').should('contains.text', text)
  }

  clickCancelButtonFromContractDeletePopup() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-confirmation-modal-cancel-button'
      ]
    ]).click()
  }

  verifyContractNameInList() {
    return cy.readFile('cypress/fixtures/runtime/contract.json').then(contract => {
      const contractName = contract.contractName
      cy.get('[role="gridcell"][col-id="contractName"]')
        .should('be.visible')
        .and('have.text', contractName)
    })
  }

  verifyCloseDeleteModal() {
    cy.get('[data-testid="alert--description"]').should('not.exist')
  }

  clickBorwserBackButton() {
    cy.go('back')
  }

  clickDrawerKabobMenu() {
    cy.getFromSelectors([
      [TestSelectors.components.MenuSelectors.basic.trigger, 'provision-drawer--actions-menu']
    ]).click()
  }

  clickDeleteOptionFromDrawerKabobMenu() {
    cy.getFromSelectors([
      [TestSelectors.components.MenuSelectors.basic.container, 'provision-drawer--actions-menu'],
      [TestSelectors.components.MenuSelectors.item, 'delete']
    ]).click()
  }

  applyStatusFilter(status: string) {
    cy.wait(1500)
    cy.get('[data-testid="filter-popover--trigger"]').click()
    cy.wait(500)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'status']]).click()
    cy.wait(1500)
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(status)
    cy.wait(1000)
    cy.getFromSelectors([TestSelectors.components.CheckboxSelectors.input]).first().click()
    cy.get('body').click(0, 0)
  }

  clickClearAllFilter() {
    cy.wait(500)
    cy.getFromSelectors([TestSelectors.components.FilterPopoverSelectors.clearAllButton]).click()
    cy.get('body').click(0, 0)
  }

  verifyAllContract() {
    cy.get('[role="gridcell"][col-id="contractName"] span')
      .should('be.visible')
      .and('have.length.greaterThan', 1)
  }

  verifyColumnCheckbox() {
    cy.get('div.ag-checkbox-input-wrapper').should('be.visible')
  }

  verifyDragHandle() {
    cy.get('span.ag-drag-handle').should('be.visible')
  }

  verifyColumnName() {
    cy.get('div.ag-column-select-column span[data-ref="eLabel"]').should('be.visible')
  }

  dragPayerToOrganization() {
    dragAndDropColumns(
      '[role="columnheader"][col-id="payerName"]',
      '[role="columnheader"][col-id="organizationIds"]'
    )
  }

  validateOrderForHeaderColumn() {
    validateOrderByIndex(
      '[role="columnheader"][col-id="organizationIds"]',
      '[role="columnheader"][col-id="payerName"]',
      ['Organization', 'Payer']
    )
  }

  clickKabobMenuForPayer(columnName: string) {
    cy.get(`[role="columnheader"][col-id="${columnName}"] span[data-ref="eMenu"]`).click()
  }

  clickOnOptionForHeaderColumn(option: string) {
    cy.get(`span.ag-menu-option-text:contains(${option})`).click()
  }

  verifyPayerPinnedColumn() {
    validateOrderByIndex(
      '[role="columnheader"][col-id="contractName"]',
      '[role="columnheader"][col-id="payerName"]',
      ['Contract Name', 'Payer']
    )
  }

  verifyOrganizationPinnedColumn() {
    validateOrderByIndex(
      '[role="columnheader"][col-id="payerName"]',
      '[role="columnheader"][col-id="organizationIds"]',
      ['Payer', 'Organization']
    )
  }

  verifyContractColumnHeader() {
    cy.get('[role="columnheader"][col-id="payerName"]').should('be.visible')
  }
}

export default ContractsPage
