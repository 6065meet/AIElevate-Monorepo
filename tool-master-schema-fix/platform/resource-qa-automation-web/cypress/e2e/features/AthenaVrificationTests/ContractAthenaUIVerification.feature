@athenacontracts
Feature: Contracts UI tests

    Background:
        Given I am on the Dashboard page
        When user click on True pay link
        And user click on contracts link

    @stable @athenahealth
    Scenario: Verify that user is able to Active, Inactive and Delete contract from the listing page
        When I create Athena EHR from API
        And I reload the page
        When user click on contracts link
        And I wait for loading animation should be disappear
        When user click on create contract button
        And user enter "UI automation contract" in contract name textbox
        And user select "11Med Funding" payer from payer dropdown
        And user select recently create ehr from Organization dropdown
        And user select today date in Effective date textbox
        And user select tomorrow date in end date textbox
        And user upload the Standard Charges file
        And user click on create contract button to complete the contract creation
        And user click on go to contract button
        And user click on active contract button
        And user click on confrim and activate new contract
        And user click on True pay link
        And user click on contracts link
        And user search with recently created contract name in contract screen
        And user click on "deactivate" contract option from kabob menu
        Then verify that deactivate contract button should be stay disabled
        When user enter "deactivate" text into the deactivate contract textbox
        And user click on deactivate contract button
        Then verify that "Contract Successfully Deactivated" toast message is displayed
        And verify that "Inactive" status for that contract should be displayed
        Then verify that "delete" option should be displayed in kabob menu
        When user click on "delete" contract option from kabob menu
        And user enter "delete" in delete confirmation textbox
        And user click on delete contract button from pop up
        Then verify that "Contract Deleted" toast notification should be displayed

    @stable @athenahealth
    Scenario: Verify that user is able to active the inactive contract
        When I create Athena EHR from API
        And I reload the page
        When user click on contracts link
        And I wait for loading animation should be disappear
        When user click on create contract button
        And user enter "UI automation contract" in contract name textbox
        And user select "11Med Funding" payer from payer dropdown
        And user select recently create ehr from Organization dropdown
        And user select today date in Effective date textbox
        And user select tomorrow date in end date textbox
        And user upload the Standard Charges file
        And user click on create contract button to complete the contract creation
        And user click on go to contract button
        And user click on active contract button
        And user click on confrim and activate new contract
        And user click on True pay link
        And user click on contracts link
        And user search with recently created contract name in contract screen
        And user click on "deactivate" contract option from kabob menu
        When user enter "deactivate" text into the deactivate contract textbox
        And user click on deactivate contract button
        Then verify that "Contract Successfully Deactivated" toast message is displayed
        And verify that "Inactive" status for that contract should be displayed
        When user click on recently created contract name
        And user click on active contract button
        And user click on confrim and activate new contract

    @stable @athenahealth
    Scenario: Verify that active contract status changed to inactive if ehr connection is deleted
        When I create Athena EHR from API
        And I reload the page
        And user click on contracts link
        And I wait for loading animation should be disappear
        And user click on create contract button
        And user enter "UI automation contract" in contract name textbox
        And user select "11Med Funding" payer from payer dropdown
        And user select recently create ehr from Organization dropdown
        And user select yesterday date in Effective date textbox
        And user select yesterday date in end date textbox
        And user upload the Standard Charges file
        And user click on create contract button to complete the contract creation
        And user click on go to contract button
        And user click on active contract button
        And user click on confrim and activate new contract
        And user deleted the created organization from api
        And user click on True pay link
        And user click on contracts link
        And user search with recently created contract name in contract screen
        Then verify that "inactive" status for that contract should be displayed
        When user click on recently created contract name
        Then verify that active contract button should not be displayed