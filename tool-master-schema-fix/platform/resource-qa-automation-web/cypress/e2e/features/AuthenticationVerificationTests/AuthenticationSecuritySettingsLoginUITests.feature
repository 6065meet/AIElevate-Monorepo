@securitysettingslogin
Feature: Authentication Security Settings Login UI Verification

    @AI-6803 @intensive2
    Scenario: verify white-listed trusted domain workflow
        Given user logged into the system with internal user
        And I am on the Dashboard page
        When I click on the Config link in the left panel
        And I click on security settings page from authentication section
        And I turned on the toggle for the trusted domain list
        And I click on domain trash icon if it is enabled
        And I enter the "ailevatetest.onmicrosoft.com" in domain name textbox
        And I enter the "Test Description" in domain desc textbox
        And I click on save button
        When I click on profile icon
        And I click on logout option
        And I try to login with the restricted domain user email which has "internal" role
        Then verify that "This email is restricted by your organization's security settings. Try a different email or contact your admin for assistance." error message should be displayed on login page

    @AI-6802 @intensive2
    Scenario: Verify logged in non-admin user is immediately affected by security settings changes to Domains
        Given user logged into the system with internal user
        And I am on the Dashboard page
        When I click on the Config link in the left panel
        And I click on security settings page from authentication section
        And I turned on the toggle for the trusted domain list
        And I click on domain trash icon if it is enabled
        And I turned off the toggle for the trusted domain list
        And I click on save button
        When I click on profile icon
        And I click on logout option
        And I try to login with the restricted domain user email which has "internal" role
        And I turned on the toggle for the trusted domain list
        And I enter the "ailevatetest.onmicrosoft.com" in domain name textbox
        And I enter the "Test Description" in domain desc textbox
        And I click on save button
        Then verify that "Successfully Saved" toast message is displayed
        And I should see the Microsoft login button after changing the status