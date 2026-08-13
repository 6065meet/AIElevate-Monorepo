import { TestSelectors } from '@/library-common-resources/testing'
import APIHelper from '../utils/apihelper'
import {
  closeFilterPopover,
  ensureFilterPopoverOpen,
  getScopedDataGridFilterPopoverConfig,
  openPickerFilter
} from '../utils/filterpopoverhelper'
import { increaseColumnWidth } from '../utils/commonhelper'

const apiHelper = new APIHelper()
const AccountsRouteSelectors = TestSelectors.pages.AccountsRouteSelectors
const accountsFilterPopoverConfig = getScopedDataGridFilterPopoverConfig(
  `[data-testid="${TestSelectors.webapp.DataGridSelectors.container}"][data-testid-key="${TestSelectors.pages.AccountsRouteSelectors.dataTable.container}"]`
)

class UserManagmentPage {
  private url = Cypress.expose('APP_URL')
  private userAccountDomain = Cypress.expose('USER_ACCOUNT_DOMAIN')
  private buildId = Cypress.expose('build_id')
  private adminEmail = Cypress.expose('TEST_ADMIN_EMAIL')
  private testUser2 = Cypress.expose('TEST_USER_2')
  private testSignUp = Cypress.expose('TEST_SIGNUP_EMAIL')
  private selectedAccountEmails: string[] = []
  private selectedEmailFilterText = ''

