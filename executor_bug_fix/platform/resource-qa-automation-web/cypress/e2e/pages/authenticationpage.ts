import { TestSelectors } from '@/library-common-resources/testing'
import { LegacyTestSelectors } from '@/library-common-resources/testing/legacySelectors'

const pageSelectors = LegacyTestSelectors.pages.Authentication

class AuthenticationPage {
  verifyAuthenticationTab() {
    cy.get(pageSelectors.navigation.authenticationLabel).should('be.visible')
  }

  clickOnCollapsedButton() {
    cy.get(pageSelectors.navigation.menuCollapsed).click()
  }

  clickOnOpenButton() {
    cy.get(pageSelectors.navigation.authenticationLabel).click()
  }

  verifyAuthenticationMenuCollapsed() {
    cy.get(pageSelectors.navigation.menuOpen).should('be.visible')
  }

  verifyAuthenticationOpen() {
    cy.get(pageSelectors.navigation.menuOpen).should('be.visible')
  }

  verifyAuthenticationLinks(text: string) {
    cy.get(pageSelectors.headers.microsoftAuthenticationText)
      .should('be.visible')
      .and('have.text', text)
  }

  clickOnLinkFromAuthenticationSection() {
    cy.get(pageSelectors.navigation.authenticationLink).click()
  }

  clickOnMSLinkFromAuthenticationSection() {
    cy.get(pageSelectors.navigation.microsoftLink).click()
  }

  verifyMicrosoftPageTitle(title: string) {
    cy.get(pageSelectors.headers.microsoftPageTitle).should('be.visible').and('have.text', title)
  }

  verifyContentOnMSPage(content: string) {
    cy.get(pageSelectors.headers.contentLabel).should('be.visible').and('have.text', content)
  }

  verifyStatus(status: string) {
    cy.get(pageSelectors.status.statusTab).should('be.visible')
    cy.get(pageSelectors.status.statusText(status)).should('be.visible').and('have.text', status)
  }

  verifyProtocol() {
    cy.get(pageSelectors.status.protocolTab).should('be.visible')
    cy.get(pageSelectors.status.protocolType).should('be.visible')
  }

  verifySaveButtonShouldBeDisplayed() {
    cy.get(pageSelectors.buttons.saveButton).should('be.visible')
  }

  verifyDisabledSaveButton() {
    cy.get(pageSelectors.buttons.saveButton).should('be.visible').and('be.disabled')
  }

  verifySaveButtonEnabled() {
    cy.get(pageSelectors.buttons.saveButton).should('be.visible').and('be.enabled')
  }

  clickOnSignUpToggle() {
    cy.get(pageSelectors.buttons.signUpToggleButton).click()
  }

  verifyCard(cardName: string) {
    cy.get(pageSelectors.cards.cardLabel(cardName)).scrollIntoView().should('be.visible')
  }

  verifyOptionInGeneralCard(option: string) {
    cy.get(pageSelectors.cards.optionGeneralCard(option)).should('be.visible')
  }

  enterSearchText(search: string) {
    cy.wait(1000) // Added the static wait for 1 sec as dynamic wait are not working and tab getting refershed after clicking on config tab
    cy.get(pageSelectors.inputs.searchTextbox).type(search)
  }

  verifySearchedTab(searchTab: string) {
    cy.get(pageSelectors.search.searchedTab).should('be.visible').and('have.text', searchTab)
  }

  verifyErrorMessage(message: string) {
    cy.get(pageSelectors.search.errorMessage).should('be.visible').and('have.text', message)
  }

  verifyDisabledTrashIcon() {
    cy.get(pageSelectors.buttons.trashIcon).should('be.visible').and('be.disabled')
  }

  verifyEnabledTrashIcon() {
    cy.get(pageSelectors.buttons.trashIcon).should('be.visible').and('be.enabled')
  }

  enterGroupName(groupName: string) {
    cy.get(pageSelectors.inputs.groupNameTextbox).clear().type(groupName)
  }

  removeGroupNameFromTextbox() {
    cy.get(pageSelectors.inputs.groupNameTextbox).clear()
  }

