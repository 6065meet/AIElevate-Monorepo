@athenaemaildigestautomation
Feature: Email Digest Verification UI tests

    Background:
        Given I am on the Dashboard page
        And I click on Email Digest link

    @athenahealth @beta
    Scenario: Verify that user is able to create the new email digest
        When I create Athena EHR from API
        And I reload the page
        When user click on create digest schedule button
        And user enter "UI Automation Email digest" title in email digest textbox
        And user enter in Recipient email
        And user select organization
        And user select "Active" status
        And user select the tomorrow date from date picker
        And user select time
        And user select "Daily" frequency
        And user click on create digest schedule button to create digest
        Then verify that "New Schedule Created" toast notification should be displayed

    @athenahealth @beta
    Scenario: Verify that user is able to search with recently created digest name
        When user create athena digest Scheduler from api
        And I reload the page
        And user enter digest name in search textbox
        Then verify that search digest name shoud be displayed into the list

    @athenahealth @beta
    Scenario: Verify that user is able to edit the email digest
        When user create athena digest Scheduler from api
        And I reload the page
        And user enter digest name in search textbox
        And user click on kabob menu
        And user click on view details scheduler digest option
        And user click on edit option from view digest kabob menu
        And user enter "Edit UI Automation Email digest" title in email digest textbox
        And user click on create digest schedule button to create digest
        Then verify that "Changes Successfully Saved" toast notification should be displayed
        When user click on X icon to close the digest drawer

    @athenahealth @beta
    Scenario: Verify that delete dialog confirmation should be displayed
        When user create athena digest Scheduler from api
        And I reload the page
        And user enter digest name in search textbox
        And user click on kabob menu
        And user click on view details scheduler digest option
        And user click on delete option from view digest kabob menu
        Then verify that delete confirmation dialog should be displayed
        When user click on delete button from digest delete pop up
        Then verify that "Email Schedule Successfully Deleted" toast notification should be displayed

    @athenahealth @beta
    Scenario: Verify that email digest should be in error state if deleted the EHR connection
        When user create athena digest Scheduler from api
        And I reload the page
        And user deleted the created organization from api
        And I reload the page
        And user enter digest name in search textbox
        Then verify that Error state should be displayed