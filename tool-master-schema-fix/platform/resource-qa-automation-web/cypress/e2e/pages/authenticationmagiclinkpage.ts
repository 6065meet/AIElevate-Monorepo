import { TestSelectors } from '@/library-common-resources/testing'

class MagicLinkPage {
  clickOnMagicLink() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'magiclink-link']
    ]).click()
  }

  selectRoleFromDropdown(role: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'magic-link-route--default-role-select']
    ]).click()
    const roleOption = `role_${role.replaceAll(' ', '_').toLowerCase()}`
    cy.getFromSelectors([[TestSelectors.components.ListBoxSelectors.item, roleOption]]).click()
  }

  verifySelectedRole(role: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'magic-link-route--default-role-select']
    ]).should('have.text', role)
  }

  verifyDefaultRoleTitle(_title: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.heading.root,
        'magic-link-route--default-role-title'
      ]
    ]).should('be.visible')
  }

  verifyDefaultRoleDesc(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.SectionSubtitleSelectors.container,
        'magic-link-route--default-role-description'
      ]
    ])
      .scrollIntoView()
      .should('be.visible')
      .and('contain.text', desc)
  }

  removeEmailSubjectText() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'magic-link-route--email-text-field']
    ]).clear()
  }

  enterEmailSubject(emailSubject: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'magic-link-route--email-text-field']
    ])
      .clear()
      .type(emailSubject)
  }

  verifyErrorMessage(message: string) {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.errorMessage])
      .should('be.visible')
      .and('have.text', message)
  }

  clickOnXIcon() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'magic-link-route--email-text-field']
    ]).click()
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.clearButton, 'magic-link-route--email-text-field']
    ]).click()
  }

  verifyCardText(cardText: string) {
    cy.getFromSelectors([
      [TestSelectors.components.TypographySelectors.heading.root, 'magic-link-route--email-title']
    ])
      .should('be.visible')
      .and('have.text', cardText)
  }

  verifyDesc(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.SectionSubtitleSelectors.container,
        'magic-link-route--email-description'
      ]
    ])
      .should('be.visible')
      .and('have.text', desc)
  }

  verifyDefaultText(defaultText: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'magic-link-route--email-text-field']
    ]).should('have.value', defaultText)
  }

  dragSilder() {
    const thumb =
      '[data-testid="slider--thumb"][data-testid-key="magic-link-route--expiry-time-slider"]'

    const stepsRight = 5

    cy.get(thumb).scrollIntoView().click({ force: true }).type('{rightarrow}'.repeat(stepsRight))
  }

  verifyExpireTime(time: string) {
    cy.get('[data-testid-key="magic-link-route--expiry-time-box-label"] div').should(
      'have.text',
      time
    )
  }

  verifyExpiryCardText(card: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.heading.root,
        'magic-link-route--expiry-time-title'
      ]
    ])
      .should('be.visible')
      .and('have.text', card)
  }

  verifyMinimumTimeLabel() {
    cy.get('[data-testid="slider--left-label"] div').should('have.text', '5 mins')
  }

  verifyMaximumTimeLabel() {
    cy.get('[data-testid="slider--right-label"] div').should('have.text', '24 hours')
  }

  verifyDescForExpiryTime(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.SectionSubtitleSelectors.container,
        'magic-link-route--expiry-time-description'
      ]
    ]).should('have.text', desc)
  }

  verifyHeader(header: string) {
    cy.getFromSelectors([
      [TestSelectors.components.TypographySelectors.pageTitle.root, 'magic-link-route--page-header']
    ]).should('have.text', header)
  }

  verifyPageDesc(desc: string) {
    cy.getFromSelectors([
      [TestSelectors.webapp.PageInstructionsSelectors.container, 'magic-link-route--page-header']
    ]).should('have.text', desc)
  }

  verifyProtocol() {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.StatusAndProtocolSelectors.protocol.value,
        'magic-link-route--page-header'
      ]
    ]).should('have.text', 'Email')
  }

  verifyStatus(status: string) {
    cy.getFromSelectors([
      [TestSelectors.components.MiscSelectors.status.label, 'magic-link-route--page-header']
    ]).should('have.text', status)
  }

  verifyNewAccountHeader(header: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.heading.root,
        'magic-link-route--activate-new-account-title'
      ]
    ]).should('have.text', header)
  }

  verifyNewAccountDesc(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.SectionSubtitleSelectors.container,
        'magic-link-route--activate-new-account-description'
      ]
    ]).should('have.text', desc)
  }

  verifyActivateNewAccountToggle() {
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'magic-link-route--activate-new-account-toggle'
      ]
    ]).should('be.visible')
  }

  clickOnTrustedDomainLink() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'trusted-domains-link']
    ]).click()
  }

  clickOnUserManagementLink() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'user-management-link']
    ]).click()
  }

  clickOnMagicLinkActivateNewAccountToggleOff() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'magic-link-route--activate-new-account-toggle'
      ]
    ]).then($el => {
      if ($el.attr('data-selected') === 'true') {
        cy.wrap($el).click({ force: true })
        cy.getFromSelectors([
          [TestSelectors.components.ButtonSelectors.container, 'button-save']
        ]).click()
        cy.wait(1000) //wait for save to be completed
      }
    })
  }

  clickOnMagicLinkActivateNewAccountToggleOn() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'magic-link-route--activate-new-account-toggle'
      ]
    ]).then($el => {
      const isSelected = $el.attr('data-selected') === 'true'
      if (!isSelected) {
        cy.wrap($el).click({ force: true })
      }
    })
  }
}

export default MagicLinkPage