  clickOnGroupRole(groupRole: string) {
    cy.get(pageSelectors.dropdowns.groupRoleButton).click()
    cy.get(pageSelectors.dropdowns.selectGroupRole(groupRole)).dblclick(30, 10)
  }

  clickOnSaveButton() {
    cy.get(pageSelectors.buttons.saveButton).click({ force: true })
  }

  verifyCreatedGroupRoleText(createdRoleText: string) {
    cy.get(pageSelectors.inputs.groupNameTextbox)
      .should('have.value', createdRoleText)
      .and('include.value', createdRoleText)
  }

  clickOnTrashIcon() {
    cy.get(pageSelectors.buttons.trashIcon).click()
  }

  clickOnRemoveButton() {
    cy.wait(100) // 100ms delay ensures UI updates before verifying save button state
    cy.get(pageSelectors.buttons.removeRoleButton).should('be.visible').and('be.enabled').click()
  }

  verifyDeletedGroupRoleText(createdRoleText: string) {
    cy.get(pageSelectors.inputs.groupNameTextbox)
      .should('have.value', '')
      .and('not.include.value', createdRoleText)
  }

  verifyDisableAddGroupButton() {
    cy.get(pageSelectors.buttons.addGroupRoleButton).should('be.disabled')
  }

  verifyEnableAddGroupButton() {
    cy.get(pageSelectors.buttons.addGroupRoleButton).should('be.enabled')
  }

  verifyToastMessage(message: string) {
    cy.get(pageSelectors.messages.toastMessage).should('be.visible').and('have.text', message)
  }

  verifyTitleOfConfirmationModal(title: string) {
    cy.get(pageSelectors.messages.confirmationModalTitle)
      .should('be.visible')
      .and('have.text', title)
  }

