import { TestSelectors } from '@/library-common-resources/testing'

class AuthenticationPage {
  verifyAuthenticationTab() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'sub-menu--toggle-button'],
      TestSelectors.components.ButtonSelectors.label
    ]).should('be.visible')
  }

  clickOnCloseButton() {
    const toggleBtn = '[data-testid-key="auth-submenu"] [data-testid-key="sub-menu--toggle-button"]'

    cy.get(toggleBtn)
      .invoke('attr', 'aria-expanded')
      .then(expanded => {
        if (expanded !== 'true') {
          cy.get(toggleBtn).click() // expand only when collapsed
        }
      })
  }

  clickOnOpenButton() {
    const toggleBtn = '[data-testid-key="auth-submenu"] [data-testid-key="sub-menu--toggle-button"]'

    cy.get(toggleBtn)
      .invoke('attr', 'aria-expanded')
      .then(expanded => {
        if (expanded === 'true') {
          cy.get(toggleBtn).click()
        }
      })
  }

  verifyAuthenticationMenuCollapsed() {
    cy.get('[data-testid-key="auth-submenu"] [data-testid-key="sub-menu--toggle-button"]').should(
      'have.attr',
      'aria-expanded',
      'true'
    )
  }

  verifyAuthenticationOpen() {
    cy.get('[data-testid-key="auth-submenu"] [data-testid-key="sub-menu--toggle-button"]').should(
      'have.attr',
      'aria-expanded',
      'false'
    )
  }

  verifyAuthenticationLinks(text: string) {
    cy.get('[data-testid-key="microsoft-link"] span').should('be.visible').and('have.text', text)
  }

  clickOnMSLinkFromAuthenticationSection() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'microsoft-link']
    ]).click()
  }

  verifyMicrosoftPageTitle(title: string) {
    cy.getFromSelectors([
      [TestSelectors.components.TypographySelectors.pageTitle.root, 'microsoft-route--page-header']
    ])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyContentOnMSPage(content: string) {
    cy.getFromSelectors([
      [TestSelectors.webapp.PageInstructionsSelectors.container, 'microsoft-route--page-header']
    ])
      .should('be.visible')
      .and('have.text', content)
  }

  verifyStatus(status: string) {
    cy.getFromSelectors([
      [TestSelectors.webapp.StatusAndProtocolSelectors.status.label, 'microsoft-route--page-header']
    ]).should('be.visible')
    cy.get(`span:contains("${status}")`).should('be.visible').and('have.text', status)
  }

  verifyProtocol() {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.StatusAndProtocolSelectors.protocol.label,
        'microsoft-route--page-header'
      ]
    ]).should('be.visible')
    cy.getFromSelectors([
      [
        TestSelectors.webapp.StatusAndProtocolSelectors.protocol.value,
        'microsoft-route--page-header'
      ]
    ]).should('be.visible')
  }

  verifySaveButtonShouldBeDisplayed() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'button-save']
    ]).should('be.visible')
  }

  verifyDisabledSaveButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'button-save']])
      .should('be.visible')
      .and('be.disabled')
  }

  verifySaveButtonEnabled() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'button-save']])
      .should('be.visible')
      .and('be.enabled')
  }

  clickOnSignUpToggle() {
    cy.getFromSelectors([
      [TestSelectors.components.SwitchSelectors.input, 'microsoft-route--sign-up-toggle']
    ]).click()
  }

  verifyCard(cardName: string) {
    cy.get(`div[data-testid="page-content-body"] h2:contains("${cardName}")`)
      .scrollIntoView()
      .should('be.visible')
  }

  verifyOptionInGeneralCard(option: string) {
    cy.get(`div[data-testid="page-content-row-header"] h3:contains("${option}")`).should(
      'be.visible'
    )
  }

  enterSearchText(search: string) {
    cy.wait(1000) // Added the static wait for 1 sec as dynamic wait are not working and tab getting refershed after clicking on config tab
    cy.getFromSelectors([TestSelectors.webapp.ConfigRouteSubmenuSelectors.searchInput]).type(search)
  }

  clickOnXIcon() {
    cy.get('[data-testid-key="clear-search-button"]').click()
  }

  verifyEmptySearchTextbox() {
    cy.getFromSelectors([TestSelectors.webapp.ConfigRouteSubmenuSelectors.searchInput]).should(
      'be.empty'
    )
  }

  verifySearchedTab(searchTab: string) {
    cy.get('[data-testid="config-route-submenu--content"] a[data-testid="link--container"]>span')
      .should('be.visible')
      .and('have.text', searchTab)
  }

  verifyErrorMessage(message: string) {
    cy.getFromSelectors([TestSelectors.webapp.ConfigRouteSubmenuSelectors.noResults])
      .should('be.visible')
      .and('have.text', message)
  }

  verifyDisabledTrashIcon() {
    cy.get('[data-testid="table--cell"] [data-testid="button--container"]')
      .should('be.visible')
      .and('be.disabled')
  }

  verifyEnabledTrashIcon() {
    cy.get('[data-testid="table--cell"] [data-testid="button--container"]')
      .should('be.visible')
      .and('be.enabled')
  }

  enterGroupName(groupName: string) {
    cy.get('[data-testid="field--group"] [data-testid="textfield--input"]').clear().type(groupName)
  }

  removeGroupNameFromTextbox() {
    cy.get('[data-testid="field--group"] [data-testid="textfield--input"]').clear()
  }

  clickOnGroupRole(groupRole: string) {
    cy.get('[data-testid="table--cell"] [data-testid="select--trigger"]').click()
    cy.get(`div[data-selection-mode="single"] > div > div:contains("${groupRole}")`).dblclick(
      30,
      10
    )
  }

  clickOnSaveButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'button-save']
    ]).click({ force: true })
  }

  verifyCreatedGroupRoleText(createdRoleText: string) {
    cy.get('[data-testid="field--group"] [data-testid="textfield--input"]')
      .should('have.value', createdRoleText)
      .and('include.value', createdRoleText)
  }

  clickOnTrashIcon() {
    cy.get('[data-testid="table--cell"] [data-testid="button--container"]').click()
  }

  clickOnRemoveButton() {
    cy.wait(100) // 100ms delay ensures UI updates before verifying save button state
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'microsoft-route--delete-confirmation-remove'
      ]
    ])
      .should('be.visible')
      .and('be.enabled')
      .click()
  }

  verifyDeletedGroupRoleText(createdRoleText: string) {
    cy.get('[data-testid="field--group"] [data-testid="textfield--input"]')
      .should('have.value', '')
      .and('not.include.value', createdRoleText)
  }

  verifyDisableAddGroupButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'microsoft-route--add-role-button']
    ]).should('be.disabled')
  }

  verifyEnableAddGroupButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'microsoft-route--add-role-button']
    ]).should('be.enabled')
  }

  verifyToastMessage(message: string) {
    cy.getFromSelectors([TestSelectors.webapp.ToastSelectors.title])
      .should('be.visible')
      .and('have.text', message)
  }

  verifyTitleOfConfirmationModal(title: string) {
    cy.getFromSelectors([TestSelectors.components.DialogSelectors.title])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyTitleOfDisableModal(title: string) {
    cy.getFromSelectors([TestSelectors.pages.AuthStatusRouteSelectors.confirmDialog.title])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyLeaveAnywayButton() {
    cy.getFromSelectors([TestSelectors.webapp.LoginSettingsSelectors.leaveAnywayButton]).should(
      'be.visible'
    )
  }

  verifyBackButton() {
    cy.getFromSelectors([
      TestSelectors.pages.AuthStatusRouteSelectors.confirmDialog.cancelButton
    ]).should('be.visible')
  }

  verifyBackButtonForLeaveAnywayDialog() {
    cy.getFromSelectors([TestSelectors.components.ButtonSelectors.container]).should('be.visible')
  }

  clickBackButtonForLeaveAnywayDialog() {
    cy.get('[data-testid="dialog--footer"] [data-testid="button--container"]').click()
  }

  clickOnLeaveAnywayButton() {
    cy.getFromSelectors([TestSelectors.webapp.LoginSettingsSelectors.leaveAnywayButton])
      .should('be.visible')
      .click()
  }

  clickOnBackButton() {
    cy.getFromSelectors([TestSelectors.pages.AuthStatusRouteSelectors.confirmDialog.cancelButton])
      .should('be.visible')
      .click()
  }

  verifySignUpToggleDisabled() {
    cy.getFromSelectors([
      [TestSelectors.components.SwitchSelectors.input, 'microsoft-route--sign-up-toggle']
    ]).then($el => {
      if ($el.attr('data-selected') === 'true') {
        cy.wrap($el).click().should('not.have.attr', 'data-selected')
        cy.getFromSelectors([
          [TestSelectors.components.ButtonSelectors.container, 'button-save']
        ]).click()
        cy.wait(1000) // wait for save action to be completed
      }
    })
  }

  verifySignUpToggleEnabled() {
    cy.getFromSelectors([
      [TestSelectors.components.SwitchSelectors.input, 'microsoft-route--sign-up-toggle']
    ]).then($el => {
      const isSelected = $el.attr('data-selected') === 'true'
      if (!isSelected) {
        cy.wrap($el).click().should('have.attr', 'data-selected', 'true')
        cy.getFromSelectors([
          [TestSelectors.components.ButtonSelectors.container, 'button-save']
        ]).click()
        cy.wait(1000) // wait for save action to be completed
      }
    })
  }

  clickOnRemoveGroupRoleButtonIFEnabled() {
    cy.get('body').then($body => {
      const $btn = $body.find('[data-testid="table--cell"] [data-testid="button--container"]')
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
    cy.get('ol.flex-nowrap[aria-label="Breadcrumbs"] li span.font-normal').then($spans => {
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
    cy.getFromSelectors([
      [TestSelectors.components.SwitchSelectors.input, 'microsoft-route--auto-login-toggle']
    ]).then($el => {
      if ($el.attr('data-selected') === 'true') {
        cy.wrap($el).click().should('not.have.attr', 'data-selected')
        cy.getFromSelectors([
          [TestSelectors.components.ButtonSelectors.container, 'button-save']
        ]).click()
        cy.wait(1000) // wait for save action to be completed
      }
    })
  }

  verifyAutoLoginToggleEnabled() {
    cy.getFromSelectors([
      [TestSelectors.components.SwitchSelectors.input, 'microsoft-route--auto-login-toggle']
    ]).then($el => {
      const isSelected = $el.attr('data-selected') === 'true'
      if (!isSelected) {
        cy.wrap($el).click().should('have.attr', 'data-selected', 'true')
        cy.getFromSelectors([
          [TestSelectors.components.ButtonSelectors.container, 'button-save']
        ]).click()
        cy.wait(1000) // wait for save action to be completed
      }
    })
  }

  verifyConfigurationMSSubtitle(subTitle: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.SectionSubtitleSelectors.container,
        'microsoft-route--configure-login-description'
      ]
    ])
      .should('be.visible')
      .and('have.text', subTitle)
  }

  clickOnGrantAccessAndValidateButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'microsoft-route--grant-access-button']
    ]).click()
  }

  verifyGrantAccessDialogTitle(title: string) {
    cy.getFromSelectors([
      [TestSelectors.components.DialogSelectors.title, 'microsoft-route--grant-access-modal']
    ])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyDisableGrantAccessCheckbox() {
    cy.get('[data-testid="checkbox--input"] div').should('be.visible').and('be.disabled')
  }

  verifyDisableValidateButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'microsoft-route--grant-access-validate']
    ])
      .should('be.visible')
      .and('be.disabled')
  }

  clickOnValidateButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'microsoft-route--grant-access-validate']
    ]).click()
  }

  clickOnCancelButton() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'microsoft-route--grant-access-cancel']
    ]).click()
  }

  validateDialogClose() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'microsoft-route--grant-access-cancel']
    ]).should('not.exist')
  }

  reloadPage() {
    cy.reload()
  }

  validateUrl(url: string) {
    cy.url().should('include', url)
  }

  validateResetTextbox() {
    cy.getFromSelectors([TestSelectors.webapp.ConfigRouteSubmenuSelectors.searchInput])
      .should('have.prop', 'value')
      .and('be.empty')
  }

  verifySignUpToggleOn() {
    cy.getFromSelectors([
      [TestSelectors.components.SwitchSelectors.input, 'microsoft-route--sign-up-toggle']
    ]).should('have.attr', 'data-selected', 'true')
  }

  verifyAutoLoginToggleOn() {
    cy.getFromSelectors([
      [TestSelectors.components.SwitchSelectors.input, 'microsoft-route--auto-login-toggle']
    ]).should('have.attr', 'data-selected', 'true')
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
    cy.get('div[data-testid="toast-description"]').should('be.visible').and('have.text', desc)
  }

  verifyRoleOptions(role: string) {
    cy.get('[data-testid="table--cell"] [data-testid="select--trigger"]').click()
    cy.get(`div[data-selection-mode="single"] > div > div:contains("${role}")`).should('be.visible')
  }

  verifyRemoveGroupModalHeader(header: string) {
    cy.getFromSelectors([
      TestSelectors.pages.MicrosoftRouteSelectors.roles.deleteConfirmationModal.title
    ])
      .should('be.visible')
      .and('have.text', header)
  }

  verifyRemoveGroupModalSubTitle(subTitle: string) {
    cy.getFromSelectors([
      TestSelectors.pages.MicrosoftRouteSelectors.roles.deleteConfirmationModal.description
    ])
      .should('be.visible')
      .and('have.text', subTitle)
  }

  verifyRemoveGroupModalButton() {
    cy.wait(100) // 100ms delay ensures UI updates before verifying save button state
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'microsoft-route--delete-confirmation-remove'
      ]
    ]).should('be.visible')
  }

  verifyCancelForRemoveRole() {
    cy.getFromSelectors([
      [
        TestSelectors.components.ButtonSelectors.container,
        'microsoft-route--delete-confirmation-cancel'
      ]
    ]).should('be.visible')
  }

  verifyDefaultRoleDesc(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.SectionSubtitleSelectors.container,
        'microsoft-route--default-role-description'
      ]
    ])
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', desc)
  }

  verifyDefaultRoleOption(role: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'microsoft-route--default-role-select']
    ]).click()
    const roleOption = 'role_' + role.replaceAll(' ', '_').toLowerCase()
    cy.getFromSelectors([
      TestSelectors.components.SelectSelectors.popover,
      TestSelectors.components.SelectSelectors.listbox,
      [TestSelectors.components.ListBoxSelectors.item, roleOption]
    ]).should('be.visible')
  }

  clickRoleFromDefault(role: string) {
    cy.getFromSelectors([
      [TestSelectors.components.SelectSelectors.trigger, 'microsoft-route--default-role-select']
    ]).click()
    const roleOption = 'role_' + role.replaceAll(' ', '_').toLowerCase()
    cy.getFromSelectors([
      TestSelectors.components.SelectSelectors.popover,
      TestSelectors.components.SelectSelectors.listbox,
      [TestSelectors.components.ListBoxSelectors.item, roleOption]
    ]).click()
  }

  enterUrl(endPoint: string) {
    cy.visit('https://app.test-env.eng.ailevate.com' + endPoint)
  }

  clickOnCard(cardName: string) {
    cy.getFromSelectors([
      [TestSelectors.pages.AuthStatusRouteSelectors.authCards.cardKey, cardName.toLowerCase()]
    ]).click()
  }

  verifyMicrosoftPageNotOpen() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'button-save']
    ]).should('not.exist')
  }

  verifyMagicLinkPageNotOpen() {
    cy.getFromSelectors([
      TestSelectors.webapp.PageContentSelectors.container,
      [TestSelectors.webapp.PageContentSelectors.container, 'magic-link-route'],
      [TestSelectors.components.LoginHeaderSelectors.container, 'magic-link-route--page-header'],
      [TestSelectors.components.TypographySelectors.pageTitle.root, 'magic-link-route--page-header']
    ]).should('not.exist')
  }

  verifyMicrosoftNewAccountHeader(header: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.heading.root,
        'microsoft-route--activate-new-account-title'
      ]
    ]).should('have.text', header)
  }

  verifyMicrosoftNewAccountDesc(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.SectionSubtitleSelectors.container,
        'microsoft-route--activate-new-account-description'
      ]
    ]).should('have.text', desc)
  }

  verifyMicrosoftActivateNewAccountToggle() {
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'microsoft-route--activate-new-account-toggle'
      ]
    ]).should('be.visible')
  }

  clickOnActivateNewAccountToggleOff() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'microsoft-route--activate-new-account-toggle'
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

  clickOnActivateNewAccountToggleOn() {
    cy.wait(2000) //Options are not enabled. So, added the static wait
    cy.getFromSelectors([
      [
        TestSelectors.components.SwitchSelectors.input,
        'microsoft-route--activate-new-account-toggle'
      ]
    ]).then($el => {
      const isSelected = $el.attr('data-selected') === 'true'
      if (!isSelected) {
        cy.wrap($el).click({ force: true })
        cy.getFromSelectors([
          [TestSelectors.components.ButtonSelectors.container, 'button-save']
        ]).click()
        cy.wait(1000) //wait for save to be completed
      }
    })
  }
}

export default AuthenticationPage
