@emaildigestautomation
Feature: Email Digest Verification UI tests

    Background:
        Given I am on the Dashboard page
        And I click on Email Digest link

    @beta
    Scenario: Verify that user is able to create the new email digest
        When user click on create digest schedule button
        And user enter "Test Email digest" title in email digest textbox
        And user enter "automation_user1@ailevatetest.onmicrosoft.com" in Recipient email
        And user select "static - do not delete" organization
        And user select "Active" status
        And user select the today date from date picker
        And user select "00:00" time
        And user select "Daily" frequency
        And user click on create digest schedule button to create digest
        Then verify that "New Schedule Created" toast notification should be displayed

    @beta
    Scenario: Verify that user is able to search with recently created digest name
        When user click on create digest schedule button
        And user enter "Test Email digest" title in email digest textbox
        And user enter "automation_user1@ailevatetest.onmicrosoft.com" in Recipient email
        And user select "static - do not delete" organization
        And user select "Active" status
        And user select the today date from date picker
        And user select "00:00" time
        And user select "Daily" frequency
        And user click on create digest schedule button to create digest
        Then verify that "New Schedule Created" toast notification should be displayed
        When user enter digest name in search textbox
        Then verify that search digest name shoud be displayed into the list

    @beta
    Scenario: Verify that user is able to sort the email digest
        When user click on title header of email digest
        Then verify that email digest are sort in ascending order