  verifyTitleOfDisableModal(title: string) {
    cy.getFromSelectors([TestSelectors.pages.AuthStatusRouteSelectors.confirmDialog.title])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyLeaveAnywayButton() {
    cy.get(pageSelectors.buttons.leaveAnywayButton).should('be.visible')
  }

  verifyBackButton() {
    cy.getFromSelectors([
      TestSelectors.pages.AuthStatusRouteSelectors.confirmDialog.cancelButton
    ]).should('be.visible')
  }

  clickOnLeaveAnywayButton() {
    cy.get(pageSelectors.buttons.leaveAnywayButton).should('be.visible').click()
  }

  clickOnBackButton() {
    cy.getFromSelectors([TestSelectors.pages.AuthStatusRouteSelectors.confirmDialog.cancelButton])
      .should('be.visible')
      .click()
  }

  verifySignUpToggleDisabled() {
    cy.get(pageSelectors.buttons.signUpToggleButton).then($el => {
      if ($el.attr('data-selected') === 'true') {
        cy.wrap($el).click().should('not.have.attr', 'data-selected')
        cy.get(pageSelectors.buttons.saveButton).click()
        cy.wait(1000) // wait for save action to be completed
      }
    })
  }

  verifySignUpToggleEnabled() {
    cy.get(pageSelectors.buttons.signUpToggleButton).then($el => {
      const isSelected = $el.attr('data-selected') === 'true'
      if (!isSelected) {
        cy.wrap($el).click().should('have.attr', 'data-selected', 'true')
        cy.get(pageSelectors.buttons.saveButton).click()
        cy.wait(1000) // wait for save action to be completed
      }
    })
  }

  clickOnRemoveGroupRoleButtonIFEnabled() {
    cy.get(pageSelectors.general.bodyTag).then($body => {
      const $btn = $body.find(pageSelectors.buttons.trashIcon)
      if ($btn.length === 0) return

      if ($btn.is(':enabled')) {
        cy.wrap($btn).click()
        this.clickOnRemoveButton()
        this.clickOnSaveButton()
      }
    })
  }

  clickOnStatusLink() {
    cy.getFromSelectors([
      TestSelectors.components.SidebarSelectors.subpanel,
      [TestSelectors.components.LinkSelectors.container, 'status-link']
    ]).should('be.visible')
    cy.getFromSelectors([
      TestSelectors.components.SidebarSelectors.subpanel,
      [TestSelectors.components.LinkSelectors.container, 'status-link']
    ]).click()
  }

  verifyStatusHeader(header: string) {
    cy.getFromSelectors([
      [TestSelectors.components.TypographySelectors.pageTitle.root, 'auth-status-page']
    ])
      .should('be.visible')
      .and('have.text', header)
  }

  verifyBreadCrumb(path: string) {
    cy.getFromSelectors([
      TestSelectors.components.LayoutSelectors.header.container,
      TestSelectors.components.LayoutSelectors.header.contentWrapper,
      TestSelectors.components.BreadcrumbsSelectors.collapsible.container,
      TestSelectors.components.BreadcrumbsSelectors.link
    ]).then($spans => {
      const parts = Cypress._.map($spans, 'innerText')
        .map(s => s.trim())
        .filter(Boolean)
      const actual = parts.join(' > ')
      expect(actual).to.equal(path)
    })
  }

  verifySubTitle(subTitle: string) {
    cy.getFromSelectors([
      [TestSelectors.webapp.PageInstructionsSelectors.container, 'auth-status-page']
    ])
      .should('be.visible')
      .and('have.text', subTitle)
  }

  verifyStatusPageTitle(pageTitle: string) {
    cy.title().should('eq', pageTitle)
  }

  verifyAutoLoginToggleDisabled() {
    cy.get(pageSelectors.buttons.autoLoginToggle).then($el => {
      if ($el.attr('data-selected') === 'true') {
        cy.wrap($el).click().should('not.have.attr', 'data-selected')
        cy.get(pageSelectors.buttons.saveButton).click()
        cy.wait(1000) // wait for save action to be completed
      }
    })
  }

  verifyAutoLoginToggleEnabled() {
    cy.get(pageSelectors.buttons.autoLoginToggle).then($el => {
      const isSelected = $el.attr('data-selected') === 'true'
      if (!isSelected) {
        cy.wrap($el).click().should('have.attr', 'data-selected', 'true')
        cy.get(pageSelectors.buttons.saveButton).click()
        cy.wait(1000) // wait for save action to be completed
      }
    })
  }

  verifyConfigurationMSSubtitle(subTitle: string) {
    cy.get(pageSelectors.messages.configureViaMSSubtitle)
      .should('be.visible')
      .and('have.text', subTitle)
  }

  clickOnGrantAccessAndValidateButton() {
    cy.get(pageSelectors.buttons.grantAccessAndValidateButton).click()
  }

  verifyGrantAccessDialogTitle(title: string) {
    cy.get(pageSelectors.dialogs.grantAccessDialogTitle)
      .should('be.visible')
      .and('have.text', title)
  }

  verifyDisableGrantAccessCheckbox() {
    cy.get(pageSelectors.dialogs.grantAccessCheckbox).should('be.visible').and('be.disabled')
  }

  verifyDisableValidateButton() {
    cy.get(pageSelectors.buttons.validateButton).should('be.visible').and('be.disabled')
  }

  clickOnValidateButton() {
    cy.get(pageSelectors.buttons.validateButton).click()
  }

  clickOnCancelButton() {
    cy.get(pageSelectors.buttons.dialogCancelButton).click()
  }

  validateDialogClose() {
    cy.get(pageSelectors.buttons.validateButton).should('not.exist')
  }

  reloadPage() {
    cy.reload()
  }

  validateUrl(url: string) {
    cy.url().should('include', url)
  }

  validateResetTextbox() {
    cy.get(pageSelectors.inputs.searchTextbox).should('have.prop', 'value').and('be.empty')
  }

  verifySignUpToggleOn() {
    cy.get(pageSelectors.buttons.signUpToggleButton).should('have.attr', 'data-selected', 'true')
  }

  verifyAutoLoginToggleOn() {
    cy.get(pageSelectors.buttons.autoLoginToggle).should('have.attr', 'data-selected', 'true')
  }

  clickOnMagicLink() {
    cy.get(pageSelectors.navigation.magicLink).click()
  }

  verifyCardText(card: string) {
    cy.getFromSelectors([
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.cardKey, card.toLowerCase()],
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.titleKey, card.toLowerCase()]
    ])
      .should('be.visible')
      .and('have.text', card)
  }

  verifyCardProtocolText(protocol: string, card: string) {
    cy.getFromSelectors([
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.cardKey, card.toLowerCase()],
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.protocolKey, card.toLowerCase()]
    ])
      .should('be.visible')
      .and('have.text', protocol)
  }

  clickOnEmailToggleOffAndDisableButton() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.cardKey, 'email'],
      TestSelectors.components.SwitchSelectors.container,
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.toggleKey, 'email']
    ]).then($el => {
      if ($el.attr('data-selected') === 'true') {
        cy.wrap($el).click({ force: true })
        this.clickOnDisableButton()
      }
    })
  }

  clickOnEmailToggleOff() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.cardKey, 'email'],
      TestSelectors.components.SwitchSelectors.container,
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.toggleKey, 'email']
    ]).then($el => {
      if ($el.attr('data-selected') === 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
  }

  clickOnEmailToggleOn() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.cardKey, 'email'],
      TestSelectors.components.SwitchSelectors.container,
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.toggleKey, 'email']
    ]).then($el => {
      const isSelected = $el.attr('data-selected') === 'true'
      if (!isSelected) {
        cy.wrap($el).click({ force: true })
      }
    })
  }

  clickOnMicrosoftToggleOff() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      TestSelectors.components.SwitchSelectors.container,
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.toggleKey, 'microsoft']
    ]).then($el => {
      if ($el.attr('data-selected') === 'true') {
        cy.wrap($el).click({ force: true })
      }
    })
  }

  clickOnMicrosoftToggleOn() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      TestSelectors.components.SwitchSelectors.container,
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.toggleKey, 'microsoft']
    ]).then($el => {
      const isSelected = $el.attr('data-selected') === 'true'
      if (!isSelected) {
        cy.wrap($el).click({ force: true })
      }
    })
  }

  verifyDisableButton() {
    cy.getFromSelectors([
      TestSelectors.pages.AuthStatusRouteSelectors.confirmDialog.confirmButton
    ]).should('be.visible')
  }

  clickOnDisableButton() {
    cy.getFromSelectors([TestSelectors.pages.AuthStatusRouteSelectors.confirmDialog.confirmButton])
      .should('be.visible')
      .click()
  }

  verifyDisableDialogSubtitle(message: string) {
    cy.getFromSelectors([TestSelectors.pages.AuthStatusRouteSelectors.confirmDialog.description])
      .should('be.visible')
      .and('have.text', message)
  }

  verifyMagicLinkShouldNotBeDisplayed() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'magiclink-link']
    ]).should('not.exist')
  }

  verifyMicrosoftCardText(card: string) {
    cy.getFromSelectors([
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.cardKey, 'microsoft'],
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.titleKey, 'microsoft']
    ])
      .should('be.visible')
      .and('have.text', card)
  }

  verifyClosePopup() {
    cy.getFromSelectors([
      TestSelectors.pages.AuthStatusRouteSelectors.confirmDialog.confirmButton
    ]).should('not.exist')
  }

  verifyToastDesc(desc: string) {
    cy.get(pageSelectors.messages.toastDescription).should('be.visible').and('have.text', desc)
  }

  verifyRoleOptions(role: string) {
    cy.get(pageSelectors.dropdowns.groupRoleButton).click()
    cy.get(pageSelectors.dropdowns.selectGroupRole(role)).should('be.visible')
  }

  verifyRemoveGroupModalHeader(header: string) {
    cy.get(pageSelectors.messages.removeGroupModalTitle)
      .should('be.visible')
      .and('have.text', header)
  }

  verifyRemoveGroupModalSubTitle(subTitle: string) {
    cy.get(pageSelectors.messages.removeGroupModalSubTitle)
      .should('be.visible')
      .and('have.text', subTitle)
  }

  verifyRemoveGroupModalButton() {
    cy.wait(100) // 100ms delay ensures UI updates before verifying save button state
    cy.get(pageSelectors.buttons.removeRoleButton).should('be.visible')
  }
}

export default AuthenticationPage
