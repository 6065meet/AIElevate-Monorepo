import { TestSelectors } from '@/library-common-resources/testing'

class EmailDigestPage {
  private emailDigestName: string

  randomAlpha(len = 5): string {
    let out = ''
    for (let i = 0; i < len; i++) {
      const code = Math.floor(Math.random() * 26) + 97 // 'a'..'z'
      out += String.fromCharCode(code)
    }
    return out
  }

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

  enterEmailDigest(emailDigest: string) {
    this.emailDigestName = `${emailDigest}_${this.randomAlpha(5)}`
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--title-field']
    ]).type(this.emailDigestName)
  }

  enterRecipientName(recipientName: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'email-digest-drawer--recipients-field']
    ]).type(recipientName)
  }

  selectOrgnization(orgnizationName: string) {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'email-digest-drawer--organizations-picker']
    ]).click()
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.wrapper,
      TestSelectors.components.FieldSelectors.group,
      TestSelectors.components.InputSelectors.input
    ]).type(orgnizationName)
    cy.getFromSelectors([TestSelectors.components.CheckboxSelectors.input]).click()
    cy.get('body').click(0, 0)
  }

  selectStatus(status: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'email-digest-drawer--status-field']
    ]).click()
    cy.getFromSelectors([
      [TestSelectors.components.ListBoxSelectors.item, status.toLowerCase()]
    ]).click()
  }

  selectTodayDate() {
    cy.getFromSelectors([
      [TestSelectors.components.DatePickerSelectors.calendarTriggerButton.button, 'Calendar']
    ]).click()
    const date = cy.get('[data-testid="calendar-cell"][data-today="true"]')
    date.click()
  }

  selectTime(time: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'email-digest-drawer--time-field']
    ]).click()
    cy.getFromSelectors([[TestSelectors.components.ListBoxSelectors.item, time]]).click()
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
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'Search email digest schedules']
    ]).type(this.emailDigestName)
  }

  verifyDigestInList() {
    cy.get('[role="gridcell"][col-id="title"]').should('have.text', this.emailDigestName)
  }

  getColumnData(): Cypress.Chainable<string[]> {
    return cy.get('[role="gridcell"][col-id="title"] span').then($cells => {
      return [...$cells].map(cell => cell.textContent?.trim() || '')
    })
  }

  clickTitleHeader() {
    cy.get('[role="columnheader"][col-id="title"]').click()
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
}

export default EmailDigestPage
