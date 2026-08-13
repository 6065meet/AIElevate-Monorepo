import { TestSelectors } from '@/library-common-resources/testing'

class SecuritySettingsPage {
  clickOnSecuritySettingsLink() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'security-settings-link']
    ]).click()
  }

  verifyPageHeader(header: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.pageTitle.root,
        'security-settings-route--page-header'
      ]
    ]).should('have.text', header)
  }

  enterUrl(url: string) {
    cy.visit(url)
  }

  verifySubHeader(subHeader: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.PageInstructionsSelectors.container,
        'security-settings-route--page-header'
      ]
    ]).should('have.text', subHeader)
  }

  verifyIpAddressHeader(ipHeader: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.heading.root,
        'security-settings-route--ip-allow-list-title'
      ]
    ]).should('have.text', ipHeader)
  }

  verifyTrustedDomainHeader(domainHeader: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.heading.root,
        'security-settings-route--trusted-domain-list-title'
      ]
    ]).should('have.text', domainHeader)
  }

  clickOnIpAddressToggleOn() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'security-settings-route--ip-allow-list-toggle'
      ]
    ]).then($el => {
      const isSelected = $el.attr('data-selected') === 'true'
      if (!isSelected) {
        cy.wrap($el).click({ force: true })
      }
    })
  }

  clickOnIpAddressToggleOff() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'security-settings-route--ip-allow-list-toggle'
      ]
    ]).then($el => {
      if ($el.attr('data-selected') === 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
  }

  verifyIpAddressPlaceholderText(text: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'security-settings-route--ip-allow-list-ip-field-0'
      ]
    ]).should('have.attr', 'placeholder', text)
  }

  verifyDescPlaceholderText(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'security-settings-route--ip-allow-list-description-field-0'
      ]
    ]).should('have.attr', 'placeholder', desc)
  }

  verifyDisableTrashIcon() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'security-settings-route--ip-allow-list-remove-button-0'
      ]
    ]).should('have.attr', 'data-disabled', 'true')
  }

  verifyDisableAddIpAddressButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'security-settings-route--ip-allow-list-add-button'
      ]
    ]).should('have.attr', 'data-disabled', 'true')
  }
}

export default SecuritySettingsPage