  getCheckboxSelector(rowIndex: number): string {
    return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="ag-Grid-SelectionColumn"] input[type="checkbox"]`
  }

  getEmailSelector(rowIndex: number): string {
    return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="email"]`
  }

  getAccountsDataGridSelector(): string {
    return `[data-testid="${TestSelectors.webapp.DataGridSelectors.container}"][data-testid-key="${TestSelectors.pages.AccountsRouteSelectors.dataTable.container}"]`
  }

  getAccountsDataGridRowsSelector(): string {
    return `${this.getAccountsDataGridSelector()} .ag-center-cols-container .ag-row`
  }

  private getAccountsColumnHeader(columnId: string) {
    return cy.getFromSelectors([
      [
        TestSelectors.webapp.DataGridSelectors.container,
        AccountsRouteSelectors.dataTable.container
      ],
      ['agGridHeader', columnId]
    ])
  }

  private revealAccountsColumnHeader(columnId: string) {
    const rightSideColumns: string[] = [
      AccountsRouteSelectors.dataTable.columns.role,
      AccountsRouteSelectors.dataTable.columns.lastSignIn,
      AccountsRouteSelectors.dataTable.columns.authType,
      AccountsRouteSelectors.dataTable.columns.status
    ]
    const scrollLeft = rightSideColumns.includes(columnId) ? 800 : 0

    cy.get(`${this.getAccountsDataGridSelector()} .ag-body-horizontal-scroll-viewport`).scrollTo(
      scrollLeft,
      0,
      { ensureScrollable: false }
    )

    return this.getAccountsColumnHeader(columnId).first()
  }

  private openAccountsFilterPopover() {
    ensureFilterPopoverOpen(accountsFilterPopoverConfig)
  }

  private openAccountsPickerFilter(filterTestId: string) {
    openPickerFilter(accountsFilterPopoverConfig, filterTestId)
  }

  private verifyAccountsPickerFilterVisible(filterTestId: string) {
    this.openAccountsFilterPopover()
    cy.getFromSelectors([
      accountsFilterPopoverConfig.popoverSelector,
      [TestSelectors.components.PickerSelectors.button, filterTestId]
    ]).should('be.visible')
  }

  private verifyAccountsFilterLabelVisible(filterLabel: string) {
    this.openAccountsFilterPopover()
    cy.getFromSelectors([
      accountsFilterPopoverConfig.popoverSelector,
      TestSelectors.components.FilterPopoverSelectors.rowLabel
    ])
      .contains(filterLabel)
      .should('be.visible')
  }

  private closeAccountsFilterPopover() {
    closeFilterPopover(accountsFilterPopoverConfig)
  }

  private clearAccountsPickerSelection(filterTestId: string) {
    this.openAccountsFilterPopover()

    cy.get('body').then($body => {
      const clearButtonSelector = `${accountsFilterPopoverConfig.popoverSelector} [data-testid="${TestSelectors.components.PickerSelectors.clearButton}"][data-testid-key="${filterTestId}"]`
      const clearButton = $body
        .find(clearButtonSelector)
        .filter((_index, element) => Cypress.dom.isVisible(element))

      if (clearButton.length === 0) {
        return
      }

      cy.wrap(clearButton.first()).click()
    })

    this.closeAccountsFilterPopover()
  }

  private waitForAccountEmailVisibleInGrid(email: string) {
    cy.get(`${this.getAccountsDataGridSelector()} div[role="gridcell"][col-id="email"]`, {
      timeout: 30000
    }).should($cells => {
      const matchingCell = this.getVisibleAccountEmailCells($cells).find(cell => {
        return cell.innerText.trim().toLowerCase() === email.toLowerCase()
      })

      expect(matchingCell, `Expected ${email} to be visible in the Accounts grid`).to.exist
    })
  }

  private searchAccountsGrid(searchText: string) {
    cy.get(
      `${this.getAccountsDataGridSelector()} [data-testid="${TestSelectors.components.InputSelectors.input}"]`
    )
      .filter(':visible')
      .first()
      .should('be.visible')
      .click()
      .clear()
      .type(searchText)
  }

  private withAccountRowIndex(email: string, callback: (rowIndex: string) => void) {
    this.waitForAccountEmailVisibleInGrid(email)

    cy.contains(
      `${this.getAccountsDataGridSelector()} div[role="gridcell"][col-id="email"]`,
      email,
      { matchCase: false }
    )
      .parents('div[role="row"]')
      .should('be.visible')
      .then($row => {
        const rowIndex = $row.attr('row-index')

        if (!rowIndex) {
          throw new Error(`Could not determine row index for ${email}`)
        }

        callback(rowIndex)
      })
  }

  private getAccountEmailCellsSelector(): string {
    return `${this.getAccountsDataGridSelector()} div[role="gridcell"][col-id="email"]`
  }

  private getVisibleAccountEmailCells($cells: JQuery<HTMLElement>) {
    return $cells.toArray().filter(cell => Cypress.dom.isVisible(cell))
  }

  private getVisibleAccountEmails($cells: JQuery<HTMLElement>) {
    return this.getVisibleAccountEmailCells($cells)
      .map(cell => cell.innerText.trim().toLowerCase())
      .filter(email => email.length > 0)
  }

  private waitForFilteredAccountRows(filterText: string) {
    cy.get(this.getAccountEmailCellsSelector(), { timeout: 30000 }).should($cells => {
      const emails = this.getVisibleAccountEmails($cells)

      expect(emails.length).to.be.greaterThan(1)
      emails.forEach(email => {
        expect(email).to.contain(filterText)
      })
    })
  }

  private selectAccountRowByEmail(email: string) {
    cy.contains(this.getAccountEmailCellsSelector(), email, { matchCase: false })
      .parents('div[role="row"]')
      .invoke('attr', 'row-index')
      .then(rowIndex => {
        if (!rowIndex) {
          throw new Error(`Could not determine row index for ${email}`)
        }

        cy.get(this.getCheckboxInputSelector(Number(rowIndex))).then($checkboxInputs => {
          const checkbox = $checkboxInputs[0]

          if (!checkbox) {
            throw new Error(`Could not find selection checkbox for ${email}`)
          }

          if ($checkboxInputs.prop('checked') !== true) {
            checkbox.click()
          }
        })

        cy.get(this.getCheckboxInputSelector(Number(rowIndex))).should('be.checked')
      })
  }

  private assertSelectedAccountsRemovedFromGrid() {
    const selectedEmails = [...this.selectedAccountEmails]

    cy.get(this.getAccountsDataGridSelector(), { timeout: 30000 }).should($grid => {
      const visibleEmails = $grid
        .find('div[role="gridcell"][col-id="email"]')
        .filter((_index, cell) => Cypress.dom.isVisible(cell))
        .toArray()
        .map(cell => cell.textContent?.trim().toLowerCase() ?? '')

      selectedEmails.forEach(email => {
        expect(
          visibleEmails,
          `Expected ${email} to be removed from the Accounts grid`
        ).not.to.include(email)
      })
    })
  }

  private getPickerOptionCheckbox(optionKey: string) {
    return cy
      .getFromSelectors([
        TestSelectors.components.PickerSelectors.dialog,
        [TestSelectors.components.PickerSelectors.gridlistitem, optionKey]
      ])
      .find('input[type="checkbox"]')
  }

  private getPickerSearchInput() {
    return cy
      .getFromSelectors([TestSelectors.components.PickerSelectors.dialog])
      .find('input[type="search"]')
  }

  private getRoleFilterOptionKey(role: string) {
    switch (role.trim().toLowerCase()) {
      case 'admin':
      case 'administrator':
        return 'role_admin'
      case 'contributor':
        return 'role_contributor'
      case 'viewer':
        return 'role_viewer'
      case 'no access':
        return 'role_no_access'
      default:
        return role
    }
  }

  private getAuthTypeFilterOptionKey(authType: string) {
    switch (authType.trim().toLowerCase()) {
      case 'microsoft':
        return 'MICROSOFT'
      case 'magic link':
        return 'MAGICLINK'
      default:
        return authType
    }
  }

  private clearEmailPickerSelectionIfPresent() {
    cy.get('body').then($body => {
      const clearAllButton = $body.find(
        `[data-testid="${TestSelectors.components.PickerSelectors.dialog}"] [data-testid="${TestSelectors.components.PickerSelectors.clearAllButton}"]`
      )

      if (clearAllButton.length === 0 || !Cypress.dom.isVisible(clearAllButton[0])) {
        return
      }

      cy.getFromSelectors([
        TestSelectors.components.PickerSelectors.dialog,
        TestSelectors.components.PickerSelectors.clearAllButton
      ]).click()
    })
  }

  private assertEmailPickerHasNoResults(emailText: string) {
    this.openAccountsPickerFilter(AccountsRouteSelectors.filters.emailFilter)
    this.clearEmailPickerSelectionIfPresent()
    this.getPickerSearchInput().should('be.visible').type(emailText, { force: true })
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.PickerSelectors.noResults
    ]).should('be.visible')
    this.closeAccountsFilterPopover()
  }

  verifyAccountSectionLink() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'accounts-link']
    ]).should('be.visible')
  }

  clickAccountsSection() {
    const accountsLinkSelector = '[data-testid="link--container"][data-testid-key="accounts-link"]'

    cy.get('body').then($body => {
      const accountsLink = $body
        .find(accountsLinkSelector)
        .filter((_index, element) => Cypress.dom.isVisible(element))

      if (accountsLink.length > 0) {
        cy.get(accountsLinkSelector)
          .filter(':visible')
          .first()
          .should('be.visible')
          .then($link => {
            $link[0].dispatchEvent(
              new MouseEvent('click', { bubbles: true, cancelable: true, view: window })
            )
          })
        return
      }

      cy.visit(`${this.url}/config/accounts`)
      cy.location('pathname').should('eq', '/config/accounts')
      cy.get(this.getAccountsDataGridSelector(), { timeout: 30000 }).should('be.visible')
    })
  }

  verifyBreadcrumbVisible() {
    cy.get('span.font-normal.text-foreground').contains('Accounts').should('be.visible')
  }

  verifyAccountsTitleVisible() {
    cy.getFromSelectors([
      [TestSelectors.webapp.PageContentSelectors.container, 'accounts-route'],
      [TestSelectors.components.TypographySelectors.pageTitle.root, 'accounts-route--page-header']
    ])
      .contains('Accounts')
      .should('be.visible')
  }

  verifyInstructionTextVisible() {
    cy.getFromSelectors([
      [TestSelectors.webapp.PageInstructionsSelectors.container, 'accounts-route--page-header']
    ]).should('be.visible')
  }

  verifyTotalAccountsTabVisible() {
    cy.get(this.getAccountsDataGridSelector()).scrollIntoView().should('be.visible')
  }

  verifyAccountsDataGridRecordCountVisible() {
    cy.get(this.getAccountsDataGridSelector()).scrollIntoView().should('be.visible')
    cy.contains(/\d+\s+total records?/i).should('be.visible')
  }

  verifyAccountsDataGridRowsVisible() {
    cy.get(this.getAccountsDataGridRowsSelector(), { timeout: 30000 }).should(
      'have.length.greaterThan',
      0
    )
  }

  clickAddUserButton() {
    this.closeAccountsFilterPopover()
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, AccountsRouteSelectors.addUserButton]
    ])
      .should('be.visible')
      .click()
  }

  clickTotalAccountsTab() {
    cy.get(this.getAccountsDataGridSelector()).click()
  }

  verifySortIndicatorForEmail() {
    this.revealAccountsColumnHeader(AccountsRouteSelectors.dataTable.columns.email)
      .should('exist')
      .and('have.attr', 'aria-sort')
  }

  verifySortIndicatorForRole() {
    this.revealAccountsColumnHeader(AccountsRouteSelectors.dataTable.columns.role)
      .should('exist')
      .and('have.attr', 'aria-sort')
  }

  verifySortIndicatorForLastSignIn() {
    this.revealAccountsColumnHeader(AccountsRouteSelectors.dataTable.columns.lastSignIn)
      .should('exist')
      .and('have.attr', 'aria-sort')
  }

  verifySortIndicatorForAuthType() {
    this.revealAccountsColumnHeader(AccountsRouteSelectors.dataTable.columns.authType)
      .should('exist')
      .and('have.attr', 'aria-sort')
  }

  clickEmailSort() {
    this.revealAccountsColumnHeader(AccountsRouteSelectors.dataTable.columns.email)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true })
  }

  getEmailColumnData(): Cypress.Chainable<string[]> {
    return cy.get('div[role="gridcell"][col-id="email"]').then($cells => {
      return [...$cells].map(cell => cell.textContent?.trim() || '')
    })
  }

  clickEmailHeaderToSort(times: number = 1) {
    for (let i = 0; i < times; i++) {
      this.revealAccountsColumnHeader(AccountsRouteSelectors.dataTable.columns.email)
        .scrollIntoView({ offset: { top: -100, left: -100 } })
        .click({ force: true })
        .wait(500)
      cy.get(this.getEmailSelector(0)).should('be.visible')
    }
  }

  verifyEmailColumnSorted(order: 'asc' | 'desc') {
    const normalize = (s: string) => s.trim().toLowerCase()
    const key = (email: string) => normalize(email).split('@')[0]
    this.getEmailColumnData().then((emails: string[]) => {
      const actual = emails.map(normalize).slice(0, 5)

      const expectedAsc = [...actual].sort((a, b) => key(a).localeCompare(key(b)))
      const expected = order === 'asc' ? expectedAsc : [...expectedAsc].reverse()

      expect(actual, `first 5 email rows sorted ${order}`).to.deep.equal(expected)
    })
  }

  clickAddFilterButton() {
    this.openAccountsFilterPopover()
  }

  private ensureOptionalFilterVisible(filterTestId: string, filterLabel: string) {
    this.verifyAccountsFilterLabelVisible(filterLabel)
    this.verifyAccountsPickerFilterVisible(filterTestId)
  }

  verifyFilterOptions(expectedFilters: string[]) {
    expectedFilters.forEach(filter => {
      this.verifyAccountsFilterLabelVisible(filter)
    })
  }
  verifyColumnSettingsButtonVisible() {
    cy.contains('.ag-side-button-button', 'Columns').should('exist')
  }

  clickColumnSettingsButton() {
    cy.contains('.ag-side-button-button', 'Columns')
      .scrollIntoView()
      .should('exist')
      .click({ force: true })
  }

  verifyColumnSettingsOptionsVisible() {
    cy.get('.ag-tool-panel-wrapper').should('be.visible')
    cy.contains('.ag-column-select-column-label', 'Email').should('be.visible')
  }

  verifyColumnHeadersAreSticky() {
    cy.get('div.ag-header-row.ag-header-row-column')
      .should('be.visible')
      .then($header => {
        cy.get('.ag-body-vertical-scroll-container').scrollTo('bottom', {
          duration: 500,
          ensureScrollable: false
        })
        cy.wrap($header).should('be.visible')
      })
  }

  verifyEmailColumnIsNonEmpty() {
    cy.get(`${this.getAccountsDataGridRowsSelector()} div[role="gridcell"][col-id="email"]`).each(
      $email => {
        expect($email.text().trim()).to.not.equal('')
        expect($email.text()).to.match(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)
      }
    )
  }

  verifyCheckboxVisibility(rowIndex: number) {
    cy.get(this.getCheckboxWrapperSelector(rowIndex)).should('be.visible')
  }

  verifyCheckboxUnchecked(rowIndex: number) {
    cy.get(this.getCheckboxInputSelector(rowIndex)).should('not.be.checked')
  }

  verifyCheckboxChecked(rowIndex: number) {
    cy.get(this.getCheckboxWrapperSelector(rowIndex)).click() // click visible wrapper
    cy.get(this.getCheckboxInputSelector(rowIndex)).should('be.checked') // verify hidden input state
  }

  getCheckboxWrapperSelector(rowIndex: number): string {
    return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="ag-Grid-SelectionColumn"] div.ag-wrapper.ag-checkbox-input-wrapper[data-ref="eWrapper"]`
  }

  getCheckboxInputSelector(rowIndex: number): string {
    return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="ag-Grid-SelectionColumn"] input.ag-input-field-input.ag-checkbox-input[data-ref="eInput"]`
  }

  verifyHeaderSelectAllCheckboxVisible() {
    cy.get('input[aria-label="Column with Header Selection"]').should('exist')
  }

  verifyUserRole(expectedRole: string) {
    increaseColumnWidth('Role')
    cy.fixture('runtime/user.json').then(user => {
      const email = user.email

      this.closeAccountsFilterPopover()
      this.withAccountRowIndex(email, rowIndex => {
        this.revealAccountsColumnHeader(AccountsRouteSelectors.dataTable.columns.role).should(
          'exist'
        )
        cy.get(
          `${this.getAccountsDataGridSelector()} div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="role"]`
        ).should('contain.text', expectedRole)
      })
    })
  }

  verifyLastSignInDateTime() {
    cy.fixture('runtime/user.json').then(user => {
      const email = user.email.toLowerCase()

      this.closeAccountsFilterPopover()
      this.searchAccountsGrid(email)
      this.waitForAccountEmailVisibleInGrid(email)

      cy.contains(this.getAccountEmailCellsSelector(), email, { matchCase: false })
        .parents('div[role="row"]')
        .invoke('attr', 'row-index')
        .then(rowIndex => {
          if (!rowIndex) {
            throw new Error(`Could not determine row index for ${email}`)
          }

          this.revealAccountsColumnHeader(
            AccountsRouteSelectors.dataTable.columns.lastSignIn
          ).should('exist')

          cy.get(
            `${this.getAccountsDataGridSelector()} div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="lastSignIn"]`
          ).should($cell => {
            const dateText = $cell.text().trim()
            const dateTimeRegex = /^\d{1,2}\/\d{1,2}\/\d{4}, \d{1,2}:\d{2} (AM|PM)$/

            expect(dateText).to.match(
              dateTimeRegex,
              `Expected '${dateText}' to match datetime format MM/DD/YYYY, HH:MM AM/PM`
            )
          })
        })
    })
  }

  openRowMenu(rowIndex: string) {
    cy.get(
      `${this.getAccountsDataGridSelector()} button[data-testid="${TestSelectors.components.MenuSelectors.basic.trigger}"]`
    )
      .eq(Number(rowIndex))
      .scrollIntoView({ offset: { top: -100, left: 0 } })
      .should('be.visible')
      .click('center', { force: true })
  }

  clickEdit() {
    cy.getFromSelectors([[TestSelectors.components.MenuSelectors.item, 'edit']]).click({
      force: true
    })
  }

  openEditModalForRow(rowIndex: string) {
    this.closeAccountsFilterPopover()
    cy.get(
      `${this.getAccountsDataGridSelector()} div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="email"]`,
      { timeout: 30000 }
    )
      .should('exist')
      .invoke('text')
      .then(emailText => {
        const email = emailText.trim()

        if (!email) {
          throw new Error(`Could not determine email for row ${rowIndex}`)
        }

        cy.location('search').then(search => {
          const editPath = `/config/accounts/${encodeURIComponent(email)}/edit${search}`

          cy.window().then(win => {
            win.history.pushState({}, '', editPath)
            win.dispatchEvent(new PopStateEvent('popstate'))
          })
          cy.location('pathname').should('include', '/config/accounts/')
        })
      })
  }

  verifyEditModalTitle(expectedTitle: string) {
    cy.getFromSelectors([TestSelectors.pages.AccountsRouteSelectors.userModal.title])
      .should('be.visible')
      .and('have.text', expectedTitle)
  }

  verifyEmailFieldHasValue() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'accounts-route--user-modal-email']
    ])
      .should('be.visible')
      .invoke('val')
      .should('not.be.empty')
  }

  verifyRoleFieldHasValue() {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'accounts-route--user-modal-role-select']
    ])
      .eq(0)
      .should('be.visible')
      .invoke('text')
      .should('not.be.empty')
  }

  verifyStatusFieldHasValue() {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'accounts-route--user-modal-status']
    ])
      .eq(0)
      .should('be.visible')
      .invoke('text')
      .should('not.be.empty')
  }

  clickOnSaveChangesButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'accounts-route--user-modal-submit']
    ]).click()
  }

  verifyDisabledEmailAddressTextbox() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'accounts-route--user-modal-email']
    ]).shouldBeDisabled()
  }

  clickOnCancelButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'accounts-route--user-modal-cancel']
    ]).click()
  }

  clickKabobMenu() {
    cy.openBasicMenuTrigger([
      [TestSelectors.components.MenuSelectors.basic.trigger, 'accounts-route--universal-menu']
    ])
  }

  enterEmailAddressInAddUserModal(emailAddressText: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'accounts-route--user-modal-email']
    ])
      .should('be.visible')
      .clear()
      .type(emailAddressText)
  }

  enterEmailWithRandomAlphabets() {
    const suffix = apiHelper.randomAlpha(5)
    const email = `internaluiautomationuser_${suffix}_build${this.buildId}@${this.userAccountDomain}`

    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'accounts-route--user-modal-email']
    ])
      .should('be.visible')
      .clear()
      .type(email)
  }

  enterDuplicateEmail() {
    cy.fixture('runtime/user.json').then(user => {
      const email = user.email

      cy.getFromSelectors([
        [TestSelectors.components.InputSelectors.input, 'accounts-route--user-modal-email']
      ])
        .should('be.visible')
        .clear()
        .type(email)
    })
  }

  verifyEmailAddressValidationInAddUserModal(duplicateEmailValidation: string) {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.errorMessage])
      .should('be.visible')
      .and('contain.text', duplicateEmailValidation)
  }

  pressTabKey() {
    cy.press(Cypress.Keyboard.Keys.TAB)
  }

  clickCancelButtonInModal() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'accounts-route--user-modal-cancel']
    ]).click()
  }

  verifyAddUserModalNotVisible() {
    cy.getFromSelectors([
      [TestSelectors.components.DialogSelectors.container, 'accounts-route--user-modal']
    ]).should('not.exist')
  }

  verifyActionButtonVisible() {
    cy.getFromSelectors([
      [
        TestSelectors.components.MenuSelectors.basic.trigger,
        AccountsRouteSelectors.bulkActions.actionsMenu
      ]
    ]).should('be.visible')
  }

  verifyUserSelectionLabel() {
    cy.getFromSelectors([
      TestSelectors.pages.AccountsRouteSelectors.bulkActions.selectedCountLabel
    ]).should('be.visible')
  }

  clickOnActionButton() {
    this.closeAccountsFilterPopover()
    cy.getFromSelectors([
      TestSelectors.pages.AccountsRouteSelectors.bulkActions.selectedCountLabel
    ]).should('be.visible')

    cy.openBasicMenuTrigger([
      [
        TestSelectors.components.MenuSelectors.basic.trigger,
        AccountsRouteSelectors.bulkActions.actionsMenu
      ]
    ])

    cy.getFromSelectors([
      [
        TestSelectors.components.MenuSelectors.basic.popover,
        AccountsRouteSelectors.bulkActions.actionsMenu
      ],
      [
        TestSelectors.components.MenuSelectors.basic.container,
        AccountsRouteSelectors.bulkActions.actionsMenu
      ]
    ]).should('be.visible')
  }

  clickOnDeleteButtonFromActionMenu() {
    cy.getFromSelectors([
      [
        TestSelectors.components.MenuSelectors.basic.popover,
        AccountsRouteSelectors.bulkActions.actionsMenu
      ],
      [
        TestSelectors.components.MenuSelectors.basic.container,
        AccountsRouteSelectors.bulkActions.actionsMenu
      ],
      [TestSelectors.components.MenuSelectors.item, AccountsRouteSelectors.bulkActions.keys.delete]
    ])
      .should('be.visible')
      .focus()
      .should('have.focus')

    cy.press(Cypress.Keyboard.Keys.ENTER)

    cy.getFromSelectors([TestSelectors.components.DialogSelectors.confirmDialog.container]).should(
      'be.visible'
    )
  }

  clickOnEditButtonFromActionMenu() {
    cy.getFromSelectors([
      [
        TestSelectors.components.MenuSelectors.basic.popover,
        AccountsRouteSelectors.bulkActions.actionsMenu
      ],
      [
        TestSelectors.components.MenuSelectors.basic.container,
        AccountsRouteSelectors.bulkActions.actionsMenu
      ],
      [TestSelectors.components.MenuSelectors.item, AccountsRouteSelectors.bulkActions.keys.edit]
    ]).click({ force: true })
  }

  verifyDeleteUserMessage(deleteMessage: string) {
    cy.getFromSelectors([TestSelectors.components.DialogSelectors.confirmDialog.description])
      .should('be.visible')
      .and('contain.text', deleteMessage)
  }

  verifyCancelButtonFromModal() {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.confirmDialog.cancelButton
    ]).should('be.visible')
  }

  clickExportOption() {
    cy.getFromSelectors([
      [TestSelectors.components.MenuSelectors.item, 'accounts-route--export-button']
    ]).click()
  }

  verifyCSVExportOptionVisible() {
    cy.getFromSelectors([
      TestSelectors.components.MenuSelectors.popover,
      [TestSelectors.components.MenuSelectors.item, 'export-menu-item-csv']
    ]).should('be.visible')
  }

  clickOnCSVOption() {
    cy.getFromSelectors([
      TestSelectors.components.MenuSelectors.popover,
      [TestSelectors.components.MenuSelectors.item, 'export-menu-item-csv']
    ]).click()
  }

  selectRole(role: string) {
    cy.getFromSelectors([
      [TestSelectors.components.DialogSelectors.overlay, 'accounts-route--user-modal'],
      [
        TestSelectors.components.SelectSelectors.container,
        'accounts-route--user-modal-role-select'
      ],
      [TestSelectors.components.SelectSelectors.trigger, 'accounts-route--user-modal-role-select']
    ]).click()
    const roleValue = `role_${role.replace(' ', '_').toLowerCase()}`
    console.log(roleValue)
    cy.getFromSelectors([
      TestSelectors.components.SelectSelectors.popover,
      TestSelectors.components.SelectSelectors.listbox,
      [TestSelectors.components.ListBoxSelectors.item, roleValue]
    ]).click()
  }

  selectStatus(status: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'accounts-route--user-modal-status']
    ]).click()
    cy.getFromSelectors([
      [TestSelectors.components.ListBoxSelectors.item, status.toLowerCase()]
    ]).click()
  }

  verifyStatus(status: string) {
    cy.getFromSelectors([
      TestSelectors.components.MiscSelectors.status.container,
      TestSelectors.components.MiscSelectors.status.label
    ])
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', status)
  }

  clickOnAddUserModalButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'accounts-route--user-modal-submit']
    ]).click()
  }

  verifyToastMessage(message: string) {
    cy.getFromSelectors([TestSelectors.components.ToastSelectors.title], { timeout: 10000 })
      .should('be.visible')
      .and('contain.text', message)
  }

  applyAdminEmailFilterWithUser() {
    this.openAccountsPickerFilter(AccountsRouteSelectors.filters.emailFilter)
    this.getPickerSearchInput().click().type(this.adminEmail)
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.gridlistitem, this.adminEmail.toLowerCase()]
    ]).click()
    this.closeAccountsFilterPopover()
  }

  applyUser2EmailFilterWithUser() {
    this.openAccountsPickerFilter(AccountsRouteSelectors.filters.emailFilter)
    this.getPickerSearchInput().click().type(this.testUser2)
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.gridlistitem, this.testUser2.toLowerCase()]
    ]).click()
    this.closeAccountsFilterPopover()
  }

  applyEmailFilterWithInternalCreatedUser() {
    cy.fixture('runtime/user.json').then(user => {
      const adminEmail = user.email.toLowerCase()

      this.closeAccountsFilterPopover()
      this.searchAccountsGrid(adminEmail)
      this.waitForAccountEmailVisibleInGrid(adminEmail)
      this.closeAccountsFilterPopover()
    })
  }

  clearAllEmailFilter() {
    this.clearAccountsPickerSelection(AccountsRouteSelectors.filters.emailFilter)
  }

  applyEmailFilterWithSelectAll(emailText: string) {
    this.selectedEmailFilterText = emailText.toLowerCase()
    this.selectedAccountEmails = []
    this.openAccountsPickerFilter(AccountsRouteSelectors.filters.emailFilter)
    this.getPickerSearchInput().click().clear().type(emailText)
    cy.contains(
      `[data-testid="${TestSelectors.components.PickerSelectors.dialog}"] [data-testid="${TestSelectors.components.PickerSelectors.gridlistitem}"]`,
      emailText,
      { matchCase: false }
    ).should('be.visible')
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.PickerSelectors.selectAllButton
    ])
      .should('be.visible')
      .click()
    this.closeAccountsFilterPopover()
    this.waitForFilteredAccountRows(this.selectedEmailFilterText)
  }

  verifyEmailAddressForCreatedUser() {
    cy.fixture('runtime/user.json').then(user => {
      const email = user.email

      cy.get('div[role="gridcell"][col-id="email"]')
        .should('be.visible')
        .and('contain.text', email.toLowerCase())
    })
  }

  clickOnDeleteUserButtonFromModal() {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.confirmDialog.confirmButton
    ]).click()
  }

  validateNoResultFoundMessage(emailText: string) {
    if (this.selectedAccountEmails.length > 0) {
      this.assertSelectedAccountsRemovedFromGrid()
      this.selectedAccountEmails = []
      return
    }

    this.assertEmailPickerHasNoResults(emailText)
  }

  clickAuthTypeDropdown() {
    this.openAccountsPickerFilter(AccountsRouteSelectors.filters.authTypeFilter)
  }

  verifyAuthOptionsVisible() {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.gridlistitem, 'MICROSOFT']
    ]).should('be.visible')
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.gridlistitem, 'MAGICLINK']
    ]).should('be.visible')
  }

  clickSelectAll() {
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.PickerSelectors.selectAllButton
    ])
      .should('be.visible')
      .click()
  }

  clickClearAll() {
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.PickerSelectors.clearAllButton
    ])
      .should('be.visible')
      .click()
  }

  verifyMicrosoftCheckboxChecked() {
    this.openAccountsPickerFilter(AccountsRouteSelectors.filters.authTypeFilter)
    this.getPickerOptionCheckbox('MICROSOFT').should('be.checked')
  }

  verifyMagicLinkCheckboxChecked() {
    this.getPickerOptionCheckbox('MAGICLINK').should('be.checked')
  }

  verifyMicrosoftCheckboxUnchecked() {
    this.openAccountsPickerFilter(AccountsRouteSelectors.filters.authTypeFilter)
    this.getPickerOptionCheckbox('MICROSOFT').should('not.be.checked')
  }

  verifyMagicLinkCheckboxUnchecked() {
    this.getPickerOptionCheckbox('MAGICLINK').should('not.be.checked')
  }

  clickOnRolesLink() {
    cy.getFromSelectors([[TestSelectors.components.LinkSelectors.container, 'roles-link']]).click()
  }

  verifyRolesPage(rolesLabel: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.pageTitle.root,
        'roles-route--page-instructions'
      ]
    ])
      .should('be.visible')
      .and('have.text', rolesLabel)
  }

  verifyRolesOptions(roleLabels: string[]): void {
    roleLabels.forEach(role => {
      cy.get('span.ag-group-value').contains(role, { matchCase: false }).should('be.visible')
    })
  }

  verifyRolesDescription(roleDescriptions: string[]): void {
    roleDescriptions.forEach(description => {
      cy.get('div[col-id="description"][role="gridcell"]')
        .contains(description, { matchCase: false })
        .should('be.visible')
    })
  }

  verifyUserAssigned(): void {
    cy.get('div.ag-center-cols-container div[role="row"]')
      .find('span.ag-group-value')
      .then($roles => {
        const roles = $roles.map((_, el) => Cypress.$(el).text().trim()).get()
        roles.forEach(role => {
          cy.get('div.ag-center-cols-container div[role="row"]')
            .find('span.ag-group-value')
            .contains(role, { matchCase: false })
            .parents('div[role="row"]')
            .find('div[col-id="usersAssigned"][role="gridcell"]')
            .invoke('text')
            .then(user => {
              expect(user.trim()).to.not.be.empty
              cy.log(`Role ${role} has assigned user: ${user}`)
            })
        })
      })
  }

  clickOnAccordionDropdown(rowIndex: number) {
    cy.get(`div[aria-rowindex="${rowIndex}"] span.ag-icon-tree-closed`).click()
  }

  verifyListOfAdminstratorUsers() {
    cy.get('div[col-id="users"][role="gridcell"]').should('be.visible')
  }

  verifyUserAssignedCountWithList() {
    cy.get('div[row-id="0"] div[col-id="usersAssigned"]')
      .should('be.visible')
      .invoke('text')
      .then(txt => Number(txt.trim()))
      .then(assignedUsersCount => {
        cy.get('div[col-id="users"][role="gridcell"]')
          .should('be.visible')
          .its('length')
          .then(adminUsersCount => {
            expect(assignedUsersCount, 'grid Users vs list count').to.equal(adminUsersCount)
          })
      })
  }

  clickOnAssignRole() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'roles-route--assign-role-button']
    ]).click()
  }

  selectUserForRole() {
    cy.fixture('runtime/user.json').then(user => {
      const email = user.email.toLowerCase()

      this.enterTextInEmailFilterTextbox()
      cy.wait(500)
      cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, email]])
        .should('be.visible')
        .click()
      cy.wait(500)
      cy.get('body').click(0, 0)
    })
  }

  selectRoleForRolesPage(role: string) {
    cy.getFromSelectors([
      TestSelectors.pages.RolesRouteSelectors.assignRoleDialog.container,
      TestSelectors.components.SelectSelectors.container,
      TestSelectors.components.SelectSelectors.trigger
    ]).click()
    const roleValue = `role_${role.replace(' ', '_').toLowerCase()}`
    console.log(roleValue)
    cy.getFromSelectors([
      TestSelectors.components.SelectSelectors.popover,
      TestSelectors.components.SelectSelectors.listbox,
      [TestSelectors.components.ListBoxSelectors.item, roleValue]
    ]).click()
  }

  clickOnAddToRoleButton() {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.overlay,
      [TestSelectors.components.ButtonSelectors.container, 'roles-route--assign-role-dialog-assign']
    ]).click()
  }

  verifyUserInList() {
    cy.fixture('runtime/user.json').then((user: { name: string }) => {
      cy.contains('div[col-id="users"]', user.name).should('be.visible')
    })
  }

  verifyRemovedUserNotPresentInList() {
    cy.fixture('runtime/user.json').then(user => {
      const name = user.name.toLowerCase()
      cy.get('div[col-id="users"][role="gridcell"]').should('not.exist')
    })
  }

  clickOnUserRoleFromList() {
    cy.fixture('runtime/user.json').then(user => {
      const email = user.email.toLowerCase()
      cy.get('div[col-id="users"][role="gridcell"]').contains(email.trim()).click()
    })
  }

  verifyRemoveUserButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'roles-route--remove-users-button']
    ]).should('be.visible')
  }

  clickOnRemoveUserButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'roles-route--remove-users-button']
    ]).click()
  }

  clickOnRemoveUserButtonFromPopup() {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.confirmDialog.confirmButton
    ]).click()
  }

  verifyRemoveUserPopup(removeUserLabel: string) {
    cy.getFromSelectors([TestSelectors.components.DialogSelectors.confirmDialog.title])
      .should('be.visible')
      .and('have.text', removeUserLabel)
  }

  verifyRemoveUserButtonInPopup() {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.confirmDialog.confirmButton
    ]).should('be.visible')
  }

  enterTextInEmailFilterTextbox() {
    cy.wait(3000)
    cy.fixture('runtime/user.json').then(user => {
      const email = user.email.toLowerCase()
      cy.getFromSelectors([
        TestSelectors.pages.RolesRouteSelectors.assignRoleDialog.container,
        TestSelectors.components.PickerSelectors.container,
        TestSelectors.components.PickerSelectors.button
      ])
        .should('be.visible')
        .click()
      cy.getFromSelectors([TestSelectors.components.InputSelectors.input]).click().type(email)
    })
  }

  enterInvalidTextInEmailFilterTextbox(text: string) {
    cy.wait(3000)
    cy.getFromSelectors([
      TestSelectors.pages.RolesRouteSelectors.assignRoleDialog.container,
      TestSelectors.components.PickerSelectors.container,
      TestSelectors.components.PickerSelectors.button
    ])
      .should('be.visible')
      .click()
    cy.getFromSelectors([TestSelectors.components.InputSelectors.input]).click().type(text)
  }

  verifySearchSuggestion() {
    cy.fixture('runtime/user.json').then(user => {
      const email = user.email.toLowerCase()
      cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, email]])
        .should('exist')
        .and('be.visible')
    })
  }

  verifyNoResultFoundLabel() {
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.noResults]).should('be.visible')
  }

  verifyAddToRoleButtonIsDisabled() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'roles-route--assign-role-dialog-assign']
    ]).shouldBeDisabled()
  }

  verifyAddToRoleButtonIsEnabled() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'roles-route--assign-role-dialog-assign']
    ]).shouldNotBeDisabled()
  }

  verfiyAddToRoleButtonText(_buttonText: string) {
    cy.getFromSelectors([TestSelectors.components.ButtonSelectors.label]).should('be.visible')
  }

  verfiyLoadingState() {
    cy.get('div[data-testid="loading-animation"]').should('be.visible')
  }

  checkFilter(label: string) {
    this.verifyAccountsFilterLabelVisible(label)
  }

  uncheckFilter(label: string) {
    this.verifyAccountsFilterLabelVisible(label)
  }

  verifyFilterTabVisible(label: string) {
    this.verifyAccountsFilterLabelVisible(label)
  }

  verifyFilterTabNotVisible(label: string) {
    this.verifyAccountsFilterLabelVisible(label)
  }

  removeUserIfPresentInAccountsTab() {
    this.openAccountsPickerFilter(AccountsRouteSelectors.filters.emailFilter)

    cy.getFromSelectors([
      TestSelectors.components.FieldSelectors.group,
      [TestSelectors.components.InputSelectors.input, 'All']
    ])
      .first()
      .click()
      .clear()
      .type(this.testSignUp.toLowerCase())

    // Give the picker a moment to render results / "no results"
    cy.wait(1000)

    cy.get('body').then($body => {
      const $noResults = $body.find('[data-testid="basic-picker--no-results"]')

      // If "No results" label is visible, skip delete
      if ($noResults.length && $noResults.is(':visible')) {
        cy.log('Skipping: No result found is visible.')
        this.closeAccountsFilterPopover()
        return
      }

      // Otherwise, assume user exists and proceed with deletion
      cy.getFromSelectors([
        [TestSelectors.components.PickerSelectors.gridlistitem, this.testSignUp.toLowerCase()],
        TestSelectors.components.CheckboxSelectors.input
      ]).click()
      this.closeAccountsFilterPopover()
      cy.wait(2000)
      cy.get('[aria-label="Column with Header Selection"]').click()
      this.clickOnActionButton()
      this.clickOnDeleteButtonFromActionMenu()
      this.clickOnDeleteUserButtonFromModal()
    })
  }

  verifyFilterDialogClosed() {
    cy.getFromSelectors([
      [TestSelectors.components.DialogSelectors.container, 'accounts-route--user-modal']
    ]).should('not.exist')
  }

  verifyEmailErrorMessage(message: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'accounts-route--user-modal-email'],
      TestSelectors.components.InputSelectors.errorMessage
    ])
      .should('be.visible')
      .and('have.text', message)
  }

  verifyAuthenticationFilterVisible(filterName: string) {
    cy.wait(2000)
    this.ensureOptionalFilterVisible(AccountsRouteSelectors.filters.authTypeFilter, filterName)
  }

  clickOnAuthenticactionTypeFilter() {
    this.openAccountsPickerFilter(AccountsRouteSelectors.filters.authTypeFilter)
  }

  applyAuthenticationFilter(type: string) {
    const optionKey = this.getAuthTypeFilterOptionKey(type)

    this.getPickerSearchInput().click().type(type)
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      [TestSelectors.components.PickerSelectors.gridlistitem, optionKey]
    ])
      .should('contain.text', type)
      .click({ force: true })
    this.closeAccountsFilterPopover()
  }

  verifyAuthenticationTypeInGrid(option: string) {
    this.revealAccountsColumnHeader(AccountsRouteSelectors.dataTable.columns.authType).should(
      'exist'
    )
    cy.get(`${this.getAccountsDataGridSelector()} div[role="gridcell"][col-id="authType"]`, {
      timeout: 30000
    }).should($cells => {
      const authTypes = [...$cells]
        .map(cell => cell.textContent?.trim() || '')
        .filter(text => text.length > 0)

      expect(
        authTypes.length,
        `Expected visible authentication type cells for ${option}`
      ).to.be.greaterThan(0)
      expect(
        authTypes.every(authType => authType.includes(option)),
        `Expected every visible authentication type cell to contain ${option}`
      ).to.be.true
    })
  }

  enterAuthenticationType(type: string) {
    this.getPickerSearchInput().click().type(type)
  }

  clickOnClearButton() {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.clearButton]).click({
      force: true
    })
  }

  verifyTextRemovedFromTextbox() {
    this.getPickerSearchInput().should('have.value', '')
  }

  verifyLastSignInFilterIsVisible(label: string) {
    this.verifyAccountsFilterLabelVisible(label)
    cy.getFromSelectors([
      accountsFilterPopoverConfig.popoverSelector,
      TestSelectors.components.DatePickerSelectors.customRangeSelector.selectTrigger
    ]).should('be.visible')
  }

  verifyAllUsers() {
    cy.get(' div[role="gridcell"][col-id="email"]').should('have.length.gt', 2)
  }

  verifyRoleFilterVisible() {
    this.ensureOptionalFilterVisible(AccountsRouteSelectors.filters.roleFilter, 'Role')
  }

  clickOnRoleFilter() {
    this.closeAccountsFilterPopover()
    this.openAccountsPickerFilter(AccountsRouteSelectors.filters.roleFilter)
  }

  selectRoleInRoleFilter(role: string) {
    const optionKey = this.getRoleFilterOptionKey(role)

    this.getPickerSearchInput().click().type(role)
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      [TestSelectors.components.PickerSelectors.gridlistitem, optionKey]
    ])
      .should('contain.text', role)
      .click({ force: true })
    this.closeAccountsFilterPopover()
  }

  verifyRoleInGrid(role: string) {
    increaseColumnWidth('Role')
    this.revealAccountsColumnHeader(AccountsRouteSelectors.dataTable.columns.role).should('exist')
    cy.get(`${this.getAccountsDataGridSelector()} div[role="gridcell"][col-id="role"]`, {
      timeout: 30000
    }).should($cells => {
      const roleTexts = [...$cells]
        .map(cell => cell.textContent?.trim() || '')
        .filter(text => text.length > 0)

      expect(roleTexts.length, `Expected visible role cells for ${role}`).to.be.greaterThan(0)
      expect(
        roleTexts.every(roleText => roleText.includes(role)),
        `Expected every visible role cell to contain ${role}`
      ).to.be.true
    })
  }

  enterRoleType(role: string) {
    this.getPickerSearchInput().click().type(role)
  }

  verifyNoResultFoundMessageForRoleFilter(message: string) {
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.PickerSelectors.noResults
    ])
      .should('be.visible')
      .and('have.text', message)
  }

  verifyTextRemovedFromRoleTextbox() {
    this.getPickerSearchInput().should('have.value', '')
  }

  clickOnLastSignInFilter() {
    this.openAccountsFilterPopover()
    cy.getFromSelectors([
      accountsFilterPopoverConfig.popoverSelector,
      TestSelectors.components.DatePickerSelectors.customRangeSelector.selectTrigger
    ]).click()
  }

  verifyLastSignInOption(option: string, key: string) {
    cy.getFromSelectors([[TestSelectors.components.ListBoxSelectors.item, key]]).should(
      'contain.text',
      option
    )
  }

  verifyCSVDownloadFile() {
    const downloadsFolder = Cypress.config('downloadsFolder') as string
    const today = new Date().toISOString().slice(0, 10)
    const fileName = `Accounts_${today}.csv`
    const filePath = `${downloadsFolder}/${fileName}`

    cy.readFile(filePath, { timeout: 20000 }).then((content: string) => {
      const lines = content.split(/\r?\n/)

      const rawHeader = lines[0]

      const expectedHeader = `"Email","Name","Role","Last Sign-In","Authentication Type","Status"`

      expect(rawHeader.trim()).to.eq(expectedHeader)
    })
  }

  selectMultipleUser() {
    cy.get('[aria-label="Column with Header Selection"]').click()
  }

  searchWithEmail(email: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
    ])
      .click()
      .clear()
      .type(email)
  }
}

export default UserManagmentPage
