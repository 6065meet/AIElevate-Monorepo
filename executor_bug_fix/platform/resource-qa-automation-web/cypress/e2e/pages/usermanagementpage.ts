import { TestSelectors } from '@/library-common-resources/testing'
import { LegacyTestSelectors } from '@/library-common-resources/testing/legacySelectors'

const pageSelectors = LegacyTestSelectors.pages.UserManagement

class UserManagmentPage {

  getCheckboxSelector(rowIndex: number): string {
    return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="ag-Grid-SelectionColumn"] input[type="checkbox"]`
  }

  getEmailSelector(rowIndex: number): string {
    return `div[role="row"][row-index="${rowIndex}"] div[role="gridcell"][col-id="email"]`
  }

  clickAccountsSection() {
    cy.getFromSelectors([[TestSelectors.components.LinkSelectors.container, 'accounts-link']]).click()
  }

  verifyBreadcrumbVisible() {
    cy.get('span.font-normal.text-foreground').contains('Accounts').should('be.visible')
  }

  verifyAccountsTitleVisible() {
    cy.getFromSelectors([[TestSelectors.webapp.PageContentSelectors.container, 'accounts-route'], [TestSelectors.components.TypographySelectors.pageTitle.root, 'accounts-route--page-header']]).contains('Accounts').should('be.visible')
  }

  verifyInstructionTextVisible() {
    cy.getFromSelectors([[TestSelectors.webapp.PageInstructionsSelectors.container, 'accounts-route--page-header']]).should('be.visible')
  }

  verifyTotalAccountsTabVisible() {
    cy.getFromSelectors([TestSelectors.pages.AccountsRouteSelectors.dataTable.container]).scrollIntoView().should('be.visible')
  }

  verifyPreviousButtonVisible() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'fancy-data-table-page-previous-button']]).scrollIntoView().should('be.visible')
  }

  verifyPreviousButtonDisabledOnFirstPage() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'fancy-data-table-page-previous-button']])
      .scrollIntoView()
      .should('have.attr', 'data-disabled', 'true')
      .and('be.visible')
  }

  verifyNextButtonVisible() {
    cy.getFromSelectors([[TestSelectors.webapp.FancyDataTableSelectors.container, 'accounts-route--data-table'], TestSelectors.webapp.FancyDataTableSelectors.pager, [TestSelectors.components.ButtonSelectors.container, 'fancy-data-table-page-next-button']]).scrollIntoView().should('be.visible')
  }

  clickAddUserButton() {
    cy.getFromSelectors([[TestSelectors.components.LinkSelectors.container, 'accounts-route--add-user-button']]).click()
  }

  clickTotalAccountsTab() {
    cy.getFromSelectors([[TestSelectors.webapp.FancyDataTableSelectors.pageDescription, 'accounts-route--data-table']]).click()
  }

  clickPreviousButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'fancy-data-table-page-previous-button']]).click()
  }

  clickNextButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'fancy-data-table-page-next-button']]).click()
  }

  verifySortIndicatorForEmail() {
    cy.get('div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Email")) span[data-ref="eSortIndicator"]').should('be.visible')
  }

  verifySortIndicatorForRole() {
    cy.get('div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Role")) span[data-ref="eSortIndicator"]').should('be.visible')
  }

  verifySortIndicatorForLastSignIn() {
    cy.get('div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Last Sign-In")) span[data-ref="eSortIndicator"]').should('be.visible')
  }

  verifySortIndicatorForAuthType() {
    cy.get('div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Authentication Type")) span[data-ref="eSortIndicator"]').should('be.visible')
  }

  openRowsDropdown() {
    cy.getFromSelectors([[TestSelectors.webapp.FancyDataTableSelectors.pageDescription, 'accounts-route--data-table']]).should('be.visible')
    cy.get('[data-testid-key="fancy-data-table--size-selector"]', { timeout: 15000 })
      .should('exist')
      .scrollIntoView({ offset: { top: -100, left: 0 } })
      .should($btn => {
        // visibility check AFTER scroll
        expect($btn).to.be.visible
        expect($btn).not.to.be.disabled
      })
      .then($btn => {
        cy.wrap($btn).focus()
      })
    cy.get('[data-testid-key="fancy-data-table--size-selector"]').should('be.enabled').click({ force: true })
    // Wait for dropdown to be visible
    cy.get('[data-testid-key="fancy-data-table--size-selector"]').should('have.attr', 'aria-expanded', 'true')
    // Wait for dropdown options (role="listbox") to appear
    cy.get('[role="listbox"]', { timeout: 15000 })
      .scrollIntoView()
      .should('exist')
      .should('be.visible')
  }

  selectRowsPerPage(value: string) {
    cy.wait(3000) //wait until options are render

    cy.getFromSelectors([TestSelectors.components.SelectSelectors.trigger]).click()

    cy.wait(1000)

    // Click the option matching the value
    cy.getFromSelectors([[TestSelectors.components.ListBoxSelectors.item, value]]).click()
  }

  verifyRowsPerPageDropdown(value: string) {
    cy.getFromSelectors([TestSelectors.components.SelectSelectors.container, TestSelectors.components.SelectSelectors.trigger]).find('span').should('contain.text', value)
  }

  clickEmailSort() {
    cy.get('div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Email")) span[data-ref="eSortIndicator"]')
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
      cy.get('div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Email")) span[data-ref="eSortIndicator"]')
        .scrollIntoView({ offset: { top: -100, left: -100 } })
        .click({ force: true })
        .wait(500)
      cy.get(this.getEmailSelector(0)).should('be.visible')
    }
  }

  verifyEmailColumnSorted(order: 'asc' | 'desc') {
    cy.wait(1000)
    cy.scrollTo('bottom', { duration: 1000, ensureScrollable: false })
    this.getEmailColumnData().then(emails => {
      const normalize = (s: string) => s.trim().toLowerCase()  // match UI behavior

      const actual = emails.map(normalize)

      const expectedAsc = [...actual].sort((a, b) => a.localeCompare(b))
      const expectedDesc = [...expectedAsc].reverse()

      const expected = order === 'asc' ? expectedAsc : expectedDesc

      expect(actual, `email column sorted ${order}`).to.deep.equal(expected)
    })

  }

  verifyNumberOfRowsDisplayed(expectedRows: number) {
    cy.get('.ag-center-cols-container .ag-row').should('have.length', expectedRows)
  }

  getRowsListboxSelector() {
    return 'div[role="dialog"] [role="listbox"]'
  }

  getRowsOptionSelector() {
    return '[role="option"]'
  }
  getRowsButtonSelector() {
    return '[data-testid-key="fancy-data-table--size-selector"]'
  }

  clickAddFilterButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'accounts-route--add-filter-button']]).should('be.visible').click()
  }

  verifyFilterOptions(expectedFilters: string[]) {
    expectedFilters.forEach(filter => {
      cy.getFromSelectors([TestSelectors.components.CheckboxSelectors.labelContainer, TestSelectors.components.CheckboxSelectors.label]).contains(filter).should('be.visible')
    })
  }
  verifyColumnSettingsButtonVisible() {
    cy.getFromSelectors([['agGridHeader', TestSelectors.pages.EhrConnectionRouteSelectors.columns.actions], TestSelectors.components.ButtonSelectors.container]).scrollIntoView().should('be.visible')
  }

  clickColumnSettingsButton() {
    cy.getFromSelectors([['agGridHeader', TestSelectors.pages.EhrConnectionRouteSelectors.columns.actions], TestSelectors.components.ButtonSelectors.container])
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true })
  }

  verifyColumnSettingsOptionsVisible() {
    cy.get('cy.getFromSelectors([TestSelectors.components.PopoverSelectors.content, TestSelectors.components.GridListSelectors.container])').should('be.visible')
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
    cy.getFromSelectors([['agGridCell', TestSelectors.pages.AccountsRouteSelectors.dataTable.columns.email, '0']]).each($email => {
      expect($email.text().trim()).to.not.equal('')
      expect($email.text()).to.match(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)
    })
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

  verifyUserRole(email: string, expectedRole: string) {
    cy.log(`Verifying role for user: ${email}`)
    cy.getFromSelectors([TestSelectors.components.SelectSelectors.container, TestSelectors.components.SelectSelectors.trigger]).should('be.visible')
    cy.get('div.ag-center-cols-container div[role="row"]', { timeout: 30000 }).should('exist')
    cy.scrollTo('bottom', { duration: 500, ensureScrollable: false })
    cy.get('div[role="gridcell"][col-id="email"]').then($cells => {
      const targetCell = [...$cells].find(cell => {
        return cell.innerText.trim().toLowerCase() === email.toLowerCase()
      })

      if (!targetCell) {
        throw new Error(`Email ${email} not found in the table`)
      }
      cy.wrap(targetCell)
        .parents('div[role="row"]')
        .scrollIntoView({ offset: { top: -150, left: 0 }, easing: 'linear', duration: 300 })
        .should('be.visible')
        .then($row => {
          cy.wrap($row)
            .find('div[role="gridcell"][col-id="role"]')
            .should('contain.text', expectedRole)
        })
    })
  }

  verifyLastSignInDateTime(rowIndex: string) {
    cy.getFromSelectors([['agGridCell', TestSelectors.pages.AccountsRouteSelectors.dataTable.columns.lastSignIn, rowIndex]])
      .scrollIntoView({ offset: { top: -100, left: 0 } })
      .should('exist')
      .should('be.visible')
      .invoke('text')
      .then(dateText => {
        const dateTimeRegex = /^\d{1,2}\/\d{1,2}\/\d{4}, \d{1,2}:\d{2} (AM|PM)$/
        expect(dateText.trim()).to.match(
          dateTimeRegex,
          `Expected '${dateText}' to match datetime format MM/DD/YYYY, HH:MM AM/PM`
        )
      })
  }

  openRowMenu(rowIndex: string) {
    cy.get(`div[row-index="${rowIndex}"] [data-testid-key="accounts-route--data-table-selection-actions-menu"]`)
      .scrollIntoView({ offset: { top: -100, left: 0 } })
      .click({ force: true })
  }

  clickEdit() {
    cy.getFromSelectors([[TestSelectors.components.MenuSelectors.item, 'edit']]).click({ force: true })
  }

  verifyEditModalTitle(expectedTitle: string) {
    cy.getFromSelectors([TestSelectors.pages.AccountsRouteSelectors.userModal.title]).should('be.visible').and('have.text', expectedTitle)
  }

  verifyEmailFieldHasValue() {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'accounts-route--user-modal-email']]).should('be.visible').invoke('val').should('not.be.empty')
  }

  verifyRoleFieldHasValue() {
    cy.getFromSelectors([[TestSelectors.components.SelectSelectors.trigger, 'accounts-route--user-modal-role-select']])
      .eq(0)
      .should('be.visible')
      .invoke('text')
      .should('not.be.empty')
  }

  clickOnSaveChangesButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'accounts-route--user-modal-submit']]).click()
  }

  verifyDisabledEmailAddressTextbox() {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'accounts-route--user-modal-email']]).should('be.disabled')
  }

  clickOnCancelButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'accounts-route--user-modal-cancel']]).click()
  }

  clickKabobMenu() {
    cy.getFromSelectors([[TestSelectors.components.MenuSelectors.basic.trigger, 'accounts-route--universal-menu']]).click()
  }

  enterEmailAddressInAddUserModal(emailAddressText: string) {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'accounts-route--user-modal-email']])
      .should('be.visible')
      .clear()
      .type(emailAddressText)
  }

  verifyEmailAddressValidationInAddUserModal(duplicateEmailValidation: string) {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.errorMessage])
      .should('be.visible')
      .and('contain.text', duplicateEmailValidation)
  }

  pressTabKey() {
    cy.press(Cypress.Keyboard.Keys.TAB)
  }

  verifyEmailOptionIsDisabled() {
    cy.get('[data-testid="checkbox--label-container"] label[data-disabled="true"]').should('be.disabled')
  }

  verifyResetToDefaultButtonVisible() {
    cy.getFromSelectors([TestSelectors.components.PopoverSelectors.content, TestSelectors.components.ButtonSelectors.container]).scrollIntoView().should('be.visible')
    cy.get('body').click(0, 0)
  }

  clickCancelButtonInModal() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'accounts-route--user-modal-cancel']]).click()
  }

  verifyAddUserModalNotVisible() {
    cy.getFromSelectors([[TestSelectors.components.DialogSelectors.container, 'accounts-route--user-modal']]).should('not.exist')
  }

  selectMultipleUser() {
    cy.get('input[aria-label="Column with Header Selection"]').click()
  }

  verifyActionButtonVisible() {
    cy.getFromSelectors([[TestSelectors.pages.AccountsRouteSelectors.bulkActions.actionsMenu, 'Menu']]).should('be.visible')
  }

  verifyUserSelectionLabel() {
    cy.getFromSelectors([TestSelectors.pages.AccountsRouteSelectors.bulkActions.selectedCountLabel]).should('be.visible')
  }

  clickOnActionButton() {
    cy.getFromSelectors([[TestSelectors.pages.AccountsRouteSelectors.bulkActions.actionsMenu, 'Menu']]).click()
  }

  clickOnDeleteButtonFromActionMenu() {
    cy.getFromSelectors([TestSelectors.pages.AccountsRouteSelectors.bulkActions.actionsMenu, [TestSelectors.components.MenuSelectors.item, 'delete']]).click()
  }

  clickOnEditButtonFromActionMenu() {
    cy.getFromSelectors([TestSelectors.pages.AccountsRouteSelectors.bulkActions.actionsMenu, [TestSelectors.components.MenuSelectors.item, 'edit']]).click()
  }

  verifyDeleteUserMessage(deleteMessage: string) {
    cy.getFromSelectors([TestSelectors.components.DialogSelectors.confirmDialog.description])
      .should('be.visible')
      .and('contain.text', deleteMessage)
  }

  verifyCancelButtonFromModal() {
    cy.getFromSelectors([TestSelectors.components.DialogSelectors.confirmDialog.cancelButton]).should('be.visible')
  }

  clickExportOption() {
    cy.getFromSelectors([[TestSelectors.components.MenuSelectors.item, 'accounts-route--export-button']]).click()
  }

  verifyCSVExportOptionVisible() {
    cy.getFromSelectors([TestSelectors.components.MenuSelectors.popover, [TestSelectors.components.MenuSelectors.item, 'export-menu-item-csv']]).should('be.visible')
  }

  selectRole(role: string) {
    cy.getFromSelectors([[TestSelectors.components.DialogSelectors.overlay, 'accounts-route--user-modal'], [TestSelectors.components.SelectSelectors.container, 'accounts-route--user-modal-role-select'], [TestSelectors.components.SelectSelectors.trigger, 'accounts-route--user-modal-role-select']]).click()
    const roleValue = 'role_' + role.replace(' ', '_').toLowerCase()
    console.log(roleValue)
    cy.getFromSelectors([TestSelectors.components.SelectSelectors.popover, TestSelectors.components.SelectSelectors.listbox, [TestSelectors.components.ListBoxSelectors.item, roleValue]]).click()
  }

  selectStatus(status: string) {
    cy.getFromSelectors([[TestSelectors.components.SelectSelectors.trigger, 'accounts-route--user-modal-status']]).click()
    cy.getFromSelectors([[TestSelectors.components.ListBoxSelectors.item, status.toLowerCase()]]).click()
  }

  clickOnAddUserModalButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'accounts-route--user-modal-submit']]).click()
  }

  verifyToastMessage(message: string) {
    cy.getFromSelectors([TestSelectors.webapp.ToastSelectors.title])
      .should('be.visible')
      .and('contain.text', message)
  }

  applyEmailFilter(emailText: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'accounts-route--email-filter']]).click()
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.dialog, TestSelectors.components.InputSelectors.wrapper, TestSelectors.components.FieldSelectors.group, TestSelectors.components.InputSelectors.input]).click().type(emailText)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, emailText.toLowerCase()]]).click()
    cy.get('body').click(0, 0)
  }

  clearAllEmailFilter() {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'accounts-route--email-filter']]).click()
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.dialog, TestSelectors.components.PickerSelectors.clearAllButton]).click()
    cy.get('body').click(0, 0)
  }

  applyEmailFilterWithSelectAll(emailText: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'accounts-route--email-filter']]).click()
    cy.getFromSelectors([TestSelectors.components.InputSelectors.input]).click().type(emailText)
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.selectAllButton]).click()
    cy.get('body').click(0, 0)
  }

  verifyEmailAddressForCreatedUser(email: string) {
    cy.get('div[role="gridcell"][col-id="email"]').should('be.visible').and('contain.text', email)
  }

  clickOnDeleteUserButtonFromModal() {
    cy.getFromSelectors([TestSelectors.components.DialogSelectors.confirmDialog.confirmButton]).click()
  }

  validateNoResultFoundMessage(emailText: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'accounts-route--email-filter']]).click()
    cy.getFromSelectors([TestSelectors.components.InputSelectors.input]).click().type(emailText)
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.noResults]).should('be.visible')
  }

  clickAuthTypeDropdown() {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'accounts-route--auth-type-filter']]).click()
  }

  verifyAuthOptionsVisible() {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, 'Microsoft']]).should('be.visible')
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, 'Magic Link']]).should('be.visible')
  }

  clickSelectAll() {
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.selectAllButton]).click()
  }

  clickClearAll() {
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.clearAllButton]).click()
  }

  verifyMicrosoftCheckboxChecked() {
    cy.get('div[role="row"][aria-label="Microsoft"] input[type="checkbox"]').should('be.checked')
  }

  verifyMagicLinkCheckboxChecked() {
    cy.get('div[role="row"][aria-label="Magic Link"] input[type="checkbox"]').should('be.checked')
  }

  verifyMicrosoftCheckboxUnchecked() {
    cy.get('div[role="row"][aria-label="Microsoft"] input[type="checkbox"]').should('not.be.checked')
  }

  verifyMagicLinkCheckboxUnchecked() {
    cy.get('div[role="row"][aria-label="Magic Link"] input[type="checkbox"]').should('not.be.checked')
  }

  clickOnRolesLink() {
    cy.get(pageSelectors.navigation.rolesLink).click()
  }

  verifyRolesPage(rolesLabel: string) {
    cy.get(pageSelectors.headers.rolesHeaderLabel).should('be.visible').and('have.text', rolesLabel)
  }

  verifyRolesOptions(roleLabels: string[]): void {
    roleLabels.forEach(role => {
      cy.get(pageSelectors.roles.rolesName)
        .contains(role, { matchCase: false })
        .should('be.visible')
    })
  }

  verifyRolesDescription(roleDescriptions: string[]): void {
    roleDescriptions.forEach(description => {
      cy.get(pageSelectors.roles.rolesDesc)
        .contains(description, { matchCase: false })
        .should('be.visible')
    })
  }

  verifyUserAssigned(): void {
    cy.get(pageSelectors.roles.rowsForRoles)
      .find(pageSelectors.roles.rolesName)
      .then($roles => {
        const roles = $roles.map((_, el) => Cypress.$(el).text().trim()).get()
        roles.forEach(role => {
          cy.get(pageSelectors.roles.rowsForRoles)
            .find(pageSelectors.roles.rolesName)
            .contains(role, { matchCase: false })
            .parents(pageSelectors.roles.parentRow)
            .find(pageSelectors.roles.userAssigned)
            .invoke('text')
            .then(user => {
              expect(user.trim()).to.not.be.empty
              cy.log(`Role ${role} has assigned user: ${user}`)
            })
        })
      })
  }

  clickOnAccordionDropdown(rowIndex: number) {
    cy.get(pageSelectors.roles.accordianDropdown(rowIndex)).click()
  }

  verifyListOfAdminstratorUsers() {
    cy.get(pageSelectors.roles.listOfAdminstratorUser).should('be.visible')
  }

  verifyUserAssignedCountWithList() {
    cy.get(pageSelectors.roles.adminUserAssignedCount)
      .should('be.visible')
      .invoke('text')
      .then(txt => Number(txt.trim()))
      .then(assignedUsersCount => {
        cy.get(pageSelectors.roles.listOfAdminstratorUser)
          .should('be.visible')
          .its('length')
          .then(adminUsersCount => {
            expect(assignedUsersCount, 'grid Users vs list count').to.equal(adminUsersCount)
          })
      })
  }

  clickOnAssignRole() {
    cy.get(pageSelectors.buttons.assignRoleButton).click()
  }

  selectUserForRole(user: string) {
    this.enterTextInEmailFilterTextbox(user)
    cy.get(pageSelectors.filters.emailFilterCheckbox(user)).click()
    cy.get(pageSelectors.general.bodyTag).click(0, 0)
  }

  clickOnAddToRoleButton() {
    cy.get(pageSelectors.buttons.addToRoleButton).click()
  }

  verifyUserInList(username: string) {
    cy.get(pageSelectors.roles.listOfAdminstratorUser).then($cells => {
      const cellTexts = $cells.map((i, el) => Cypress.$(el).text().trim()).get()

      expect(cellTexts.includes(username.trim()), `User "${username}" found in the list`).to.be.true
    })
  }

  verifyRemovedUserNotPresentInList(username: string) {
    cy.get(pageSelectors.roles.listOfAdminstratorUser).then($cells => {
      const cellTexts = $cells.map((i, el) => Cypress.$(el).text().trim()).get()

      expect(cellTexts.includes(username.trim()), `User "${username}" does not find in the list`).to
        .be.false
    })
  }

  clickOnUserRoleFromList(username: string) {
    cy.get(pageSelectors.roles.listOfAdminstratorUser).contains(username.trim()).click()
  }

  verifyRemoveUserButton() {
    cy.get(pageSelectors.buttons.removeUserButton).should('be.visible')
  }

  clickOnRemoveUserButton() {
    cy.get(pageSelectors.buttons.removeUserButton).click()
  }

  clickOnRemoveUserButtonFromPopup() {
    cy.get(pageSelectors.buttons.removeUserPopupButton).click()
  }

  verifyRemoveUserPopup(removeUserLabel: string) {
    cy.get(pageSelectors.dialogs.removeUserPopUpLabel)
      .should('be.visible')
      .and('have.text', removeUserLabel)
  }

  verifyRemoveUserButtonInPopup() {
    cy.get(pageSelectors.buttons.removeUserPopupButton).should('be.visible')
  }

  enterTextInEmailFilterTextbox(email: string) {
    cy.get(pageSelectors.roles.userEmailRoleSection).click()
    cy.get(pageSelectors.filters.emailFilterTextbox).click().type(email)
  }

  verifySearchSuggestion(email: string) {
    cy.get(pageSelectors.roles.emailFilterText(email)).should('exist').and('be.visible')
  }

  verifyNoResultFoundLabel() {
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.noResults]).should('be.visible')
  }

  verifyAddToRoleButtonIsDisabled() {
    cy.get(pageSelectors.buttons.addToRoleButton).should('be.disabled')
  }

  verifyAddToRoleButtonIsEnabled() {
    cy.get(pageSelectors.buttons.addToRoleButton).should('be.enabled')
  }

  verfiyAddToRoleButtonText(buttonText: string) {
    cy.get(pageSelectors.roles.addSpecificRoleButtonText(buttonText)).should('be.visible')
  }

  verfiyLoadingState() {
    cy.get(pageSelectors.loading.loadingState).should('be.visible')
  }

  checkFilter(label: string) {
    cy.contains('section[role="dialog"] label', label)
      .find('input[type="checkbox"]')
      .check({ force: true })
  }

  uncheckFilter(label: string) {
    cy.contains('section[role="dialog"] label', label)
      .find('input[type="checkbox"]')
      .uncheck({ force: true })
  }

  verifyFilterTabVisible(label: string) {
      cy.contains('button span.font-medium', label).should('be.visible')
  }

  verifyFilterTabNotVisible(label: string) {
      cy.contains('button span.text-foreground.font-bold', label).should('not.exist')
  }

  removeUserIfPresentInAccountsTab(emailText: string) {
    cy.get(pageSelectors.filters.emailFilter).click()
    cy.get(pageSelectors.filters.emailFilterTextbox).click().type(emailText)
    cy.get(pageSelectors.general.bodyTag).then($body => {
      const $label = $body.find(pageSelectors.messages.noResultFoundLabel)

      if ($label.length === 0 || !Cypress.$($label).is(':visible')) {
        cy.get(pageSelectors.filters.emailFilterAccountCheckbox).click()
        cy.get(pageSelectors.general.bodyTag).click(0, 0)
        this.selectMultipleUser()
        this.clickOnActionButton()
        this.clickOnDeleteButtonFromActionMenu()
        this.clickOnDeleteUserButtonFromModal()
      } else {
        cy.log('Skipping: No result found is visible.')
        cy.get(pageSelectors.general.bodyTag).click(0, 0)
      }
    })
  }

  verifyFilterDialogClosed() {
    cy.getFromSelectors([[TestSelectors.components.DialogSelectors.container, 'accounts-route--user-modal']]).should('not.exist')
  }

  verifyEmailErrorMessage(message: string) {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.container, 'accounts-route--user-modal-email'], TestSelectors.components.InputSelectors.errorMessage]).should('be.visible').and('have.text', message)
  }

  verifyAuthenticationFilterVisible(filterName: string) {
    cy.wait(2000)
    cy.get('body').then($body => {
      const $el = $body.find('[data-testid-key="accounts-route--auth-type-filter"]')
      if ($el.length && Cypress.dom.isVisible($el[0])) {
        return
      }
      // Not present or not visible: click Add Filter
      cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'accounts-route--add-filter-button']]).should('be.visible').click()
      cy.get(`section[role="dialog"] label:contains("${filterName}")`).should('be.visible').click()
      cy.get('body').click(0, 0)
    })
  }

  clickOnAuthenticactionTypeFilter() {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'accounts-route--auth-type-filter']]).should('be.visible').click()
  }

  applyAuthenticationFilter(type: string) {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.input]).click().type(type)
    cy.get('div[role="gridcell"] label[slot="selection"]').click()
    cy.get('body').click(0, 0)
  }

  verifyAuthenticationTypeInGrid(option: string) {
    cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, option]]).should('be.visible')
  }

  enterAuthenticationType(type: string) {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.input]).click().type(type)
  }

  clickOnClearButton() {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.clearButton]).click({ force: true })
  }

  verifyTextRemovedFromTextbox() {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.input]).should('be.empty')
  }

  verifyLastSignInFilterIsVisible(label: string) {
    cy.get('body').then($body => {
      const $btn = $body.find('[data-testid="custom-range-selector-select-trigger"]')
      const isVisible = $btn.length > 0 && Cypress.$($btn).is(':visible')

      if (!isVisible) {
        this.clickAddFilterButton()
        this.checkFilter(label)
        cy.get('body').click()
      }
    })
  }

  verifyAllUsers() {
    cy.get(' div[role="gridcell"][col-id="email"]').should('have.length.gt', 2)
  }

  verifyRoleFilterVisible() {
    this.clickAddFilterButton()
    this.checkFilter('Role')
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'accounts-route--role-filter']]).should('be.visible')
  }

  clickOnRoleFilter() {
    cy.get('body').click(0, 0)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'accounts-route--role-filter']]).click()
  }

  selectRoleInRoleFilter(role: string) {
    cy.getFromSelectors([ TestSelectors.components.InputSelectors.input]).click().type(role)
    cy.get(`div[data-testid="basic-picker--gridlistitem"] div[role="gridcell"]:contains("${role}")`).click({ force: true })
    cy.get('body').click(0, 0)
  }

  verifyRoleInGrid(role: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, role]]).should('contain.text', role)
  }

  enterRoleType(role: string) {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.input]).click().type(role)
  }

  verifyNoResultFoundMessageForRoleFilter(message: string) {
    cy.get(pageSelectors.messages.noResultFoundLabel).should('be.visible').and('have.text', message)
  }

  verifyTextRemovedFromRoleTextbox() {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.input]).should('be.empty')
  }

  clickOnLastSignInFilter() {
    cy.getFromSelectors([TestSelectors.components.DatePickerSelectors.customRangeSelector.selectTrigger]).click()
  }

  verifyLastSignInOption(option: string, key: string) {
    cy.getFromSelectors([[TestSelectors.components.ListBoxSelectors.item, key]]).should('contain.text', option)
  }
}

export default UserManagmentPage
