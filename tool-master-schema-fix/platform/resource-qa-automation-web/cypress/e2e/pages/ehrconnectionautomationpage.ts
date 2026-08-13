import { TestSelectors } from '@/library-common-resources/testing'
import APIHelper from '../utils/apihelper'
import {
  closeFilterPopover,
  ensureFilterPopoverOpen,
  openPickerFilter,
  sharedDataGridFilterPopoverConfig
} from '../utils/filterpopoverhelper'

type SelectorTuple =
  | string
  | [string, string]
  | ['agGridCell', string, string]
  | ['agGridHeader', string]
  | ['agGridRow', string]

const apiHelper = new APIHelper()

class EhrConnectionPage {
  private createOrgDomain = Cypress.expose('CREATE_ORG_HOST')
  private createOrgPort = Cypress.expose('CREATE_ORG_PORT')
  private createOrgDB = Cypress.expose('CREATE_ORG_DATABASE')
  private createOrgUsername = Cypress.expose('CREATE_ORG_USERNAME')
  private createOrgPassword = Cypress.expose('CREATE_ORG_PASSWORD')
  private smbFilePath =
    `\\\\${Cypress.expose('SMB_CONNECTION_HOST') as string}\\${Cypress.expose('SMB_CONNECTION_SHARE') as string}`
  private smbUsername = Cypress.expose('SMB_CONNECTION_USER')
  private smbPassword = Cypress.expose('SMB_CONNECTION_PASSWORD')
  private smbHost = Cypress.expose('SMB_CONNECTION_HOST')
  private smbPort = Cypress.expose('SMB_PORT')
  private smbShare = Cypress.expose('SMB_CONNECTION_SHARE')
  private athenaBaseUrl = Cypress.expose('ATHENA_BASE_URL')
  private athenaClientId = Cypress.expose('ATHENA_CLIENT_ID')
  private athenaClientSecret = Cypress.expose('ATHENA_CLIENT_SECRET')
  private withTokenOrgName: string = ''
  private url = Cypress.expose('APP_URL')
  private buildId = Cypress.expose('build_id')

  private ehrOrganizationFilterKey = TestSelectors.pages.EhrConnectionRouteSelectors.columns.name

  private openRowActionsMenu(connectionId: string) {
    const triggerSelectors: SelectorTuple[] = [
      ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.actions, connectionId],
      [TestSelectors.pages.EhrConnectionRouteSelectors.rowActionsMenuContainer, connectionId],
      TestSelectors.components.MenuSelectors.basic.trigger
    ]

