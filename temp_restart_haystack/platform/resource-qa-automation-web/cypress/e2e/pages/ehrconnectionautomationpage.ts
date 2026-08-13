import { TestSelectors } from '@/library-common-resources/testing'

type SelectorTuple =
  | string
  | [string, string]
  | ['agGridCell', string, string]
  | ['agGridHeader', string]
  | ['agGridRow', string]

class EhrConnectionPage {
  private createOrgDomain = Cypress.env('CREATE_ORG_HOST')
  private createOrgPort = Cypress.env('CREATE_ORG_PORT')
  private createOrgDB = Cypress.env('CREATE_ORG_DATABASE')
  private createOrgUsername = Cypress.env('CREATE_ORG_USERNAME')
  private createOrgPassword = Cypress.env('CREATE_ORG_PASSWORD')
  private createOrgAdmin = Cypress.env('TEST_EMAIL')
  private withTokenOrgName: string
  private url = Cypress.env('baseUrl')

  clickEHRConnectionSection() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'side-menu-ehr-connection']
    ]).click()
  }

  verifyEHRConnectionTitle(expectedTitle: string) {
    cy.getFromSelectors([TestSelectors.components.TypographySelectors.pageTitle.root])
      .should('be.visible')
      .invoke('text')
      .then(text => {
        expect(text.trim()).to.eq(expectedTitle)
      })
  }

  verifyPageInstructions(expectedText: string) {
    cy.getFromSelectors([
      TestSelectors.webapp.PageContentSelectors.container,
      TestSelectors.webapp.PageInstructionsSelectors.container
    ])
      .should('be.visible')
      .and('have.text', expectedText)
  }

  clickCreateOrganizationButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'ehr-connection-route-create-organization-button'
      ]
    ])
      .should('be.visible')
      .click()
  }

  verifyCreateOrganizationDialogTitle(expectedTitle: string) {
    cy.getFromSelectors([
      TestSelectors.pages.EhrConnectionRouteSelectors.editOrganizationModal.create.title
    ])
      .should('be.visible')
      .and('have.text', expectedTitle)
  }

  verifyCreateOrganizationDialogDescription(expectedDescription: string) {
    cy.getFromSelectors([
      TestSelectors.pages.EhrConnectionRouteSelectors.editOrganizationModal.create.description
    ]).should('have.text', expectedDescription)
  }

  clickCancelButton() {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.overlay,
      [TestSelectors.components.ButtonSelectors.container, 'Cancel']
    ]).click()
  }

  clickTransferFrequencyDropdown() {
    cy.getFromSelectors([
      [
        TestSelectors.components.SelectSelectors.trigger,
        'edit-organization-modal-transfer-frequency-select'
      ]
    ]).click()
  }

  verifyTransferFrequencyOptions(expectedOptions: string) {
    cy.getFromSelectors([
      TestSelectors.components.SelectSelectors.popover,
      TestSelectors.components.SelectSelectors.listbox,
      [TestSelectors.components.ListBoxSelectors.item, expectedOptions]
    ]).should('be.visible')
  }

  enterInvalidOrganizationName() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-name-field']
    ])
      .clear()
      .type(' ')
  }

  verifyOrganizationNameError(expectedMessage: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-name-field'],
      TestSelectors.components.InputSelectors.errorMessage
    ])
      .scrollIntoView()
      .should('exist')
      .and('contain.text', expectedMessage)
  }

  verifyColumnShouldNotBeEmpty(locator: SelectorTuple[]) {
    cy.getFromSelectors(locator)
      .should('have.length.greaterThan', 0)
      .each($cell => {
        const text = $cell.text().trim()
        expect(text).to.have.length.greaterThan(0)
      })
  }

  verifyLastUpdatedColumnNotEmpty(connectionId: string) {
    this.verifyColumnShouldNotBeEmpty([
      [
        'agGridCell',
        TestSelectors.pages.EhrConnectionRouteSelectors.columns.frequency,
        connectionId
      ]
    ])
  }

  verifyStatusColumnNotEmpty(connectionId: string) {
    this.verifyColumnShouldNotBeEmpty([
      ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.status, connectionId],
      TestSelectors.components.TagSelectors.group.container,
      [TestSelectors.components.TagSelectors.container, 'healthy']
    ])
  }

  randomAlpha(len = 5): string {
    let out = ''
    for (let i = 0; i < len; i++) {
      const code = Math.floor(Math.random() * 26) + 97
      out += String.fromCharCode(code)
    }
    return out
  }

  enterOrganizationName(name: string) {
    this.withTokenOrgName = `${name}_${this.randomAlpha(5)}`
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-name-field']
    ])
      .clear()
      .type(this.withTokenOrgName)

    cy.writeFile('cypress/fixtures/runtime/org.json', {
      withTokenOrgName: this.withTokenOrgName
    }).then(() => {
      try {
        cy.task('log', `Created org name: ${this.withTokenOrgName}`)
      } catch (e) {
        // ignore cy.task error in pipeline
      }
    })
  }

  enterDuplicateOrganizationName(name: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-name-field']
    ]).type(name)
  }

  enterDescription(desc: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-description-field']
    ]).type(desc)
  }

  selectTransferFrequency(freq: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.SelectSelectors.trigger,
        'edit-organization-modal-transfer-frequency-select'
      ]
    ]).click()
    cy.getFromSelectors([
      TestSelectors.components.SelectSelectors.popover,
      TestSelectors.components.SelectSelectors.listbox,
      [TestSelectors.components.ListBoxSelectors.item, freq]
    ]).click()
  }

  selectAdmin() {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'edit-organization-modal-admins-select']
    ]).click()
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.gridlistitem, this.createOrgAdmin]
    ]).click({
      force: true
    })
    cy.getFromSelectors([
      [TestSelectors.components.DialogSelectors.overlay, 'edit-organization-modal-dialog']
    ]).click({ force: true, multiple: true })
  }

  selectVendor(vendor: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.SelectSelectors.trigger,
        'edit-organization-modal-ehr-vendor-select'
      ]
    ]).click()
    cy.getFromSelectors([[TestSelectors.components.ListBoxSelectors.item, vendor]]).click()
  }

  clickNext() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'edit-organization-modal-next-button']
    ]).click()
  }

  verifyEhrDialogVisible() {
    cy.contains('Connect to NextGen Database').should('be.visible')
  }

  enterDomainOrIp() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-domain-field']
    ])
      .clear()
      .type(this.createOrgDomain)
  }

  enterDomainOrIpWithArgument(domain: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-domain-field']
    ])
      .clear()
      .type(domain)
  }

  enterPort() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.wrapper, 'edit-organization-modal-port-field'],
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-port-field'],
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-port-field']
    ])
      .clear()
      .type(this.createOrgPort)
  }

  enterPortWithArgument(port: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.wrapper, 'edit-organization-modal-port-field'],
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-port-field'],
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-port-field']
    ])
      .clear()
      .type(port)
  }

  enterDatabase() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-database-field'],
      TestSelectors.components.FieldSelectors.group,
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-database-field']
    ])
      .clear()
      .type(this.createOrgDB)
  }

  enterUsername() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-username-field'],
      TestSelectors.components.FieldSelectors.group,
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-username-field']
    ])
      .clear()
      .type(this.createOrgUsername)
  }

  enterUsernamWithArgument(username: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-username-field'],
      TestSelectors.components.FieldSelectors.group,
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-username-field']
    ])
      .clear()
      .type(username)
  }

  enterPasswordFromEnv() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-password-field'],
      TestSelectors.components.FieldSelectors.group,
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-password-field']
    ])
      .clear()
      .type(this.createOrgPassword, { parseSpecialCharSequences: false })
  }

  enterIncorrectPassword(password: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-password-field'],
      TestSelectors.components.FieldSelectors.group,
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-password-field']
    ])
      .clear()
      .type(password)
  }

  clickTestConnection() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-test-connection-button'
      ]
    ])
      .should('not.be.disabled')
      .click()
  }

  clickBack() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'edit-organization-modal-back-button']
    ]).click()
  }

  verifyConnectionSuccess() {
    cy.getFromSelectors([
      TestSelectors.pages.EhrConnectionRouteSelectors.editOrganizationModal.connect
        .connectionSuccessMessage
    ])
      .should('be.visible')
      .and('contain.text', 'Connection Success')
  }

  clickCompleteSetupButton() {
    cy.intercept('POST', '**/api/organizations/create**').as('createOrg')

    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-complete-setup-button'
      ]
    ])
      .scrollIntoView()
      .should('be.enabled')
      .click()

    cy.wait('@createOrg').then(interception => {
      const body = interception.response?.body as any
      const id = body?.id

      expect(id, 'org id present').to.be.ok

      const createdAtCET = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }) + ' CET'

      cy.writeFile(
        'cypress/fixtures/runtime/connection.json',
        { id, createdAtCET },
        { log: true }
      ).then(() => {
        try {
          cy.task('log', `Organization created with id=${id} at ${createdAtCET}`)
        } catch (e) {
          // ignore cy.task error in pipeline
        }
      })
    })
  }

  verifyDuplicateOrganizationError(expectedMessage: string) {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.errorMessage])
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', expectedMessage)
  }

  selectDeleteAction() {
    cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
      expect(id).to.be.a('string')

      cy.getFromSelectors([
        ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.actions, id],
        [TestSelectors.pages.EhrConnectionRouteSelectors.rowActionsMenuContainer, id],
        [
          TestSelectors.components.MenuSelectors.basic.trigger,
          'ehr-connection-route-row-actions-menu'
        ]
      ])
        .should('be.visible')
        .click({ force: true })

      cy.getFromSelectors([
        [TestSelectors.components.MenuSelectors.item, 'ehr-connection-route-delete-menu-item']
      ])
        .filter(':visible')
        .should('be.visible')
        .scrollIntoView()
        .click({ force: true })
    })
  }

  selectTestConnectionAction(connectionId: string) {
    cy.getFromSelectors([
      ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.actions, connectionId],
      [TestSelectors.pages.EhrConnectionRouteSelectors.rowActionsMenuContainer, connectionId],
      [
        TestSelectors.components.MenuSelectors.basic.trigger,
        'ehr-connection-route-row-actions-menu'
      ]
    ])
      .should('be.visible')
      .click({ force: true })

    cy.getFromSelectors([
      [
        TestSelectors.components.MenuSelectors.item,
        'ehr-connection-route-test-connection-menu-item'
      ]
    ])
      .filter(':visible')
      .should('be.visible')
      .scrollIntoView()
      .click({ force: true })
  }

  selectTestAction() {
    cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
      expect(id).to.be.a('string')

      cy.getFromSelectors([
        ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.actions, id],
        [TestSelectors.pages.EhrConnectionRouteSelectors.rowActionsMenuContainer, id],
        [
          TestSelectors.components.MenuSelectors.basic.trigger,
          'ehr-connection-route-row-actions-menu'
        ]
      ])
        .should('be.visible')
        .click({ force: true })

      cy.getFromSelectors([
        [
          TestSelectors.components.MenuSelectors.item,
          'ehr-connection-route-test-connection-menu-item'
        ]
      ])
        .filter(':visible')
        .should('be.visible')
        .scrollIntoView()
        .click({ force: true })
    })
  }

  selectEditAction() {
    cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
      expect(id).to.be.a('string')

      cy.getFromSelectors([
        ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.actions, id],
        [TestSelectors.pages.EhrConnectionRouteSelectors.rowActionsMenuContainer, id],
        [
          TestSelectors.components.MenuSelectors.basic.trigger,
          'ehr-connection-route-row-actions-menu'
        ]
      ])
        .should('be.visible')
        .click({ force: true })

      cy.getFromSelectors([
        [TestSelectors.components.MenuSelectors.item, 'ehr-connection-route-edit-menu-item']
      ])
        .filter(':visible')
        .should('be.visible')
        .scrollIntoView()
        .click({ force: true })
    })
  }

  verifyDeleteOrganizationDialogVisible() {
    cy.getFromSelectors([
      [TestSelectors.components.DialogSelectors.content, 'delete-organization-modal-dialog']
    ]).should('be.visible')
  }

  confirmDeleteNext() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'delete-organization-modal-next-button']
    ]).click()
  }

  verifyDeleteButtonDisabled() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-organization-modal-delete-button'
      ]
    ]).should('be.disabled')
  }

  verifyDeleteButtonEnabled() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-organization-modal-delete-button'
      ]
    ]).should('not.be.disabled')
  }

  enterDeleteConfirmationText(deleteText: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.container,
        'delete-organization-modal-confirm-text-field'
      ],
      TestSelectors.components.FieldSelectors.group,
      [
        TestSelectors.components.InputSelectors.input,
        'delete-organization-modal-confirm-text-field'
      ]
    ])
      .clear()
      .type(deleteText)
  }

  clickDeleteOrganizationButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-organization-modal-delete-button'
      ]
    ]).click()
  }

  verifyToast() {
    cy.getFromSelectors([TestSelectors.webapp.ToastSelectors.title]).should('be.visible')
  }

  verifyColorForHealthyStatus() {
    cy.get('div.' + Cypress.$.escapeSelector('bg-[#DDF8DE]')).should('be.visible')
  }

  clickOnOrgDropdown() {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'organization-picker']
    ]).click()
  }

  enterOrgNameinFilterTextbox(orgName: string) {
    cy.getFromSelectors([
      TestSelectors.components.PopoverSelectors.content,
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.wrapper,
      TestSelectors.components.FieldSelectors.group,
      TestSelectors.components.InputSelectors.input
    ])
      .click()
      .type(orgName)
  }

  verifyOrgNameInList(orgName: string) {
    cy.get('[data-testid="basic-picker--gridlistitem"] > div').then($cells => {
      const cellTexts = $cells.map((i, el) => Cypress.$(el).text().trim()).get()

      expect(cellTexts.includes(orgName.trim()), `User "${orgName}" found in the list`).to.be.true
    })
  }

  verifyErrorMessage(errorMessage: string) {
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.noResults])
      .should('be.visible')
      .and('have.text', errorMessage)
  }

  verifyInvalidDeleteErrorText(expected: string) {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.errorMessage])
      .should('be.visible')
      .and('have.text', expected)
  }

  clickOnEhrConnection(connectionName: string) {
    cy.getFromSelectors([
      ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.name, connectionName]
    ]).click()
  }

  deleteEhrFromAPI() {
    cy.readFile('cypress/fixtures/runtime/connection.json')
      .should(Cypress._.noop)
      .then((jsonMaybe: { id?: string } | null) => {
        if (!jsonMaybe || !jsonMaybe.id) {
          cy.log('connection.json missing or no id, skipping delete')
          return
        }

        return cy.request({
          method: 'DELETE',
          url: `${this.url}/api/organizations/${jsonMaybe.id}`,
          headers: { 'Content-Type': 'application/json' },
          failOnStatusCode: false
        })
      })
      .then(() => {
        return cy.writeFile('cypress/fixtures/runtime/connection.json', {})
      })
  }

  verifyEditOrgnizationTitle() {
    cy.getFromSelectors([
      TestSelectors.pages.EhrConnectionRouteSelectors.editOrganizationModal.create.title
    ]).should('be.visible')
  }

  verifyEditOrgName(orgName: string) {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'confirm-org-name']])
      .invoke('val')
      .should('include', orgName)
  }

  verifyEditTransferFrequency(frequency: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'confirm-transfer-frequency']
    ])
      .invoke('val')
      .should('include', frequency)
  }

  verifyOrgNameOnListPage(orgName: string) {
    cy.contains('div[col-id="name"][role="gridcell"] span', orgName).should('be.visible')
  }

  clickSaveChangesButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-complete-setup-button'
      ]
    ]).click()
  }

  clickOnTestConnectionAndValidateError(error: string) {
    const validateConnectionStatus = (alias, allowedStatusCodes = []) => {
      cy.wait(alias).its('response.statusCode').should('be.oneOf', allowedStatusCodes)
    }

    cy.intercept('POST', '**/api/connections/test-connection**').as('testConnection')

    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-test-connection-button'
      ]
    ])
      .should('not.be.disabled')
      .click()

    validateConnectionStatus('@testConnection', [502, 401])

    cy.getFromSelectors([
      TestSelectors.pages.EhrConnectionRouteSelectors.editOrganizationModal.connect
        .connectionErrorTitle
    ])
      .should('be.visible')
      .and('contain.text', error)
  }

  clickOnEditFromTestConnection() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-edit-connection-button'
      ]
    ]).click()
  }

  clickOnSaveChangesFromTestConnection() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-save-connection-button'
      ]
    ]).click()
  }

  clickOnKabobMenu(connection: string) {
    cy.getFromSelectors([
      ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.actions, connection],
      [TestSelectors.pages.EhrConnectionRouteSelectors.rowActionsMenuContainer, connection],
      [
        TestSelectors.components.MenuSelectors.basic.trigger,
        'ehr-connection-route-row-actions-menu'
      ]
    ])
      .should('be.visible')
      .click({ force: true })
  }

  clickOnKabobMenuForNewlyCreatedEHR() {
    cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
      expect(id).to.be.a('string')

      cy.getFromSelectors([
        ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.actions, id],
        [TestSelectors.pages.EhrConnectionRouteSelectors.rowActionsMenuContainer, id],
        [
          TestSelectors.components.MenuSelectors.basic.trigger,
          'ehr-connection-route-row-actions-menu'
        ]
      ]).then($el => {
        if (!Cypress.dom.isVisible($el)) {
          cy.wrap($el).scrollIntoView()
        }

        cy.wrap($el).should('be.visible').click({ force: true })
      })
    })
  }

  verifyNotesLabel(label: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.MenuSelectors.item,
        'ehr-connection-route-ehr-note-toggle-menu-item'
      ]
    ]).should('have.text', label)
  }

  clickOnEHRNotesOption() {
    cy.getFromSelectors([
      [
        TestSelectors.components.MenuSelectors.item,
        'ehr-connection-route-ehr-note-toggle-menu-item'
      ]
    ]).click()
  }

  verifyNoteDialogBoxTitle(title: string) {
    cy.getFromSelectors([
      [TestSelectors.components.DialogSelectors.title, 'ehr-notes-modal-dialog']
    ]).should('have.text', title)
  }

  verifyNotesDialogboxDesc(desc: string) {
    cy.getFromSelectors([
      [TestSelectors.components.DialogSelectors.content, 'ehr-notes-modal-dialog']
    ]).should('contains.text', desc)
  }

  verifyNotesButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'ehr-notes-modal-confirm-button']
    ])
      .should('be.visible')
      .and('be.enabled')
  }

  VerifyNotesCancelButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'ehr-notes-modal-cancel-button']
    ])
      .should('be.visible')
      .and('be.enabled')
  }

  clickOnCancelButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'ehr-notes-modal-cancel-button']
    ]).click()
  }

  ClickOnNotesButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'ehr-notes-modal-confirm-button']
    ]).click()
  }

  verifyNotesDialogClose() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'ehr-notes-modal-confirm-button']
    ]).should('not.exist')
  }

  clickOnTestConnectionCancelButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'edit-organization-modal-cancel-button']
    ]).click()
  }

  verifyTestConnectionDialogClose() {
    cy.getFromSelectors([
      TestSelectors.pages.EhrConnectionRouteSelectors.editOrganizationModal.connect
        .connectionErrorTitle
    ]).should('not.exist')
  }

  clickOnTestConnectionButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-test-connection-button'
      ]
    ])
      .should('not.be.disabled')
      .click()
  }

  verifyIpErrorMessage(message: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-domain-field'],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('have.text', message)
  }

  verifyPortErrorMessage(message: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-port-field'],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('have.text', message)
  }

  waitForLoadingAnimationDisappear() {
    cy.get("[data-testid='loading-animation']", { timeout: 30_000 }).should('not.exist')
  }

  verifyLoadingAnimation() {
    cy.get("[data-testid='loading-animation']").should('be.visible')
  }

  verifyUsernameErrorMessage(message: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-username-field'],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('have.text', message)
  }

  verifypasswordErrorMessage(message: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'edit-organization-modal-password-field'],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('have.text', message)
  }

  clickOnContactSupportLink() {
    cy.getFromSelectors([
      [TestSelectors.components.ExternalLinkSelectors.container, 'contact-support']
    ])
      .invoke('removeAttr', 'target')
      .click()
  }

  verifyAilevateSupportPage() {
    cy.origin('https://ailevate.com', () => {
      const ailevatePage = 'h1.elementor-heading-title'
      cy.get(ailevatePage).should('be.visible')
    })
  }

  verifyStatusCode(statusCode: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.AccordionSelectors.trigger,
        'edit-organization-modal-advanced-accordion-trigger'
      ]
    ])
      .should('be.visible')
      .and('contain.text', statusCode)
  }

  clickStatusCodeButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.AccordionSelectors.trigger,
        'edit-organization-modal-advanced-accordion-trigger'
      ]
    ]).click()
  }

  verifyReasonForConnectionFail(reasonMessage: string) {
    cy.get('[data-testid-key="edit-organization-modal-advanced-accordion-content"] > div > div')
      .should('be.visible')
      .and('have.text', reasonMessage)
  }

  verifyEmptyOrgName() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-name-field']
    ]).should('be.empty')
  }

  clickBackButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'edit-organization-modal-back-button']
    ]).click()
  }

  verifySelectFrequency(frequency: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.SelectSelectors.trigger,
        'edit-organization-modal-transfer-frequency-select'
      ]
    ]).should('have.text', frequency)
  }

  verifyDomainOrIpEmpty() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-domain-field']
    ]).should('be.empty')
  }

  verifyCloseEhrConnectionModal() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'edit-organization-modal-next-button']
    ]).should('not.exist')
  }

  verifyEhrErrorTitle(errorTitle: string) {
    cy.get('[data-testid-key="edit-organization-modal-dialog"] div.flex-1 > div.font-bold').should(
      'have.text',
      errorTitle
    )
  }

  verifyEHrErroDesc(errorDesc: string) {
    cy.get('[data-testid-key="edit-organization-modal-dialog"] div.flex-1 > p.pt-2').should(
      'have.text',
      errorDesc
    )
  }

  clickOnCompleteSetupButtonWithInterceptApi() {
    cy.intercept('**/api/organizations/create**', {
      statusCode: 500,
      body: {}
    }).as('failedCreateEhr')

    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-complete-setup-button'
      ]
    ])
      .scrollIntoView()
      .should('be.enabled')
      .click()
  }

  verifyCreateEhrInList() {
    cy.get('div[role="row"] div[role="gridcell"][col-id="name"] span').then($cells => {
      const names = [...$cells].map(c => c.innerText.trim().toLowerCase())
      expect(names).to.include(this.withTokenOrgName.toLowerCase())
    })
  }

  verifyOrgNameDisabledInCompleteSetupDialog() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'confirm-org-name']
    ]).shouldBeDisabled()
  }

  verifyTransferFrequencyDisabledInCompleteSetupDialog() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'confirm-transfer-frequency']
    ]).shouldBeDisabled()
  }

  verifyDescriptionDisabledInCompleteSetupDialog() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'confirm-description']
    ]).shouldBeDisabled()
  }

  verifyAdminDisabledInCompleteSetupDialog() {
    cy.getFromSelectors([
      [TestSelectors.components.DialogSelectors.overlay, 'edit-organization-modal-dialog'],
      TestSelectors.components.PickerSelectors.container,
      TestSelectors.components.PickerSelectors.button
    ]).shouldBeDisabled()
  }

  verifyVendorDisabledInCompleteSetupDialog() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'confirm-ehr-vendor']
    ]).shouldBeDisabled()
  }

  verifyDomainOrIpDisabledInCompleteSetupDialog() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'confirm-domain-or-ip']
    ]).shouldBeDisabled()
  }

  verifyPortDisabledInCompleteSetupDialog() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'confirm-port']
    ]).shouldBeDisabled()
  }

  verifyDatabaseDisabledInCompleteSetupDialog() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'confirm-database']
    ]).shouldBeDisabled()
  }

  verifyUsernameDisabledInCompleteSetupDialog() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'confirm-username']
    ]).shouldBeDisabled()
  }

  verifyPasswordDisabledInCompleteSetupDialog() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'confirm-password']
    ]).shouldBeDisabled()
  }

  verifyDomainOrIpDisabled() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-domain-field']
    ]).shouldBeDisabled()
  }

  clickOnXButtonInAssignOrCreateAdminsField() {
    cy.getFromSelectors([TestSelectors.components.TagSelectors.removeButton]).click()
  }

  verifyAdminEmailRemoved(email: string) {
    cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, email]]).should(
      'not.exist'
    )
  }

  clickOnFieldXButtonInAssignOrCreateAdminsField() {
    cy.getFromSelectors([
      [
        TestSelectors.components.PickerSelectors.clearButton,
        'edit-organization-modal-admins-select'
      ]
    ]).click()
  }

  verifyAdminEmailPresent(email: string) {
    cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, email]]).should(
      'be.visible'
    )
  }

  enterEmailAndSelectAdmin(email: string) {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'edit-organization-modal-admins-select']
    ]).click()

    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.wrapper,
      TestSelectors.components.FieldSelectors.group,
      TestSelectors.components.InputSelectors.input
    ]).type(email)

    cy.get('[data-testid="basic-picker--no-results"] button').click()

    cy.get('body').click(0, 0)
  }

  verifyCreateStepNumberAndName(stepNumber: string, stepName: string) {
    cy.getFromSelectors([
      [TestSelectors.webapp.OrganizationStepsSelectors.stepNumber, 'create']
    ]).should('have.text', stepNumber)
    cy.getFromSelectors([
      [TestSelectors.webapp.OrganizationStepsSelectors.stepName, 'create']
    ]).should('have.text', stepName)
  }

  verifyConnectStepNumberAndName(stepNumber: string, stepName: string) {
    cy.getFromSelectors([
      [TestSelectors.webapp.OrganizationStepsSelectors.stepNumber, 'connect']
    ]).should('have.text', stepNumber)
    cy.getFromSelectors([
      [TestSelectors.webapp.OrganizationStepsSelectors.stepName, 'connect']
    ]).should('have.text', stepName)
  }

  verifyConfirmStepNumberAndName(stepNumber: string, stepName: string) {
    cy.getFromSelectors([
      [TestSelectors.webapp.OrganizationStepsSelectors.stepNumber, 'confirm']
    ]).should('have.text', stepNumber)
    cy.getFromSelectors([
      [TestSelectors.webapp.OrganizationStepsSelectors.stepName, 'confirm']
    ]).should('have.text', stepName)
  }

  enterEmailInAdminFieldSearchBox(email: string) {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'edit-organization-modal-admins-select']
    ]).click()

    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.wrapper,
      TestSelectors.components.FieldSelectors.group,
      TestSelectors.components.InputSelectors.input
    ]).type(email)
  }

  verifyNoResultsInAdminDropdown(expectedMessage: string) {
    cy.get('[data-testid="basic-picker--dialog"] div:nth-child(2) span.text-sm').and(
      'have.text',
      expectedMessage
    )
  }

  verifyNextButtonNotPresent() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'edit-organization-modal-next-button']
    ]).should('not.exist')
  }

  verifyNextButtonPresent() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'edit-organization-modal-next-button']
    ]).should('be.visible')
  }

  verifyTestConnectionButtonPresent() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-test-connection-button'
      ]
    ]).should('be.visible')
  }

  verifyDomainOrIpValue(value: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-domain-field']
    ])
      .invoke('val')
      .should('include', value)
  }

  verifyPortValue(value: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-port-field']
    ])
      .invoke('val')
      .should('include', value)
  }

  verifyDatabaseValue(value: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-database-field']
    ])
      .invoke('val')
      .should('include', value)
  }

  verifyUsernameValue(value: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-username-field']
    ])
      .invoke('val')
      .should('include', value)
  }

  verifyPasswordEmptyInEditEhrConnection() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-password-field']
    ]).should('be.empty')
  }

  toBase64(password: string): string {
    return btoa(password)
  }

  orgId: string
  connectionName: string
  encodedPassword = this.toBase64(this.createOrgPassword)

  private getCreateOrganizationBody(userData: any) {
    return {
      name: 'Automation Organization ' + this.randomAlpha(),
      description: 'This is a test organization created by API Automation',
      ehr_vendor_id: 'nextgen',
      administrators: [userData.email],
      connection: {
        name: 'Automation Connection ' + this.randomAlpha(),
        type: 'sql',
        frequency: 'hourly',
        config: {
          type: 'sql',
          host: this.createOrgDomain,
          port: Number(this.createOrgPort),
          user: this.createOrgUsername,
          password: this.encodedPassword,
          database: this.createOrgDB
        }
      }
    }
  }

  createEHRFromAPI() {
    return cy.readFile('cypress/fixtures/runtime/user.json').then(userData => {
      const body = this.getCreateOrganizationBody(userData)

      return cy
        .getCookie('connect.sid')
        .should('exist')
        .then(cookie => {
          return cy.request({
            method: 'POST',
            url: `${this.url}/api/organizations/create`,
            headers: {
              Cookie: `${cookie!.name}=${cookie!.value}`,
              'Content-Type': 'application/json'
            },
            body
          })
        })
        .then(response => {
          // ✅ Debug logging
          cy.log(`Status: ${response.status}`)
          cy.log(`Response: ${JSON.stringify(response.body)}`)
          console.error('Full API response:', response)

          if (response.status !== 200) {
            cy.log(`❌ Request failed with status ${response.status}`)
            cy.log(`Error: ${JSON.stringify(response.body, null, 2)}`)
          }

          // Extract organization id from response
          const id = response.body?.id
          expect(id, 'org id present').to.be.ok

          this.orgId = id
          this.connectionName = response.body?.name

          // Log and save org info to fixture
          return cy
            .log(`org_id: ${this.orgId}`)
            .log(`connection_name: ${this.connectionName}`)
            .then(() => {
              return cy.writeFile(
                'cypress/fixtures/runtime/connection.json',
                { id: this.orgId },
                { log: true }
              )
            })
        })
    })
  }

  updateClaimsFile() {
    return cy.readFile('cypress/fixtures/runtime/claim.json').then((claim: any) => {
      claim.organization_id = this.orgId
      return cy.writeFile('cypress/fixtures/runtime/claim.json', claim, { log: true })
    })
  }

  createEHRAndUpdateClaims() {
    return this.createEHRFromAPI().then(() => {
      return this.updateClaimsFile()
    })
  }

  applyEhrConnectionFilter() {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'organization-picker']
    ]).click()
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.showAllOption]).click()
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string')
      cy.getFromSelectors([
        TestSelectors.components.PickerSelectors.dialog,
        TestSelectors.components.InputSelectors.wrapper,
        TestSelectors.components.FieldSelectors.group,
        TestSelectors.components.InputSelectors.input
      ])
        .click()
        .clear()
        .type(this.connectionName)
    })
    cy.getFromSelectors([TestSelectors.components.CheckboxSelectors.input]).click()
    cy.get('body').click(0, 0)
  }
}

export default EhrConnectionPage
