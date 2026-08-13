import { Before, When } from '@badeball/cypress-cucumber-preprocessor'
import SecuritySettingsPage from '../../../pages/securitysettingspage'

const securitySettingsPage = new SecuritySettingsPage()

Before({ tags: '@securitysettingslogin' }, () => {
  cy.then(Cypress.session.clearAllSavedSessions)
  cy.then(Cypress.session.clearCurrentSessionData)

  cy.clearCookies()
  cy.clearLocalStorage()
  cy.clearAllSessionStorage()
})

When('I click on domain trash icon if it is enabled', () => {
  securitySettingsPage.clickOnDomainTrashIcon()
})