    cy.openBasicMenuTrigger(triggerSelectors)
  }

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
      [
        TestSelectors.components.TypographySelectors.heading.root,
        'edit-organization-modal-create-title'
      ]
    ])
      .should('be.visible')
      .and('have.text', expectedTitle)
  }

  verifyCreateOrganizationDialogDescription(expectedDescription: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.paragraph.root,
        'edit-organization-modal-create-description'
      ]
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

  verifyLastUpdatedColumnNotEmpty(_connectionId?: string) {
    cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
      expect(id).to.be.a('string')
      this.verifyColumnShouldNotBeEmpty([
        ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.frequency, id]
      ])
    })
  }

  verifyStatusColumnNotEmpty() {
    cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
      expect(id).to.be.a('string')

      this.verifyColumnShouldNotBeEmpty([
        ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.status, id],
        TestSelectors.components.TagSelectors.group.container,
        [TestSelectors.components.TagSelectors.container, 'healthy']
      ])
    })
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
    this.withTokenOrgName = `${name}_${this.randomAlpha(5)}_build${this.buildId}`
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-name-field']
    ])
      .clear()
      .type(this.withTokenOrgName)

    cy.writeFile('cypress/fixtures/runtime/org.json', {
      withTokenOrgName: this.withTokenOrgName
    }).then(() => {
      try {
        apiHelper.logToPipeline(`Created org name: ${this.withTokenOrgName}`)
      } catch (_error) {
        // ignore apiHelper.logToPipeline error in pipeline
      }
    })
  }

  enterDuplicateOrganizationName() {
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string')
      cy.getFromSelectors([
        [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-name-field']
      ]).type(withTokenOrgName)
    })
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
    cy.fixture('runtime/user.json').then(user => {
      const adminEmail = user.email

      cy.getFromSelectors([
        [TestSelectors.components.PickerSelectors.button, 'edit-organization-modal-admins-select']
      ]).click()

      cy.getFromSelectors([
        TestSelectors.components.PickerSelectors.dialog,
        TestSelectors.components.InputSelectors.wrapper,
        TestSelectors.components.FieldSelectors.group,
        TestSelectors.components.InputSelectors.input
      ]).type(adminEmail)

      cy.getFromSelectors([
        [TestSelectors.components.PickerSelectors.gridlistitem, adminEmail]
      ]).click({ force: true })

      cy.get('body').click(0, 0)
    })
  }

  selectVendor(vendor: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.SelectSelectors.trigger,
        'edit-organization-modal-ehr-vendor-select'
      ]
    ]).click()
    cy.getFromSelectors([[TestSelectors.components.ListBoxSelectors.item, vendor]])
      .should('be.visible')
      .click()
  }

  clickNext() {
    cy.get('body').then($body => {
      const tryAgainButtonSelector = TestSelectors.helpers.buildDomPathFromTSPath([
        [
          TestSelectors.components.ButtonSelectors.container,
          'edit-organization-modal-try-again-button'
        ]
      ])

      if ($body.find(tryAgainButtonSelector).length > 0) {
        cy.get(tryAgainButtonSelector).shouldNotBeDisabled().click()
        cy.getFromSelectors([
          [
            TestSelectors.components.ButtonSelectors.container,
            'edit-organization-modal-next-button'
          ]
        ])
          .shouldNotBeDisabled()
          .click()
        return
      }

      cy.getFromSelectors([
        [TestSelectors.components.ButtonSelectors.container, 'edit-organization-modal-next-button']
      ])
        .shouldNotBeDisabled()
        .click()
    })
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
      .shouldNotBeDisabled()
      .click()
  }

  clickBack() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'edit-organization-modal-back-button']
    ]).click()
  }

  verifyConnectionMessage(message: string) {
    cy.getFromSelectors([TestSelectors.components.AlertSelectors.header])
      .should('be.visible')
      .and('contain.text', message)
  }

  clickCompleteSetupButton() {
    cy.intercept('POST', '**/api/organizations/multiconnection/create**').as('createOrg')

    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-complete-setup-button'
      ]
    ])
      .scrollIntoView()
      .shouldNotBeDisabled()
      .click()

    cy.wait('@createOrg').then(interception => {
      const body = interception.response?.body as any
      const id = body?.id

      expect(id, 'org id present').to.be.ok

      const createdAtCET = `${new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Paris' })} CET`

      cy.writeFile(
        'cypress/fixtures/runtime/connection.json',
        { id, createdAtCET },
        { log: true }
      ).then(() => {
        try {
          apiHelper.logToPipeline(`Organization created with id=${id} at ${createdAtCET}`)
        } catch (_error) {
          // ignore apiHelper.logToPipeline error in pipeline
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

      this.openRowActionsMenu(id)

      cy.getFromSelectors([
        [TestSelectors.components.MenuSelectors.item, 'ehr-connection-route-delete-menu-item']
      ])
        .filter(':visible')
        .should('be.visible')
        .scrollIntoView()
        .click({ force: true })
    })
  }

  selectTestAction() {
    cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
      expect(id).to.be.a('string')

      this.openRowActionsMenu(id)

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

      this.openRowActionsMenu(id)

      cy.getFromSelectors([
        [TestSelectors.components.MenuSelectors.item, 'ehr-connection-route-edit-menu-item']
      ])
        .filter(':visible')
        .should('be.visible')
        .and('have.attr', 'data-focused')

      cy.press(Cypress.Keyboard.Keys.ENTER)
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
    ]).shouldBeDisabled()
  }

  verifyDeleteButtonEnabled() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-organization-modal-delete-button'
      ]
    ]).shouldNotBeDisabled()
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
    cy.getFromSelectors([TestSelectors.components.ToastSelectors.title]).should('be.visible')
  }

  verifyColorForHealthyStatus() {
    cy.get(`div.${Cypress.$.escapeSelector('bg-[#DDF8DE]')}`).should('be.visible')
  }

  clickOnOrgDropdown() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
    cy.getFromSelectors([
      TestSelectors.components.FilterPopoverSelectors.popover,
      [TestSelectors.components.PickerSelectors.button, this.ehrOrganizationFilterKey]
    ]).click()
  }

  enterOrgNameinFilterTextbox() {
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string')
      cy.getFromSelectors([
        TestSelectors.components.PopoverSelectors.content,
        TestSelectors.components.PickerSelectors.dialog,
        TestSelectors.components.InputSelectors.wrapper,
        TestSelectors.components.FieldSelectors.group,
        TestSelectors.components.InputSelectors.input
      ])
        .click()
        .type(withTokenOrgName)
    })
  }

  enterOrgNameinFilterTextboxWithoutToken(orgName: string) {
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

  verifyOrgNameInList() {
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string')
      cy.get(
        `div[role="row"] div[role="gridcell"][col-id="${this.ehrOrganizationFilterKey}"]`
      ).then($cells => {
        const cellTexts = $cells.map((_index, el) => Cypress.$(el).text().trim()).get()

        expect(
          cellTexts.includes(withTokenOrgName.trim()),
          `"${withTokenOrgName}" found in the list`
        ).to.be.true
      })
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

  clickOnEhrConnection() {
    cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
      expect(id).to.be.a('string')
      cy.getFromSelectors([
        ['agGridCell', TestSelectors.pages.EhrConnectionRouteSelectors.columns.name, id]
      ]).click()
    })
  }

  deleteEhrFromAPI(): Cypress.Chainable {
    return cy
      .readFile<{ id?: string }>('cypress/fixtures/runtime/connection.json', { timeout: 5000 })
      .then(jsonMaybe => {
        if (!jsonMaybe?.id) {
          apiHelper.logToPipeline('No EHR id found, skipping delete')
          return
        }

        apiHelper.logToPipeline(`Deleting organization: ${jsonMaybe.id}`)

        return cy.request({
          method: 'DELETE',
          url: `${this.url}/api/organizations/${jsonMaybe.id}`,
          headers: {
            'Content-Type': 'application/json'
          },
          failOnStatusCode: false,
          timeout: 30000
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
    cy.getFromSelectors([
      [
        TestSelectors.components.FormDisplaySelectors.field.value,
        'edit-organization-modal-name-field'
      ]
    ])
      .should('be.visible')
      .and('contain.text', orgName)
  }

  verifyEditTransferFrequency(frequency: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.FormDisplaySelectors.field.value,
        'edit-organization-modal-transfer-frequency-select'
      ]
    ]).should('contain.text', frequency)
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
    const validateConnectionStatus = (alias: string, allowedStatusCodes: number[] = []) => {
      cy.wait(alias).its('response.statusCode').should('be.oneOf', allowedStatusCodes)
    }

    cy.intercept('POST', '**/api/connections/test-connection**').as('testConnection')

    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-test-connection-button'
      ]
    ])
      .shouldNotBeDisabled()
      .click()

    this.waitForLoadingAnimationDisappear()

    validateConnectionStatus('@testConnection', [502, 401])

    cy.getFromSelectors([TestSelectors.components.AlertSelectors.header])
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

  clickOnKabobMenuForNewlyCreatedEHR() {
    cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
      expect(id).to.be.a('string')

      this.openRowActionsMenu(id)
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
      .shouldNotBeDisabled()
  }

  VerifyNotesCancelButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'ehr-notes-modal-cancel-button']
    ])
      .should('be.visible')
      .shouldNotBeDisabled()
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

  clickOnTestConnectionXButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'Close']]).click()
  }

  verifyTestConnectionDialogClose() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'cancel-database']
    ]).should('not.exist')
  }

  clickOnTestConnectionButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-test-connection-button'
      ]
    ])
      .shouldNotBeDisabled()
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
    cy.get("[data-testid='loading-animation']", { timeout: 24_0_000 }).should('not.exist')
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

  verifyStatusCode(statusCode: string) {
    cy.get('[data-testid-key="code-block-accordion"] button > div')
      .should('be.visible')
      .and('contain.text', statusCode)
  }

  verifyReasonForConnectionFail(reasonMessage: string) {
    cy.get('[data-testid="accordion--content"] pre')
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

  clickOnCompleteSetupButtonWithInterceptApi() {
    cy.intercept('**/api/organizations/multiconnection/create**', {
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
      .shouldNotBeDisabled()
      .click()
  }

  verifyCreateEhrInList() {
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string')
      cy.get('div[role="row"] div[role="gridcell"][col-id="name"] span', { timeout: 10000 }).then(
        $cells => {
          const names = [...$cells].map(c => c.innerText.trim().toLowerCase())
          expect(names).to.include(withTokenOrgName.toLowerCase())
        }
      )
    })
  }

  verifyDomainOrIpDisabled() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'edit-organization-modal-domain-field']
    ]).shouldBeDisabled()
  }

  clickOnXButtonInAssignOrCreateAdminsField() {
    cy.getFromSelectors([TestSelectors.components.TagSelectors.removeButton]).click()
  }

  verifyAdminEmailRemoved(_email?: string) {
    cy.fixture('runtime/user.json').then(user => {
      const adminEmail = user.email
      cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, adminEmail]]).should(
        'not.exist'
      )
    })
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

  enterEmailAndSelectAdmin() {
    apiHelper.createInternalUser()

    cy.fixture('runtime/user.json').then(user => {
      const adminEmail = user.email

      cy.getFromSelectors([
        [TestSelectors.components.PickerSelectors.button, 'edit-organization-modal-admins-select']
      ]).click()

      cy.getFromSelectors([
        TestSelectors.components.PickerSelectors.dialog,
        TestSelectors.components.InputSelectors.wrapper,
        TestSelectors.components.FieldSelectors.group,
        TestSelectors.components.InputSelectors.input
      ]).type(adminEmail)

      cy.get('[data-testid="basic-picker--no-results"] button').click()

      cy.get('body').click(0, 0)
    })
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

  enterEmailInAdminFieldSearchBox() {
    cy.fixture('runtime/user.json').then(user => {
      const adminEmail = user.email
      cy.getFromSelectors([
        [TestSelectors.components.PickerSelectors.button, 'edit-organization-modal-admins-select']
      ]).click()

      cy.getFromSelectors([
        TestSelectors.components.PickerSelectors.dialog,
        TestSelectors.components.InputSelectors.wrapper,
        TestSelectors.components.FieldSelectors.group,
        TestSelectors.components.InputSelectors.input
      ]).type(adminEmail)
    })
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
    return btoa(
      encodeURIComponent(password).replace(/%([0-9A-F]{2})/g, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16))
      )
    )
  }

  private getCreateOrganizationBody(userData: any) {
    return {
      name: `UI Automation ${this.randomAlpha()}_build${this.buildId}`,
      description: 'This is a test organization created by API Automation',
      ehr_vendor_id: 'nextgen',
      administrators: [userData.email],
      connections: [
        {
          name: 'Next Gen Connection',
          type: 'sql',
          frequency: 'hourly',
          config: {
            type: 'sql',
            host: this.createOrgDomain,
            port: Number(this.createOrgPort),
            user: this.createOrgUsername,
            password: this.toBase64(this.createOrgPassword),
            database: this.createOrgDB
          }
        },
        {
          name: 'File Share Connection',
          type: 'smb',
          frequency: 'hourly',
          config: {
            type: 'smb',
            host: this.smbHost,
            port: Number(this.smbPort),
            user: this.smbUsername,
            password: this.toBase64(this.smbPassword),
            share: this.smbShare
          }
        }
      ]
    }
  }

  private getAthenaOrganizationBody(userData: any) {
    return {
      name: `UI Automation ${this.randomAlpha()}_build${this.buildId}`,
      description: 'This is a test athena organization created by API/UI Automation',
      ehr_vendor_id: 'athena',
      administrators: [userData.email],
      connections: [
        {
          name: 'Athena API Connection',
          type: 'api',
          frequency: 'hourly',
          config: {
            type: 'api',
            url: this.athenaBaseUrl + '/v1/195900',
            headers: {
              Accept: 'application/json'
            },
            auth: {
              type: 'oauth2_client_credentials',
              token_url: 'https://api.preview.platform.athenahealth.com/oauth2/v1/token',
              client_id: this.athenaClientId,
              client_secret: this.athenaClientSecret,
              token_endpoint_auth_method: 'client_secret_basic',
              scopes: ['athena/service/Athenanet.MDP.*']
            },
            test: {
              method: 'GET',
              path: 'ping',
              timeout_seconds: 10,
              expected_statuses: [200, 201, 202, 204]
            }
          }
        }
      ]
    }
  }

  createEHRFromAPI(
    bodyBuilder: (userData: any) => any = this.getCreateOrganizationBody.bind(this)
  ) {
    return cy.readFile('cypress/fixtures/runtime/user.json').then(userData => {
      const body = bodyBuilder(userData)

      const logObject = (obj: any, prefix = '') => {
        Object.keys(obj).forEach(key => {
          const value = obj[key]
          const fullKey = prefix ? `${prefix}.${key}` : key

          if (typeof value === 'object' && value !== null) {
            logObject(value, fullKey)
          } else {
            apiHelper.logToPipeline(`${fullKey}: ${value}`)
          }
        })
      }

      // ===== REQUEST LOGGING =====
      apiHelper.logToPipeline('===== REQUEST BODY START =====')
      apiHelper.logToPipeline(JSON.stringify(body, null, 2))
      logObject(body)
      apiHelper.logToPipeline('===== REQUEST BODY END =====')

      return cy
        .getCookie('connect.sid')
        .should('exist')
        .then(cookie => {
          if (!cookie?.name || !cookie.value) {
            throw new Error('connect.sid cookie missing')
          }

          return cy.request({
            method: 'POST',
            url: `${this.url}/api/organizations/multiconnection/create`,
            headers: {
              Cookie: `${cookie.name}=${cookie.value}`,
              'Content-Type': 'application/json'
            },
            body,
            failOnStatusCode: false
          })
        })
        .then(response => {
          // ===== RESPONSE LOGGING =====
          apiHelper.logToPipeline('===== RESPONSE START =====')
          apiHelper.logToPipeline(`Status: ${response.status}`)
          apiHelper.logToPipeline(`Headers: ${JSON.stringify(response.headers, null, 2)}`)

          apiHelper.logToPipeline('--- Response Body (Pretty) ---')
          apiHelper.logToPipeline(JSON.stringify(response.body, null, 2))

          apiHelper.logToPipeline('--- Response Body (Deep Fields) ---')
          logObject(response.body)

          apiHelper.logToPipeline('===== RESPONSE END =====')

          console.log('Full API response:', {
            status: response.status,
            headers: response.headers,
            body: response.body
          })

          if (response.status !== 200) {
            apiHelper.logToPipeline(`Request failed with status ${response.status}`)
            apiHelper.logToPipeline(`Error:\n${JSON.stringify(response.body, null, 2)}`)
            throw new Error(`Organization creation failed with status ${response.status}`)
          }

          const orgId = response.body?.id
          const orgName = response.body?.name

          apiHelper.logToPipeline(`org_id: ${orgId}`)
          apiHelper.logToPipeline(`org_name: ${orgName}`)

          return cy
            .writeFile('cypress/fixtures/runtime/connection.json', { id: orgId }, { log: true })
            .then(() => {
              return cy.writeFile(
                'cypress/fixtures/runtime/org.json',
                { withTokenOrgName: orgName },
                { log: true }
              )
            })
        })
    })
  }

  createEhrwithAPIForAthena() {
    this.createEHRFromAPI(this.getAthenaOrganizationBody.bind(this))
  }

  updateClaimsFile() {
    return cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
      expect(id).to.be.a('string')

      return cy.readFile('cypress/fixtures/runtime/claim.json').then((claim: any) => {
        claim.organization_id = id
        return cy.writeFile('cypress/fixtures/runtime/claim.json', claim, { log: true })
      })
    })
  }

  createEHRAndUpdateClaims() {
    return this.createEHRFromAPI().then(() => {
      return this.updateClaimsFile()
    })
  }

  applyEhrConnectionFilter() {
    ensureFilterPopoverOpen(sharedDataGridFilterPopoverConfig)
    cy.getFromSelectors([
      TestSelectors.components.FilterPopoverSelectors.popover,
      [TestSelectors.components.PickerSelectors.button, this.ehrOrganizationFilterKey]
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
        .type(withTokenOrgName)
    })
    cy.getFromSelectors([TestSelectors.components.CheckboxSelectors.input]).click()
    cy.get('body').click(0, 0)
  }

  enterSmbFilePath() {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'edit-organization-modal-file-share-smb-path-field'
      ]
    ])
      .click()
      .type(this.smbFilePath)
  }

  enterSmbUsername() {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'edit-organization-modal-file-share-username-field'
      ]
    ])
      .click()
      .type(this.smbUsername)
  }

  enterSmbPassword() {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'edit-organization-modal-file-share-password-field'
      ]
    ])
      .click()
      .type(this.smbPassword)
  }

  searchOrganization() {
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string')

      cy.getFromSelectors([
        [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
      ])
        .should('be.visible')
        .click()
        .clear()
        .type(withTokenOrgName)
    })
  }

  clickEditButtonFromDrawer() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'edit-details']
    ]).click()
  }

  clickSaveButtonFromDrawer() {
    // The drawer footer renders one consolidated Save/Test & Save button for
    // every currently open section, so its key is fixed rather than per-section.
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'save']]).click()
  }

  clickEditDbFromDrawer() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'edit-database']
    ]).click()
  }

  clickTestAndSave() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'save']]).click()
  }

  clickTestAndSaveAndVerifyError(error: string) {
    const validateConnectionStatus = (alias: string, allowedStatusCodes: number[] = []) => {
      cy.wait(alias).its('response.statusCode').should('be.oneOf', allowedStatusCodes)
    }

    cy.intercept('PATCH', '**/api/connections/test-connection/**').as('testConnection')

    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'save']])
      .shouldNotBeDisabled()
      .click()

    this.waitForLoadingAnimationDisappear()

    validateConnectionStatus('@testConnection', [502, 401])

    cy.getFromSelectors([TestSelectors.components.AlertSelectors.header])
      .should('be.visible')
      .and('contain.text', error)
  }

  searchOrganizationWithName(orgName: string) {
    cy.get('body').click(0, 0)
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
    ])
      .should('be.visible')
      .click()
      .clear()
      .type(orgName)
  }

  clickTryAgain() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-try-again-button'
      ]
    ])
      .should('be.visible')
      .click()
  }

  clickLockIcon() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'Edit Password']])
      .should('be.visible')
      .click()
  }

  clickViewErrorDetails() {
    cy.getFromSelectors([
      TestSelectors.components.AlertSelectors.content,
      TestSelectors.components.ButtonSelectors.container
    ])
      .should('be.visible')
      .click()
  }

  clickOnDiscardChanges() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        TestSelectors.webapp.UnsavedChangesDialogSelectors.leaveButtonKey
      ]
    ])
      .should('be.visible')
      .click()
  }

  verifyErrorDesc(desc: string) {
    cy.get('[data-testid="alert--description"] p').should('be.visible').and('have.text', desc)
  }

  clickOnCancelDatabaseButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'cancel-database']])
      .should('be.visible')
      .click()
  }

  getTotalOrgCount(): Cypress.Chainable<number> {
    return cy
      .request({
        method: 'GET',
        url: `${this.url}/api/organizations/all`
      })
      .then(response => {
        const totalCount = response.body.metadata.pagination.total

        expect(totalCount).to.not.be.undefined

        return totalCount
      })
  }

  enterBaseUrl() {
    const apiUrl = this.athenaBaseUrl + '/v1/195900'
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'edit-organization-modal-api-connect-base-url-field'
      ]
    ])
      .clear()
      .type(apiUrl)
  }

  enterClientId() {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'edit-organization-modal-api-connect-client-id-field'
      ]
    ])
      .clear()
      .type(this.athenaClientId)
  }

  enterClientSecret() {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'edit-organization-modal-api-connect-client-secret-field'
      ]
    ])
      .clear()
      .type(this.athenaClientSecret)
  }

  verifyTitleInStep2(title: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.heading.root,
        'edit-organization-modal-api-connect-form-title'
      ]
    ])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyDescInStep2(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.paragraph.root,
        'edit-organization-modal-api-connect-description'
      ]
    ])
      .should('be.visible')
      .and('have.text', desc)
  }

  verifyBaseUrlPlaceholder(placeholder: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'edit-organization-modal-api-connect-base-url-field'
      ]
    ]).should('have.attr', 'placeholder', placeholder)
  }

  verifyEmptyUrlMessage(message: string) {
    cy.get(
      '[data-testid-key="edit-organization-modal-api-connect-base-url-field"] span[data-testid="textfield--error-message"]'
    )
      .should('be.visible')
      .and('have.text', message)
  }

  verifyEmptyClientIdMessage(message: string) {
    cy.get(
      '[data-testid-key="edit-organization-modal-api-connect-client-id-field"] span[data-testid="textfield--error-message"]'
    )
      .should('be.visible')
      .and('have.text', message)
  }

  verifyEmptyClientSecrectMessage(message: string) {
    cy.get(
      '[data-testid-key="edit-organization-modal-api-connect-client-secret-field"] span[data-testid="textfield--error-message"]'
    )
      .should('be.visible')
      .and('have.text', message)
  }

  clickShowPasword() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-api-connect-client-secret-visibility-toggle'
      ]
    ]).click()
  }

  verifyShowPassword(text: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-api-connect-client-secret-visibility-toggle'
      ]
    ]).should('have.attr', 'aria-label', text)
  }

  clickEditApiButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'edit-apiConnection']
    ]).click()
  }

  verifyDisableClientSecretField() {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'edit-organization-modal-api-connect-client-secret-field'
      ]
    ]).should('have.attr', 'data-disabled', 'true')
  }

  verifyUnlockSecretIcon() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-api-connect-client-secret-lock-toggle'
      ]
    ]).should('have.attr', 'aria-label', 'Edit Client Secret')
  }

  verifyLockSecretIcon() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-api-connect-client-secret-lock-toggle'
      ]
    ]).should('have.attr', 'aria-label', 'Cancel Client Secret Edit')
  }

  clickUnlockIcon() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'edit-organization-modal-api-connect-client-secret-lock-toggle'
      ]
    ]).click()
  }

  clickAthenaTestAndSave() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'save']]).click()
  }

  enterIncorrectBaseUrl() {
    const apiUrl = this.athenaBaseUrl + '/v1/196800'
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'edit-organization-modal-api-connect-base-url-field'
      ]
    ])
      .clear()
      .type(apiUrl)
  }

  verifyTryAgainEnableButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'save']]).should(
      'be.enabled'
    )
  }

  verifyApiErrorDetailsPopup(message: string) {
    cy.get('[data-testid="alert-dialog--title"]').should('have.text', message)
  }

  verifyErrorPopupMessage(message: string) {
    cy.get('[data-testid-key="code-block-accordion"] pre').should('have.text', message)
  }

  verifyCopyErrorButton() {
    cy.get('[title="Copy to clipboard"]').should('be.visible')
  }

  clickCloseErrorPopup() {
    cy.get('[data-testid="alert-dialog--action-button"]').click()
  }

  verifyCloseErrorPopup() {
    cy.get('[data-testid="alert-dialog--action-button"]').should('not.exist')
  }

  selectTestApiAction() {
    cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
      expect(id).to.be.a('string')

      this.openRowActionsMenu(id)

      cy.getFromSelectors([
        [
          TestSelectors.components.MenuSelectors.item,
          'ehr-connection-route-test-api-connection-menu-item'
        ]
      ])
        .filter(':visible')
        .should('be.visible')
        .scrollIntoView()
        .click({ force: true })
    })
  }

  selectTestnnectionFromEditDrawerKabobMenu() {
    cy.get('[data-testid="dialog--container"] [data-testid-key="Actions"]').click()

    cy.getFromSelectors([
      [
        TestSelectors.components.MenuSelectors.item,
        'ehr-connection-route-test-api-connection-menu-item'
      ]
    ])
      .filter(':visible')
      .should('be.visible')
      .scrollIntoView()
      .click({ force: true })
  }

  applyOrganizationFilter() {
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string')
      openPickerFilter(sharedDataGridFilterPopoverConfig, 'name')
      cy.getFromSelectors([
        TestSelectors.components.PickerSelectors.dialog,
        TestSelectors.components.InputSelectors.input
      ]).type(withTokenOrgName)
      cy.getFromSelectors([
        [TestSelectors.components.PickerSelectors.gridlistitem, withTokenOrgName]
      ]).click()
      closeFilterPopover()
    })
  }

  applyEhrSystemFilter(system: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'system')
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(system)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, system]]).click()
    closeFilterPopover()
  }

  verifyEhrSystemInList(system: string) {
    cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, system]]).should(
      'be.visible'
    )
  }

  applyDescFilter(desc: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'description')
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(desc)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, desc]]).click()
    closeFilterPopover()
  }

  applyStatusFilter(status: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'status')
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(status)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, status]]).click()
    closeFilterPopover()
  }

  verifyDisableOrganizationName() {
    cy.getFromSelectors([
      [
        TestSelectors.components.FormDisplaySelectors.field.value,
        'edit-organization-modal-name-field'
      ]
    ]).should('not.be.enabled')
  }

  verifyDisableBaseUrl() {
    cy.getFromSelectors([
      [
        TestSelectors.components.FormDisplaySelectors.field.value,
        'edit-organization-modal-api-connect-base-url-field'
      ]
    ]).should('not.be.enabled')
  }
}

export default EhrConnectionPage
