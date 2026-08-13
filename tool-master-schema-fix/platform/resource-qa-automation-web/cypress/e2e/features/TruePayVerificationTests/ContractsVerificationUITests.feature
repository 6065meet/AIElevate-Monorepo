@Contracts
Feature: Contracts UI tests

    Background:
        Given I am on the Dashboard page
        When user click on True pay link
        And user click on contracts link

    @intensive2 @beta
    Scenario: Verify that user is able to create the contract
        When I create EHR from API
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

    @intensive2 @AI-9317
    Scenario: Verify that contract tab should be displayed under the true pay module
        Then verify that Contracts tab should be displayed

    @intensive2 @AI-9328
    Scenario: Verify that user is able to apply the filter for the contract
        When user apply the contract filter
        Then verify that "UI automation contract" should be displayed into list
        When user click on clear all filters
        Then verify that applied filter should be removed

    @intensive2 @AI-9329
    Scenario: Verify that user is able to apply the filter for the active status
        When user apply the contract "active" status filter
        Then verify that "active" status for that contract should be displayed
        When user click on clear all filters
        Then verify that applied filter should be removed

    @AI-9320 @intensive2
    Scenario: Verify that table displays the Contract Name, Payer, Organization, Effective Date, End Date and Status
        Then verify that below columns should be displayed
            | Contract Name  |
            | Payer          |
            | Organization   |
            | Effective Date |
            | End Date       |
            | Status         |

    @AI-9323 @intensive2
    Scenario: Verify that user should be able to apply the payer filter
        When user apply the "Aetna" payer filter
        Then verify that "Aetna" should be displayed into the payer list column
        And verify that "11Med Funding" should not be displayed into the payer list column
        When user click on clear all filters
        Then verify that applied filter should be removed

    @AI-9326 @beta
    Scenario: Verify that user is able to search by "<contract_name>"
        When user enter "<contract_name>" in contract name search textbox
        Then verify that "<expected_contract_name>" should be displayed into list

        Examples:
            | contract_name          | expected_contract_name |
            | UI automation contract | UI automation contract |
            | automation contract    | UI automation contract |
            | UI automation          | UI automation contract |

    @AI-10891 @beta
    Scenario: Verify Contract - Standard Charges table shows in True Pay page
        When user search with recently created contract name in contract screen
        And user click on contract name
        Then verify that Methodology icon should be displayed
        And verify that below fields should be displayed in contracts - Standard Charges
            | Code Type            |
            | Code                 |
            | Contracted Rate      |
            | Estimated Amount     |
            | Plan                 |
            | Description          |
            | Methodology          |
            | Gross Charge         |
            | Discounted Cash      |
            | Minimum Charge       |
            | Maximum Charge       |
            | Contract             |
            | Setting              |
            | Standard Charge %    |
            | Negotiated Algorithm |
            | Drug Unit            |
            | Drug Type            |
            | Generic Notes        |
            | Payer Notes          |
            | Modifiers            |

    @AI-10891 @intensive2
    Scenario: Verify that code type column by default in ascending order
        When user search with recently created contract name in contract screen
        And user click on contract name
        Then verify that code type column should be in ascending order

    @AI-9878 @intensive2
    Scenario: Verify that user can see list of contracts from the True Pay page
        When user search with recently created contract name in contract screen
        Then verify that recently created contract should be displayed into list

    @AI-9884 @intensive2
    Scenario: Verify that after clicking on contract name it should open the contract page
        When user search with recently created contract name in contract screen
        And user click on contract name
        Then verify that contract page should be opened and title should be displayed

    @AI-11612 @intensive2
    Scenario: Verify that I can go to the Contract Modifiers section from the contracts
        When user search with recently created contract name in contract screen
        And user click on contract name
        Then verify that below options should be displayed in opened contract
            | Standard Charges |
            | Provisions       |
            | Modifiers        |
        When user click on Modifiers tab
        Then verify that Add Modifiers button should be visible
        And verify that plus icon should be displayed beside filter option in Modifiers screen
        And verify that Columns should be displayed

    @AI-11651 @intensive2
    Scenario: Verify that search does not retain when navigating away from page
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Modifiers tab
        And user enter "Test Modifier" in Modifier search textbox
        And user click on Provisions tab
        And user click on Modifiers tab
        Then verify that Modifier search textbox should be empty

    @AI-11651 @intensive2
    Scenario: Verify that search does not retain when refresh page
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Modifiers tab
        And user enter "Test Modifier" in Modifier search textbox
        And I reload the page
        Then verify that Modifier search textbox should be empty

    @intensive2 @AI-9544
    Scenario: Verify that Create Contract button is navigated to Create Contract input form
        When user click on create contract button
        Then verify that "Create Contracts using the AI Agent" contract title should be displayed
        And verify that "Complete the step below to create new contracts using the Revenue Recovery AI Agent. You will need to review and validate results." contract description should be displayed below title
        And verify breadcrumb path as "True Pay > Create Contracts using the AI Agent"
        And verify that "Revenue Recovery - Create Contracts using the AI Agent" page title should be displayed

    @intensive2 @AI-9545
    Scenario: Verify that enter contract details and upload standard charges label should be displayed
        When user click on create contract button
        Then verify that "Enter Contract Details" section header should be displayed in contract screen
        And verify that "Upload Standard Charges" section header should be displayed for the upload contract section

    @intensive2 @AI-9546
    Scenario: Verify that fields validation should be appear for contract details
        When user click on create contract button
        And user click on create contract button to complete the contract creation
        Then verify that "Contract Name is required." field message for contract field
        And verify that "Selection required." field message for the Payer
        And verify that "Selection required." field message for the Organization
        And verify that "Effective date is required." field message for the Effective date
        And verify that "End date is required." field message for the end date

    @intensive2 @AI-9547
    Scenario: Verify that only "<search>" search keyword suggestion should be displayed
        When user click on create contract button
        And user enter "<search>" in payer search textbox
        Then verify that only "<expected_search>" should be displayed into the list

        Examples:
            | search                       | expected_search              |
            | 5Star Life Insurance Company | 5Star Life Insurance Company |
            | 5Star Life                   | 5Star Life Insurance Company |
            | Life Insurance Company       | 5Star Life Insurance Company |
            | 20/20 Eye Care Network       | 20/20 Eye Care Network       |
            | 20/20                        | 20/20 Eye Care Network       |

    @intensive2 @AI-9547
    Scenario: Verify that No results found error message should be displayed
        When user click on create contract button
        And user enter "afassafaf" in payer search textbox
        Then verify that "No results found" error message displayed if payer is not found

    @intensive2 @AI-9548
    Scenario: Verify Organization dropdown shows all organizations in the application in Org picker component
        When user click on create contract button
        Then verify that EHR count should be matched with the organization dropdown in contract screen

    @intensive2 @AI-9549
    Scenario: Verify that user is able to download the csv and toast notification trigger to confirm download
        When user click on create contract button
        And user click on download csv template
        Then verify that "CSV Template Downloaded" toast notification should be displayed

    @intensive2 @AI-9623
    Scenario: Verify failed to download CSV template throws failed toast notification
        When user click on create contract button
        And user click on download csv template with block state
        Then verify that "Download Failed" toast notification should be displayed

    @intensive2 @AI-9552
    Scenario: Verify that after clicking on cancel button Leave anyway pop up should be displayed
        When user click on create contract button
        And user enter "UI automation contract" in contract name textbox
        And user click on cancel button to close the contract creation screen
        Then verify that "Leave Contract Creation?" pop up should be displayed
        And verify that Leave Anyway button should be displayed
        And verify that back button should be displayed in Leave anyway dialog
        When I click on leave anyway button

    @intensive2 @AI-9552
    Scenario: Verify that after refershing the page leave anyway pop up should be appear
        When user click on create contract button
        And user enter "UI automation contract" in contract name textbox
        And user click on cancel button to close the contract creation screen
        Then verify that "Leave Contract Creation?" pop up should be displayed
        And verify that Leave Anyway button should be displayed
        And verify that back button should be displayed in Leave anyway dialog
        When I click on leave anyway button

    @intensive2 @AI-9553
    Scenario: Verify that Effective Date and End Date field have calendar component
        When user click on create contract button
        And user click on effective date calendar component
        Then verify that calendar should be opened
        And user click on end date calendar component
        Then verify that calendar should be opened

    @intensive2 @AI-9554
    Scenario: Verify that user is able to manually enter the date in effective and end date textbox
        When user click on create contract button
        And user enter "06/12/2026" in effective date textbox
        And user enter "07/12/2026" in end date textbox
        And user click on cancel button to close the contract creation screen
        And I click on leave anyway button

    @intensive2 @AI-11380
    Scenario: Verify that user is able to cancel the deactivate contract
        When I create EHR from API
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
        And user click on cancel button from deactivate contract pop up
        And verify that "active" status for that contract should be displayed

    @intensive2 @AI-11381
    Scenario: Verify that contract list page is opened after refershing the page at the time of contract deactivation
        When user search with recently created contract name in contract screen
        And user click on "deactivate" contract option from kabob menu
        And I reload the page
        Then verify that contract list page should be opened

    @beta @AI-11377
    Scenario: Verify that user is able to "<text>" contract from the listing page
        When I create EHR from API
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
        When user enter "<text>" text into the deactivate contract textbox
        And user click on deactivate contract button
        Then verify that "Contract Successfully Deactivated" toast message is displayed
        And verify that "Inactive" status for that contract should be displayed
        Then verify that "delete" option should be displayed in kabob menu
        When user click on "delete" contract option from kabob menu
        And user enter "delete" in delete confirmation textbox
        And user click on delete contract button from pop up
        Then verify that "Contract Deleted" toast notification should be displayed

        Examples:
            | text       |
            | deactivate |
            | DEACTIVATE |

    @intensive2 @AI-11381
    Scenario: Verify that contract activation page is opened after refershing the page at the time of contract creation
        When I create EHR from API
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
        And I reload the page
        Then verify that contract activation page should be opened

    @intensive2 @AI-11383
    Scenario: Verfiy the component of the activate new contract pop up
        When I create EHR from API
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
        Then verify that "Activate Contract?" label should be displayed in pop up
        And verify that "please review the contract details for accuracy. Once active, claim recommendations will be influenced by this contract. Any future changes may impact claim outcomes." pop up subtitle should be displayed
        And verify that cancel button should be dispalyed
        When user click on cancel button from activate contract screen
        Then verify that contract should not be activated and status is "draft"
        And user click on True pay link
        And user click on contracts link
        And user search with recently created contract name in contract screen
        Then verify that "delete" option should be displayed in kabob menu
        When user click on "delete" contract option from kabob menu
        And user enter "delete" in delete confirmation textbox
        And user click on delete contract button from pop up
        Then verify that "Contract Deleted" toast notification should be displayed

    @beta @AI-11411
    Scenario: Verify that user is able to active the inactive contract
        When I create EHR from API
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

    @intensive2 @AI-11411
    Scenario: Verify that contract is not begin activate if user click on cancel button
        When I create EHR from API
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
        When user click on cancel button from activate contract screen
        Then verify that contract should not be activated and status is "inactive"

    @beta @AI-11540
    Scenario: Verify that contract status is expired once the end date is passed
        When I create EHR from API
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
        And user run the cron job to set the contract expired
        And user click on True pay link
        And user click on contracts link
        And user search with recently created contract name in contract screen
        Then verify that "expired" status for that contract should be displayed
        When verify that "delete" option should be displayed in kabob menu
        And user click on "delete" contract option from kabob menu
        And user enter "delete" in delete confirmation textbox
        And user click on delete contract button from pop up
        Then verify that "Contract Deleted" toast notification should be displayed

    @beta @AI-13838
    Scenario: Verify that active contract status changed to inactive if ehr connection is deleted
        When I create EHR from API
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

    @intensive2 @AI-11625
    Scenario: Verify that Delete button is present on Contract List page alongside each contract row
        When I create EHR from API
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
        Then verify that "delete" option should be displayed in kabob menu
        When user click on "delete" contract option from kabob menu
        And user enter "delete" in delete confirmation textbox
        And user click on delete contract button from pop up
        Then verify that "Contract Deleted" toast notification should be displayed

    @sanity @AI-11629
    Scenario: Verify that user is able to delete the active contract
        When I create EHR from API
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
        And user click on True pay link
        And user click on contracts link
        And user get the contracts count
        And user search with recently created contract name in contract screen
        And user click on "delete" contract option from kabob menu
        And user enter "delete" in delete confirmation textbox
        And user click on delete contract button from pop up
        Then verify that "Contract Deleted" toast notification should be displayed
        And I reload the page
        And verify that contract count reduce by 1

    @intensive2 @AI-11629
    Scenario: Verify that deletion of contracts gives error message when API gives error or network service is down
        When I create EHR from API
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
        And user click on True pay link
        And user click on contracts link
        And user get the contracts count
        And user search with recently created contract name in contract screen
        And user click on "delete" contract option from kabob menu
        And user enter "delete" in delete confirmation textbox
        And user click on delete contract button from pop up and block the request
        Then verify that "Deletion Failed" error message dsplayed while contract deletation failed

    @intensive2 @AI-11632 @AI-11662 @AI-11674
    Scenario: Verify the component of delete contract pop up and clicking cancel button does not delete the contract
        When I create EHR from API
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
        And user click on True pay link
        And user click on contracts link
        And user get the contracts count
        And user search with recently created contract name in contract screen
        And user click on "delete" contract option from kabob menu
        Then verify that "This is a permanent action. Once deleted, Contract" alert description should be displayed
        And verify that confirmation text "To confirm, type delete in the field below and then click the Delete Contract button." should be displayed
        When user click on cancel button from delete contract pop up
        Then verify that contract should be displayed into the list
        When user click on "delete" contract option from kabob menu
        And I reload the page
        Then verify that delete modal should be closed

    @intensive2 @AI-11675
    Scenario: Verify that delete modal pop up is closed after clicking on back button
        When I create EHR from API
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
        And user click on True pay link
        And user click on contracts link
        And user get the contracts count
        And user search with recently created contract name in contract screen
        And user click on "delete" contract option from kabob menu
        And user click on browser back button
        Then verify that delete modal should be closed

    @intensive2 @AI-11778
    Scenario: Verify that contract name should not be present in all standard charges after delete it
        When I create EHR from API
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
        And user click on "delete" contract option from kabob menu
        And user enter "delete" in delete confirmation textbox
        And user click on delete contract button from pop up
        Then verify that "Contract Deleted" toast notification should be displayed
        When user click on True pay link
        Then verify that recently created contract should not be present into the all standard charges filter list

    @intensive2 @AI-10125
    Scenario: Verify column customization hamburger menu shows all columns and checkboxes
        When I wait for loading animation should be disappear
        And user click on column from right side grid
        Then verify that checkboxes should be displayed beside column name
        And verify that drag icon should be displayed
        And verify that column name should be displayed

    @intensive2 @AI-10126
    Scenario: Verify columns can be dragged from the table itself
        When I wait for loading animation should be disappear
        And user drag the payer column and drop before the organization column
        Then verify that column order should be changed
        And user wait for 3 seconds
        When I reload the page
        And I wait for loading animation should be disappear
        And user wait for 5 seconds
        Then verify that column order should be changed

    @intensive2 @AI-10127 @AI-10128
    Scenario: Verify columns can be pinned in the table
        When I wait for loading animation should be disappear
        And user click on kabob menu that is placed beside the column "payerName"
        And user click on "Pin Column" option
        And user click on "Pin Left" option
        Then verify that Payer column should be displayed in pinned section
        When user click on kabob menu that is placed beside the column "organizationIds"
        And user click on "Pin Column" option
        And user click on "Pin Left" option
        Then verify that organization column should be displayed in pinned section
        When I reload the page
        And I wait for loading animation should be disappear
        Then verify that Payer column should be displayed in pinned section
        