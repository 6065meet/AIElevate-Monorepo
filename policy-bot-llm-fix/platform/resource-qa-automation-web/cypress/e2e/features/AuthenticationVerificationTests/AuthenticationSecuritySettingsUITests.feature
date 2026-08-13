@securitysettings
Feature: Authentication Security Settings UI Verification

    Background:
        Given I am on the Dashboard page
        When I click on the Config link in the left panel

    @AI-6792 @beta
    Scenario: Verify the user is able to navigate to security settings page
        When I click on security settings page from authentication section
        Then verify that "Security Settings" page header should be displayed after clicking on security settings link

    @AI-6792 @beta
    Scenario: Verify the user is able to navigate to security settings page from url
        When I enter the url "https://app.test-env.eng.ailevate.com/config/security-settings" for security settings page
        Then verify that "Security Settings" page header should be displayed after clicking on security settings link

    @AI-6793 @AI-6794 @beta
    Scenario: Verify the components on the security settings page
        When I click on security settings page from authentication section
        Then verify that "Revenue Recovery - Security Settings" page title should be displayed
        And verify that "Manage access controls to enhance security and restrict unauthorized access." sub header should be visible
        And verify that save button should be disabled
        And verify that "IP Allow List" IP section should be visible
        And verify that "Trusted Domain List" trusted domain section should be visible

    @AI-6796 @beta
    Scenario: Verify that user see first empty record to add Allowed IPs and Trusted Domains
        When I click on security settings page from authentication section
        And I turned on the toggle for the IP Allow list
        Then verify that "Input IP address" placeholder should be displayed
        And verify that "Add description" desc placeholder should be displayed
        And verify that disabled trash icon should be displayed in ip allowed list
        And verify that Add ip address button should be disabled