import { TestSelectors } from '@/library-common-resources/testing'
import { error } from 'console'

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

  verifyEnableTrashIcon() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'security-settings-route--ip-allow-list-remove-button-0'
      ]
    ]).should('not.have.attr', 'data-disabled')
  }

  verifyDisableAddIpAddressButton() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'security-settings-route--ip-allow-list-add-button'
      ]
    ]).should('have.attr', 'data-disabled', 'true')
  }

  clickOnDomainToggleOn() {
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'security-settings-route--trusted-domain-list-toggle'
      ]
    ]).then($el => {
      const isSelected = $el.attr('data-selected') === 'true'
      if (!isSelected) {
        cy.wrap($el).click({ force: true })
      }
    })
  }

  clickOnDomainToggleOff() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'security-settings-route--trusted-domain-list-toggle'
      ]
    ]).then($el => {
      if ($el.attr('data-selected') === 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
  }

  enterDomainName(domainName: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'security-settings-route--trusted-domain-list-domain-field-0'
      ]
    ])
      .clear()
      .type(domainName)
  }

  verifyInvalidDomainError(errorMessage: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.container,
        'security-settings-route--trusted-domain-list-domain-field-0'
      ],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('have.text', errorMessage)
  }

  verifyInvalidDomainErrorNotDisplay() {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.container,
        'security-settings-route--trusted-domain-list-domain-field-0'
      ],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('not.exist')
  }

  enterIpAddress(ipAddress: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'security-settings-route--ip-allow-list-ip-field-0'
      ]
    ]).type(ipAddress)
  }

  verifyInvalidIpError(errorMessage: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.container,
        'security-settings-route--ip-allow-list-ip-field-0'
      ],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('have.text', errorMessage)
  }

  verifyInvalidIpErrorNotDisplay() {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.container,
        'security-settings-route--ip-allow-list-ip-field-0'
      ],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('not.exist')
  }

  enterDesc(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'security-settings-route--ip-allow-list-description-field-0'
      ]
    ])
      .clear()
      .type(desc)
  }

  verifyDomainNameText(text: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'security-settings-route--trusted-domain-list-domain-field-0'
      ]
    ]).should('have.attr', 'value', text)
  }

  verifyEnableDomainTrashIcon() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'security-settings-route--trusted-domain-list-remove-button-0'
      ]
    ]).should('not.have.attr', 'data-disabled')
  }

  enterDescInDomain(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'security-settings-route--trusted-domain-list-description-field-0'
      ]
    ])
      .clear()
      .type(desc)
  }

  verifyDomainDescError(errorMessage: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.container,
        'security-settings-route--trusted-domain-list-description-field-0'
      ],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('have.text', errorMessage)
  }

  enterIpAddressDesc(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.input,
        'security-settings-route--ip-allow-list-description-field-0'
      ]
    ]).type(desc)
  }

  verifyIPDescError(errorMessage: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.InputSelectors.container,
        'security-settings-route--ip-allow-list-description-field-0'
      ],
      TestSelectors.components.InputSelectors.errorMessage
    ]).should('have.text', errorMessage)
  }

  clickOnDomainTrashIcon() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'security-settings-route--trusted-domain-list-remove-button-0'
      ]
    ]).then($el => {
      if ($el.attr('data-disabled') === 'false') {
        cy.wrap($el).click({ force: true })
      }
    })
  }

  verifyEnableToggleIpAddress() {
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'security-settings-route--ip-allow-list-toggle'
      ]
    ]).should('have.attr', 'data-selected', 'true')
  }

  verifyDisableToggleIpAddress() {
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'security-settings-route--ip-allow-list-toggle'
      ]
    ]).should('not.have.attr', 'data-selected')
  }
}

export default SecuritySettingsPage
