import { Before, Then, When, Given } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'
import EmailDigestPage from 'cypress/e2e/pages/emaildigestpage'

const loginPage = new LoginPage()
const dashboardPage = new DashboardPage()
const emailDigestPage = new EmailDigestPage()

Before({ tags: '@emaildigestautomation' }, () => {
  cy.session('microsoft-login-session', () => {
    loginPage.visit()
    loginPage.clickMicrosoftLoginButton()
    loginPage.loginWithMicrosoftEntraID()
    dashboardPage.verifyPageLoaded()
  })
})

Given('I click on Email Digest link', () => {
  emailDigestPage.clickEmailDigestLink()
})

When('user click on create digest schedule button', () => {
  emailDigestPage.clickCreateDigest()
})

When('user enter {string} title in email digest textbox', (digestName: string) => {
  emailDigestPage.enterEmailDigest(digestName)
})

When('user enter {string} in Recipient email', (email: string) => {
  emailDigestPage.enterRecipientName(email)
})

When('user select {string} organization', (organizationName: string) => {
  emailDigestPage.selectOrgnization(organizationName)
})

When('user select {string} status', (status: string) => {
  emailDigestPage.selectStatus(status)
})

When('user select the today date from date picker', () => {
  emailDigestPage.selectTodayDate()
})

When('user select {string} time', (time: string) => {
  emailDigestPage.selectTime(time)
})

When('user select {string} frequency', (frequency: string) => {
  emailDigestPage.selectFrequency(frequency)
})

When('user click on create digest schedule button to create digest', () => {
  emailDigestPage.clickSaveDigest()
})

When('user enter digest name in search textbox', () => {
  emailDigestPage.enterSearchDigestName()
})

Then('verify that search digest name shoud be displayed into the list', () => {
  emailDigestPage.verifyDigestInList()
})

When('user click on title header of email digest', () => {
  emailDigestPage.clickTitleHeader()
})

Then('verify that email digest are sort in ascending order', () => {
  emailDigestPage.sortEmailDigestByTitle('asc')
})
