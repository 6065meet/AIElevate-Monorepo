import { Before, type DataTable, Given, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import EmailDigestPage from '../../../pages/emaildigestpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const dashboardPage = new DashboardPage()
const emailDigestPage = new EmailDigestPage()

Before({ tags: '@emaildigestautomation' }, () => {
  cy.session('internal-login-session', () => {
    loginPage.visit()
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail()
    loginPage.clickInternalContinueWithEmail()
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

When('user enter in Recipient email', (email: string) => {
  emailDigestPage.enterRecipientName()
})

When('user select organization', () => {
  emailDigestPage.selectOrgnization()
})

When('user select {string} status', (status: string) => {
  emailDigestPage.selectStatus(status)
})

When('user select the tomorrow date from date picker', () => {
  emailDigestPage.selectTomorrowDate()
})

When('user select time', () => {
  emailDigestPage.selectTime()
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

Then('verify that {string} header should be displayed in email digest page', (header: string) => {
  emailDigestPage.verifyEmailDigestHeader(header)
})

Then('verify that show all organization dropdown should be displayed in email digest page', () => {
  emailDigestPage.verifyShowAllOrganizationDropdown()
})

Then(
  'verify that {string} sort description should be displayed below the email digest header',
  (desc: string) => {
    emailDigestPage.verifyEmailDigestDescription(desc)
  }
)

Then('verify that total count should be matched with email digest available in list', () => {
  emailDigestPage.verifyEmailDigestCountWithList()
})

Then('verify that create digest schedule button should be visible', () => {
  emailDigestPage.verifyCreateDigestScheduleButton()
})

When('user enter {string} in column customization search', (column: string) => {
  emailDigestPage.enterColumnInSearchCustomizationCoulmnMenu(column)
})

Then(
  'verify that {string} should be displayed into the column customization list',
  (column: string) => {
    emailDigestPage.verifySearchInCustomizationColumnMenu(column)
  }
)

Then('verify that No columns should be displayed', () => {
  emailDigestPage.verifyNoColumnsWithIncorrectSearch()
})

When('user click on kabob menu of frequency column', () => {
  emailDigestPage.clickKabobMenuOfFrequencyColumn()
})

Then('verify below sort options should be displayed', (dataTable: DataTable) => {
  const expectedColumns = dataTable.raw().flat()
  emailDigestPage.verifySortOptions(expectedColumns)
})

When('user click on kabob menu of next send date column', () => {
  emailDigestPage.clickKabobMenuOfNextSendDateColumn()
})

Then('verify that menu bar should be closed', () => {
  emailDigestPage.verifyMenuClosed()
})

When('user click on empty area to close the pop up', () => {
  emailDigestPage.clickEmptyArea()
})

When('user create digest Scheduler from api', () => {
  emailDigestPage.createEmailDigestFromAPI()
})

When('user click on kabob menu', () => {
  emailDigestPage.clickOnKabobMenu()
})

Then('verify that below actionable options should be displayed', (dataTable: DataTable) => {
  const expectedColumns = dataTable.raw().flat()
  emailDigestPage.verifyActionMenuOptions(expectedColumns)
})

Then('verify that {string} title should be displayed into the view digest', (desc: string) => {
  emailDigestPage.verifyEmailDigestNameInDesc(desc)
})

Then('verify that email should be displayed into the Recipient email', () => {
  emailDigestPage.verifyRecipientName()
})

Then('verify that organization should be displayed into the view digest', () => {
  emailDigestPage.verifyOrganizationName()
})

Then('verify that status should be selected into the view digest', () => {
  emailDigestPage.verifyStatus()
})

Then('verify that frequency should be selcted into the view digest', () => {
  emailDigestPage.verifyFrequency()
})

Then('verify that date should be selected into the view digest', () => {
  emailDigestPage.verifyDate()
})

When('user click on view details scheduler digest option', () => {
  emailDigestPage.clickViewDigest()
})

Then('verify that preview report button should be displayed', () => {
  emailDigestPage.verifyPreviewButton()
})

Then('verify that Save changes button should be displayed', () => {
  emailDigestPage.verifySaveChangeButton()
})

Then('verify that delete option should be displayed from kabob menu', () => {
  emailDigestPage.clickEditKabobMenu()
  emailDigestPage.verifyEditDeleteKabobMenuOption()
})

Then('verify that edit option should be displayed from kabob menu', () => {
  emailDigestPage.verifyEditKabobMenuOption()
})

Then('verify that {string} messsage should be displayed', (message: string) => {
  emailDigestPage.verifyEmptyMessage(message)
})

Then('verify that default sorting should be in ascending order for next send date column', () => {
  emailDigestPage.verifyDefaultSortInNextSendDate()
})

Then('verify that email digest are sort in descending order', () => {
  emailDigestPage.sortEmailDigestByTitle('desc')
})

Then('user click on {string} option from kabob menu', (option: string) => {
  emailDigestPage.clickSortingOption(option)
})

When('user click on reset button from the pop up', () => {
  emailDigestPage.clickResetButtonFromPopup()
})

When('user enter {string} digest name in search textbox', (search: string) => {
  emailDigestPage.enterDigestName(search)
})

Then('verify that empty digest search textbox should be displayed', () => {
  emailDigestPage.emptyDigestSearchTextbox()
})

When('user click on X icon to remove the digest name', () => {
  emailDigestPage.clickXIcon()
})

When('user click on delete option from view digest kabob menu', () => {
  emailDigestPage.clickEditKabobMenu()
  emailDigestPage.clickEditDeleteKabobMenuOption()
})

Then('verify that delete confirmation dialog should be displayed', () => {
  emailDigestPage.verifyDeleteDialogConfirmation()
})

When('user click on edit option from view digest kabob menu', () => {
  emailDigestPage.clickEditKabobMenu()
  emailDigestPage.clickEditKabobMenuOption()
})

Then('verify that {string} frequency should be displayed into the list', (frequency: string) => {
  emailDigestPage.verifyFrequencyInList(frequency)
})

Then('verfiy that {string} count should be displayed into the recipients list', (count: string) => {
  emailDigestPage.verifyipientCountInList(count)
})

Then('verify that recently created org name should be displayed into the list', () => {
  emailDigestPage.verifyOrgNameInList()
})

Then('verify that next send date should not be empty in list', () => {
  emailDigestPage.verifyNextSendDateInList()
})

Then('verify that {string} status should be displayed into the list', (status: string) => {
  emailDigestPage.verifyStatusInList(status)
})

Then('verify that next send date should have {string} text into the list', (text: string) => {
  emailDigestPage.verifyNextSendDateForInActiveDigestInList(text)
})

When('user click on X icon to close the digest drawer', () => {
  emailDigestPage.clickXButtonCloseDrawer()
})

When('user click on discard digest changes button', () => {
  emailDigestPage.clickDiscardChanges()
})

Then('verify that digest title {string} should be displayed', (title: string) => {
  emailDigestPage.verifyDigestTitle(title)
})

Then('verify that digest description {string} should be displayed', (desc: string) => {
  emailDigestPage.verifyDigestDesc(desc)
})

Then('verify that description field should be empty by default', () => {
  emailDigestPage.verifyEmptyDigestDesc()
})

Then('verify that description placeholder text {string} should be displayed', (desc: string) => {
  emailDigestPage.verifyDigestDescPlaceHolderText(desc)
})

Then(
  'verify that {string} email subject line should be displayed by default',
  (emailSubject: string) => {
    emailDigestPage.verifyEmailSubjectText(emailSubject)
  }
)

Then(
  'verify that recipients placeholder text {string} should be displayed',
  (recipient: string) => {
    emailDigestPage.verifyRecipientsPlaceholder(recipient)
  }
)

Then(
  'verify that {string} text should be displayed below the recipients textbox',
  (text: string) => {
    emailDigestPage.verifyTotalEmailSendText(text)
  }
)

Then(
  'verify that organization placeholder text {string} should be displayed',
  (orgPlaceholder: string) => {
    emailDigestPage.verifyOrgPlaceholder(orgPlaceholder)
  }
)

Then(
  'verify that status placeholder text {string} should be displayed',
  (statusPlaceholder: string) => {
    emailDigestPage.verifyStatusPlaceholder(statusPlaceholder)
  }
)

Then(
  'verify that time placeholder text {string} should be displayed',
  (timePlaceholder: string) => {
    emailDigestPage.verifyTimePlaceholder(timePlaceholder)
  }
)

Then('verify that schedule card should be displayed', () => {
  emailDigestPage.verifyScheduleCard()
})

Then('verify that create digest schedule button should be enabled', () => {
  emailDigestPage.verifyEnableDigestSaveButton()
})

Then(
  'verify that frequency placeholder text {string} should be displayed',
  (frequnecyPlaceholder: string) => {
    emailDigestPage.verifyFrequencyPlaceholder(frequnecyPlaceholder)
  }
)

When('user click on cancel button', () => {
  emailDigestPage.clickCancelButton()
})

Then('verify that {string} discard digest pop up title should be displayed', (title: string) => {
  emailDigestPage.verifyDiscardDigestTitle(title)
})

Then(
  'verify that {string} discard digest pop up description should be displayed',
  (desc: string) => {
    emailDigestPage.verifyDiscardDigestSubHeader(desc)
  }
)

When('user click on cancel button from the discard digest pop up', () => {
  emailDigestPage.clickCancelButtonFromDiscardPopup()
})

Then('verify that discard pop up should be closed', () => {
  emailDigestPage.verifyDiscardDigestPopupClosed()
})

Then('verify that digest drawer should be closed', () => {
  emailDigestPage.verifyDigestDrawerClosed()
})

When('user enter digest name that is created from UI in search textbox', () => {
  emailDigestPage.searchUiCreatedDigest()
})

When('user remove the subject line', () => {
  emailDigestPage.clearEmailSubjectLine()
})

Then(
  'verify the description field validation message {string} should be displayed',
  (message: string) => {
    emailDigestPage.verifyDescMessage(message)
  }
)

Then(
  'verify the email subject line validation message {string} should be displayed',
  (message: string) => {
    emailDigestPage.verifySubjectLineMessage(message)
  }
)

Then(
  'verify the email recipients validation message {string} should be displayed',
  (message: string) => {
    emailDigestPage.verifyRecipientsMessage(message)
  }
)

Then(
  'verify the organization validation message {string} should be displayed',
  (message: string) => {
    emailDigestPage.verifyOrgMessage(message)
  }
)

Then('verify the status validation message {string} should be displayed', (message: string) => {
  emailDigestPage.verifyStatusMessage(message)
})

Then('verify the frequency validation message {string} should be displayed', (message: string) => {
  emailDigestPage.verifyFrequencyMessage(message)
})

Then('verify the start on validation message {string} should be displayed', (message: string) => {
  emailDigestPage.verifyStartOnMessage(message)
})

Then('verify the time validation message {string} should be displayed', (message: string) => {
  emailDigestPage.verifyTimeMessage(message)
})

When('user click on preview report button', () => {
  emailDigestPage.clickPreviewButton()
})

When('user enter {string} in email digest description textbox', (desc: string) => {
  emailDigestPage.enterDigestNameWithSpace(desc)
})

When('user enter {string} in email subject line', (subjectLine: string) => {
  emailDigestPage.enterSubjectLine(subjectLine)
})

When('user enter {string} in recipients email textbox', (email: string) => {
  emailDigestPage.enterRecipientWithSpace(email)
})

When('user click on delete button from digest delete pop up', () => {
  emailDigestPage.clickDeleteButtonFromPopup()
})
