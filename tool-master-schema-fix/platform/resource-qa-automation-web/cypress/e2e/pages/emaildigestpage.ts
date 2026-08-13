import { TestSelectors } from '@/library-common-resources/testing'
import { getTomorrowISOString, verifyDateColumnSorted } from '../utils/dateUtils'
import APIHelper from '../utils/apihelper'
import { closeFilterPopover } from '../utils/filterpopoverhelper'
import EhrConnectionPage from './ehrconnectionautomationpage'
import { increaseColumnWidth } from '../utils/commonhelper'

const apiHelper = new APIHelper()
const ehrConnectionPage = new EhrConnectionPage()

class EmailDigestPage {
  private emailDigestName: string = ''
  private url = Cypress.expose('APP_URL')
  private buildId = Cypress.expose('build_id')

  clickEmailDigestLink() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'side-menu-email-digest']
    ]).click()
  }

  clickCreateDigest() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'email-digest-route--create-button']
    ]).click()
  }

  verifyCreateDigestScheduleButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'email-digest-route--create-button']
    ]).should('be.visible')
  }

  enterEmailDigest(emailDigest: string) {
    this.emailDigestName = `${emailDigest}_${apiHelper.randomAlpha(5)}_build${this.buildId}`
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--title-field']
    ])
      .clear()
      .type(this.emailDigestName)
  }

  enterRecipientName() {
    cy.fixture('runtime/user.json').then(user => {
      const recipientName = user.email
      cy.getFromSelectors([
        [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--recipients-field']
      ])
        .clear()
        .type(recipientName)
    })
  }

  selectOrgnization() {
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string')
      cy.getFromSelectors([
        [
          TestSelectors.components.PickerSelectors.button,
          'email-digest-drawer--organizations-picker'
        ]
      ]).click()
      cy.getFromSelectors([
        TestSelectors.components.PickerSelectors.dialog,
        TestSelectors.components.InputSelectors.wrapper,
        TestSelectors.components.FieldSelectors.group,
        TestSelectors.components.InputSelectors.input
      ])
        .clear()
        .type(withTokenOrgName)
      cy.getFromSelectors([TestSelectors.components.CheckboxSelectors.input]).click()
      cy.get('body').click(0, 0)
    })
  }

  selectStatus(status: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'email-digest-drawer--status-field']
    ]).click()
    cy.getFromSelectors([
      [TestSelectors.components.ListBoxSelectors.item, status.toLowerCase()]
    ]).click()
  }

  selectTomorrowDate() {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)

    const month = String(tomorrow.getMonth() + 1).padStart(2, '0')
    const day = String(tomorrow.getDate()).padStart(2, '0')
    const year = String(tomorrow.getFullYear())

    cy.get('[aria-label="month, Start On"]').click().type(month)

    cy.get('[aria-label="day, Start On"]').click().type(day)

    cy.get('[aria-label="year, Start On"]').click().type(year)
  }

  selectTime() {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'email-digest-drawer--time-field']
    ]).click()

    cy.getFromSelectors([[TestSelectors.components.ListBoxSelectors.item, '12:00']]).click()
  }

  selectFrequency(frequency: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'email-digest-drawer--frequency-select']
    ]).click()
    cy.getFromSelectors([
      [TestSelectors.components.ListBoxSelectors.item, frequency.toLowerCase()]
    ]).click()
  }

  clickSaveDigest() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'email-digest-drawer--save-button']
    ]).click()
  }

  enterSearchDigestName() {
    return cy.readFile('cypress/fixtures/runtime/emailDigest.json').then(digest => {
      const searchValue = digest.description

      return cy
        .getFromSelectors([
          [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
        ])
        .clear()
        .type(searchValue)
    })
  }

  verifyDigestInList() {
    cy.wait(500)
    return cy.readFile('cypress/fixtures/runtime/emailDigest.json').then(digest => {
      cy.get('[role="gridcell"][col-id="description"]').should('contains.text', digest.description)
    })
  }

  getColumnData(): Cypress.Chainable<string[]> {
    return cy.get('[role="gridcell"][col-id="description"] span').then($cells => {
      return [...$cells].map(cell => cell.textContent?.trim() || '')
    })
  }

  clickTitleHeader() {
    cy.wait(500)
    cy.get('[role="columnheader"][col-id="description"]').click()
  }

  sortEmailDigestByTitle(order: 'asc' | 'desc') {
    cy.wait(4000) // Added static wait for complete the sorting
    cy.scrollTo('bottom', { duration: 1000, ensureScrollable: false })
    this.getColumnData().then(digest => {
      const actual = digest.map(id => id.trim())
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

      expect(actual, `Digest should be sorted in ${order}ending order`).to.deep.equal(expected)
    })
  }

  verifyEmailDigestHeader(header: string) {
    cy.getFromSelectors([TestSelectors.components.TypographySelectors.pageTitle.root])
      .should('be.visible')
      .and('have.text', header)
  }

  verifyEmailDigestDescription(description: string) {
    cy.getFromSelectors([TestSelectors.webapp.PageInstructionsSelectors.container])
      .should('be.visible')
      .and('have.text', description)
  }

  verifyShowAllOrganizationDropdown() {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'organization-picker']
    ]).should('be.visible')
    closeFilterPopover()
  }

  verifyEmailDigestCountWithList() {
    cy.get('[role="columnheader"][col-id="description"]').its('length').as('listCount')

    cy.get('[data-testid="data-grid--container"] span')
      .invoke('text')
      .then(text => {
        const displayedCount = parseInt(text.match(/\d+/)?.[0] || '0', 10)

        cy.get('@listCount').then(listCount => {
          expect(displayedCount).to.eq(listCount)
        })
      })
  }

  enterColumnInSearchCustomizationCoulmnMenu(column: string) {
    cy.get('input[aria-label="Filter Columns Input"]')
      .should('be.visible')
      .click()
      .clear()
      .type(column)
  }

  verifySearchInCustomizationColumnMenu(column: string) {
    cy.wait(300)
    cy.get('[role="treeitem"] span[data-ref="eLabel"]')
      .should('be.visible')
      .and('have.text', column)
  }

  verifyNoColumnsWithIncorrectSearch() {
    cy.wait(300)
    cy.get('[role="treeitem"] span[data-ref="eLabel"]').should('not.exist')
  }

  verifySortOptions(expectedColumns: string[]) {
    expectedColumns.forEach(filter => {
      cy.get('[role="menuitem"] [data-ref="eName"]').contains(filter).should('be.visible')
    })
  }

  clickKabobMenuOfFrequencyColumn() {
    cy.get('[col-id="frequency"] [data-ref="eMenu"]').should('be.visible').click()
  }

  clickKabobMenuOfNextSendDateColumn() {
    cy.wait(3000)
    cy.get('[col-id="nextSendDate"] [data-ref="eMenu"]').should('be.visible').click()
  }

  verifyMenuClosed() {
    cy.get('[role="menuitem"] [data-ref="eName"]').should('not.exist')
  }

  clickEmptyArea() {
    cy.get('body').click(0, 0)
  }

  getCreateEmailDigestBody(userData: any, orgId: string) {
    return {
      description: `UI Automation Email digest_${apiHelper.randomAlpha(5)}_build${this.buildId}`,
      email_title: 'Your Revenue Digest',
      recipients: [userData.email],
      organization_ids: [orgId],
      start_on: getTomorrowISOString(),
      frequency: 'daily',
      status: 'active'
    }
  }

  createEmailDigestFromAPI(ehrType: string | null = null) {
    if (ehrType === 'athena') {
      ehrConnectionPage.createEhrwithAPIForAthena()
    } else {
      ehrConnectionPage.createEHRFromAPI()
    }

    return cy.readFile('cypress/fixtures/runtime/user.json').then(userData => {
      return cy.readFile('cypress/fixtures/runtime/connection.json').then(connection => {
        const orgId = connection.id

        apiHelper.logToPipeline(`Using orgId: ${orgId}`)

        const body = this.getCreateEmailDigestBody(userData, orgId)

        return cy
          .request({
            method: 'POST',
            url: `${this.url}/api/email-digest/schedulers`,
            headers: {
              'Content-Type': 'application/json'
            },
            body
          })
          .then(response => {
            apiHelper.logToPipeline(`Status: ${response.status}`)
            apiHelper.logToPipeline(JSON.stringify(response.body, null, 2))

            expect(response.status).to.eq(200)

            const emailDigestData = {
              id: response.body.id,
              description: response.body.description
            }

            return cy.writeFile('cypress/fixtures/runtime/emailDigest.json', emailDigestData)
          })
      })
    })
  }

  deleteEmailDigestSchedulerFromAPI() {
    return cy
      .readFile('cypress/fixtures/runtime/emailDigest.json', { log: false })
      .then(jsonMaybe => {
        if (!jsonMaybe?.id) {
          apiHelper.logToPipeline('missing id, skipping delete')
          return cy.wrap(null)
        }

        return cy.request({
          method: 'DELETE',
          url: `${this.url}/api/email-digest/schedulers/${jsonMaybe.id}`,
          failOnStatusCode: false
        })
      })
      .then(() => {
        return cy.writeFile('cypress/fixtures/runtime/emailDigest.json', {}, { log: false })
      })
  }

  clickOnKabobMenu() {
    cy.wait(500)
    cy.openBasicMenuTrigger([
      [
        TestSelectors.webapp.DataGridSelectors.container,
        TestSelectors.webapp.EmailDigestRouteSelectors.dataGridKey
      ],
      TestSelectors.components.MenuSelectors.basic.trigger
    ])
  }

  verifyActionMenuOptions(expectedColumns: string[]) {
    expectedColumns.forEach(filter => {
      cy.get('div[data-testid="menu--item"]').contains(filter).should('be.visible')
    })
  }

  verifyEmailDigestNameInDesc(desc: string) {
    cy.wait(500)
    cy.getFromSelectors([
      [
        TestSelectors.components.FormDisplaySelectors.field.value,
        'email-digest-drawer--title-field'
      ]
    ])
      .should('be.visible')
      .and('contains.text', desc)
  }

  verifyRecipientName() {
    cy.getFromSelectors([
      [
        TestSelectors.components.FormDisplaySelectors.field.value,
        'email-digest-drawer--recipients-field'
      ]
    ]).should('not.be.empty')
  }

  verifyOrganizationName() {
    cy.get(
      '[data-testid-key="email-digest-drawer--organizations-field-wrapper"] [data-testid="tag--label"]'
    ).should('not.be.empty')
  }

  verifyStatus() {
    cy.get(
      '[data-testid-key="email-digest-drawer--status-field"] [data-testid="tag--label"]'
    ).should('not.be.empty')
  }

  verifyFrequency() {
    cy.getFromSelectors([
      [
        TestSelectors.components.FormDisplaySelectors.field.value,
        'email-digest-drawer--frequency-select'
      ]
    ]).should('not.be.empty')
  }

  verifyDate() {
    cy.get(
      '[data-testid="email-digest-drawer--start-on-date-field-wrapper"] [data-testid="display-form-field--value"]'
    ).should('not.be.empty')
  }

  clickViewDigest() {
    cy.getFromSelectors([
      [TestSelectors.components.MenuSelectors.item, 'email-digest-route--row-actions-view-details']
    ])
      .should('be.visible')
      .and('have.attr', 'data-focused')

    cy.press(Cypress.Keyboard.Keys.ENTER)
  }

  verifyCancelButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'email-digest-drawer--cancel-button']
    ]).should('be.visible')
  }

  clickCancelButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'email-digest-drawer--cancel-button']
    ]).click()
  }

  CancelButtonNotVisible() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'email-digest-drawer--cancel-button']
    ]).should('not.exist')
  }

  verifyPreviewButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'email-digest-drawer--preview-report-button'
      ]
    ]).should('be.visible')
  }

  clickPreviewButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'email-digest-drawer--preview-report-button'
      ]
    ]).click()
  }

  verifySaveChangeButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'email-digest-drawer--save-button']
    ]).should('be.visible')
  }

  clickSaveChangesButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'email-digest-drawer--save-button']
    ]).click()
  }

  clickEditKabobMenu() {
    cy.openBasicMenuTrigger([
      [TestSelectors.components.MenuSelectors.basic.trigger, 'email-digest-drawer--actions-menu']
    ])
  }

  verifyEditKabobMenuOption() {
    cy.getFromSelectors([
      [TestSelectors.components.MenuSelectors.item, 'email-digest-drawer--actions-menu-edit']
    ]).should('be.visible')
  }

  verifyEditDeleteKabobMenuOption() {
    cy.getFromSelectors([
      [TestSelectors.components.MenuSelectors.item, 'email-digest-drawer--actions-menu-delete']
    ]).should('be.visible')
  }

  clickEditDeleteKabobMenuOption() {
    cy.getFromSelectors([
      [TestSelectors.components.MenuSelectors.item, 'email-digest-drawer--actions-menu-delete']
    ])
      .should('be.visible')
      .click()
  }

  clickEditKabobMenuOption() {
    cy.getFromSelectors([
      [TestSelectors.components.MenuSelectors.item, 'email-digest-drawer--actions-menu-edit']
    ])
      .should('be.visible')
      .click()
  }

  verifyEmptyMessage(message: string) {
    cy.get('[role="status"] p').should('be.visible').and('contains.text', message)
  }

  verifyDefaultSortInNextSendDate() {
    verifyDateColumnSorted('[role="gridcell"][col-id="nextSendDate"] span', 'asc')
  }

  clickSortingOption(option: string) {
    cy.get(`div[role="menuitem"] [data-ref="eName"]:contains(${option})`)
      .should('be.visible')
      .click()
    cy.get('body').click(0, 0)
  }

  clickResetButtonFromPopup() {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.confirmDialog.confirmButton
    ]).click()
  }

  enterDigestName(searchValue: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
    ])
      .clear()
      .type(searchValue)
  }

  emptyDigestSearchTextbox() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
    ]).should('be.empty')
  }

  clickXIcon() {
    cy.get('[data-testid="textfield--clear-button"]').should('be.visible').click()
  }

  verifyDeleteDialogConfirmation() {
    cy.getFromSelectors([
      [TestSelectors.components.DialogSelectors.title, 'delete-confirmation-modal']
    ]).should('be.visible')
  }

  verifyFrequencyInList(frequency: string) {
    cy.getFromSelectors([
      [TestSelectors.components.TagSelectors.container, frequency.toLowerCase()]
    ]).should('have.text', frequency)
  }

  verifyipientCountInList(count: string) {
    cy.get('[role="gridcell"][col-id="recipientsCount"] span').should('have.text', count)
  }

  verifyOrgNameInList() {
    increaseColumnWidth('Organizations')
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string')
      cy.get(
        '[role="gridcell"][col-id="organizationIds"] span[data-testid="tag--label"]:visible'
      ).should('have.text', withTokenOrgName)
    })
  }

  verifyNextSendDateInList() {
    cy.get('[role="gridcell"][col-id="nextSendDate"] span').should('not.be.empty')
  }

  verifyNextSendDateForInActiveDigestInList(text: string) {
    cy.get('[role="gridcell"][col-id="nextSendDate"] span span').should('have.text', text)
  }

  verifyStatusInList(status: string) {
    cy.getFromSelectors([
      [TestSelectors.components.TagSelectors.container, status.toLowerCase()]
    ]).should('have.text', status)
  }

  clickXButtonCloseDrawer() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'email-digest-drawer--close-button']
    ]).click()
  }

  clickDiscardChanges() {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.confirmDialog.confirmButton
    ]).click()
  }

  verifyDigestTitle(title: string) {
    cy.getFromSelectors([
      [TestSelectors.components.TypographySelectors.heading.root, 'email-digest-drawer--title']
    ])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyDigestDesc(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.paragraph.root,
        'email-digest-drawer--description'
      ]
    ])
      .should('be.visible')
      .and('have.text', desc)
  }

  verifyEmptyDigestDesc() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--title-field']
    ]).should('be.empty')
  }

  verifyDigestDescPlaceHolderText(text: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--title-field']
    ]).should('have.attr', 'placeholder', text)
  }

  verifyEmailSubjectText(emailSubject: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--email-subject-field']
    ]).should('have.attr', 'value', emailSubject)
  }

  verifyRecipientsPlaceholder(text: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--recipients-field']
    ]).should('have.attr', 'placeholder', text)
  }

  verifyTotalEmailSendText(text: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.FieldCounterSelectors.container,
        'email-digest-drawer--recipients-counter'
      ]
    ]).should('have.text', text)
  }

  verifyOrgPlaceholder(text: string) {
    cy.get('[data-testid-key="email-digest-drawer--organizations-picker"] span > span').should(
      'have.text',
      text
    )
  }

  verifyStatusPlaceholder(text: string) {
    cy.get(
      '[data-testid-key="email-digest-drawer--status-field"] [data-testid-key="email-digest-drawer--status-field"] span'
    )
      .first()
      .should('have.text', text)
  }

  verifyTimePlaceholder(time: string) {
    cy.get(
      '[data-testid="select--trigger"][data-testid-key="email-digest-drawer--time-field"] span'
    )
      .first()
      .should('have.text', time)
  }

  verifyScheduleCard() {
    cy.getFromSelectors([
      TestSelectors.webapp.EmailDigestDrawerSelectors.container,
      TestSelectors.webapp.EmailDigestDrawerSelectors.scheduleSummary
    ]).should('be.visible')
  }

  verifyEnableDigestSaveButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'email-digest-drawer--save-button']
    ]).shouldNotBeDisabled()
  }

  verifyFrequencyPlaceholder(frequency: string) {
    cy.get(
      '[data-testid="select--trigger"][data-testid-key="email-digest-drawer--frequency-select"] span'
    )
      .first()
      .should('have.text', frequency)
  }

  verifyDiscardDigestTitle(title: string) {
    cy.get('[data-testid="confirm-dialog--title"]').should('have.text', title)
  }

  verifyDiscardDigestSubHeader(subHeader: string) {
    cy.get('[data-testid="confirm-dialog--description"]').should('have.text', subHeader)
  }

  clickCancelButtonFromDiscardPopup() {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.confirmDialog.cancelButton
    ]).click()
  }

  verifyDiscardDigestPopupClosed() {
    cy.get('[data-testid="confirm-dialog--description"]').should('not.exist')
  }

  verifyDigestDrawerClosed() {
    cy.getFromSelectors([
      [TestSelectors.components.TypographySelectors.heading.root, 'email-digest-drawer--title']
    ]).should('not.exist')
  }

  searchUiCreatedDigest() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
    ])
      .clear()
      .type(this.emailDigestName)
  }

  clearEmailSubjectLine() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--email-subject-field']
    ])
      .should('be.visible')
      .clear()
  }

  verifyDescMessage(message: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'email-digest-drawer--title-field'],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('have.text', message)
  }

  verifySubjectLineMessage(message: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.container,
        'email-digest-drawer--email-subject-field'
      ],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('have.text', message)
  }

  verifyRecipientsMessage(message: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.container, 'email-digest-drawer--recipients-field'],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('have.text', message)
  }

  verifyOrgMessage(message: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.PickerSelectors.container,
        'email-digest-drawer--organizations-picker'
      ],
      TestSelectors.components.PickerSelectors.container,
      TestSelectors.components.FieldSelectors.error
    ]).should('have.text', message)
  }

  verifyStatusMessage(message: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.container, 'email-digest-drawer--status-field'],
      TestSelectors.components.SelectSelectors.errorMessage
    ]).should('have.text', message)
  }

  verifyFrequencyMessage(message: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.container, 'email-digest-drawer--frequency-select'],
      TestSelectors.components.SelectSelectors.errorMessage
    ]).should('have.text', message)
  }

  verifyStartOnMessage(message: string) {
    cy.getFromSelectors([
      TestSelectors.webapp.EmailDigestDrawerSelectors.startOnDateFieldWrapper,
      TestSelectors.components.DatePickerSelectors.basicDatePicker.container,
      TestSelectors.components.DatePickerSelectors.basicDatePicker.errorMessage
    ]).should('have.text', message)
  }

  verifyTimeMessage(message: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.container, 'email-digest-drawer--time-field'],
      TestSelectors.components.SelectSelectors.errorMessage
    ]).should('have.text', message)
  }

  enterDigestNameWithSpace(digestName: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--title-field']
    ])
      .clear()
      .type(digestName)
  }

  enterSubjectLine(subjectLine: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--email-subject-field']
    ])
      .clear()
      .type(subjectLine)
  }

  enterRecipientWithSpace(recipientName: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--recipients-field']
    ])
      .clear()
      .type(recipientName)
  }

  clickDeleteButtonFromPopup() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'delete-confirmation-modal-confirm-button'
      ]
    ]).click()
  }

  verifyErrorState() {
    cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, 'error-status']]).should(
      'be.visible'
    )
  }
}

export default EmailDigestPage
