@Contracts
Feature: Contracts UI tests

    Background:
        Given I am on the Dashboard page
        When user click on True pay link
        And user click on contracts link

    @AI-9320 @beta
    Scenario: Verify that table displays the Contract Name, Payer, Organization, Effective Date, End Date and Status
        Then verify that below columns should be displayed
            | Contract Name  |
            | Payer          |
            | Organization   |
            | Effective Date |
            | End Date       |
            | Status         |

    # This test is failed because of bug AI-12339
    # @AI-9323 @beta
    # Scenario: Verify that user should be able to apply the payer filter
    #     When user click on X icon to remove the filter
    #     And user apply the "Aetna" payer filter
    #     Then verify that "Aetna" should be displayed into the payer list column
    #     And verify that "11Med Funding" should not be displayed into the payer list column

    @AI-9326 @beta
    Scenario: Verify that user is able to search by "<contract_name>"
        When user enter "<contract_name>" in contract name search textbox
        Then verify that "<expected_contract_name>" should be displayed into list

        Examples:
            | contract_name    | expected_contract_name |
            | Alexis Attempt 1 | Alexis Attempt 1       |
            | Alexis           | Alexis Attempt 1       |
            | Attempt 1        | Alexis Attempt 1       |

    @AI-10891 @beta
    Scenario: Verify Contract - Standard Charges table shows in True Pay page
        When user enter "Alexis Attempt 1" in contract name search textbox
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

    @AI-10891 @beta
    Scenario: Verify that code type column can not be modified
        When user enter "Alexis Attempt 1" in contract name search textbox
        And user click on contract name
        And user click on column from right side grid
        Then verify that Code type column should be disabled

    @AI-10891 @beta
    Scenario: Verify that code type column by default in ascending order
        When user enter "Alexis Attempt 1" in contract name search textbox
        And user click on contract name
        Then verify that code type column should be in ascending order

    @AI-9878 @beta
    Scenario: Verify that user can see list of contracts from the True Pay page
        Then verify that "Alexis Attempt 1" should be displayed into list

    @AI-9884 @beta
    Scenario: Verify that after clicking on contract name it should open the contract page
        When user enter "Alexis Attempt 1" in contract name search textbox
        And user click on contract name
        Then verify that contract page should be opened and title "Alexis Attempt 1" should be displayed

    @AI-11612 @beta
    Scenario: Verify that I can go to the Contract Modifiers section from the contracts
        When user enter "Alexis Attempt 1" in contract name search textbox
        And user click on contract name
        Then verify that below options should be displayed in opened contract
            | Standard Charges |
            | Provisions       |
            | Modifiers        |
        When user click on Modifiers tab
        Then verify that Add Modifiers button should be visible
        And verify that plus icon should be displayed beside filter option in Modifiers screen
        And verify that Columns should be displayed

    @AI-11651 @beta
    Scenario: Verify that search does not retain when navigating away from page
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Modifiers tab
        And user enter "Test Modifier" in Modifier search textbox
        And user click on Provisions tab
        And user click on Modifiers tab
        Then verify that Modifier search textbox should be empty

    @AI-11651 @beta
    Scenario: Verify that search does not retain when refresh page
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Modifiers tab
        And user enter "Test Modifier" in Modifier search textbox
        And I reload the page
        Then verify that Modifier search textbox should be empty

    @AI-11318 @beta
    Scenario: Verify that user is able to apply filter for Plan
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on clear filter if it is visible
        And user apply the plan "POS" filter for the provisions
        Then verify that provision plan "POS" should be displayed into the list

    @AI-11318 @beta
    Scenario: Verify that user is able to apply filter for provisions
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on + icon
        When user click on clear filter if it is visible
        And user click on provision filter if it is unchecked
        And user apply the provision "Test provision" filter for the provisions
        Then verify that provision "Test provision" should be displayed into the list

    @AI-11318 @beta
    Scenario: Verify that in plan filter all the plan name should be displayed
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on clear filter if it is visible
        Then verify that below plans should be displayed in provision plan dropdown
            | PPO |
            | HMO |
            | EPO |
            | POS |

    @AI-11319 @beta
    Scenario Outline: Verify that user is able to search with "<plan>" name in provisions
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user enter "<plan>" in search textbox of provision
        Then verify that provision plan "POS" should be displayed into the list

        Examples:
            | plan |
            | POS  |
            | pos  |
            | Pos  |

    @AI-11319 @beta
    Scenario Outline: Verify that user is able to search with "<provisions>" name
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user enter "<provisions>" in search textbox of provision
        Then verify that provision "Test provision" should be displayed into the list

        Examples:
            | provisions     |
            | Test provision |
            | TEST           |
            | Provision      |

    @AI-11319 @beta
    Scenario: Verify that No provisions available error message should be displayed
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user enter "adadasd" in search textbox of provision
        Then verify that "No Provisions Available" error message should be displayed for the provision

    @AI-11558 @beta
    Scenario: Verify that Revenue Recovery - New Provision title should be displayed
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on create provision button
        Then verify that "Revenue Recovery - New Provision" page title should be displayed

    @AI-11558 @beta
    Scenario: Verify that Revenue Recovery - Edit Provision title should be displayed
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on edit button for provision "Test provision"
        Then verify that "Revenue Recovery - Edit Provision" page title should be displayed

    @AI-11321 @beta
    Scenario: Verify that provisions are sorted in ascending order by default
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        Then verify that provisions are sorted in ascending order
        And verify that plan are sorted in ascending order in provision screen

    @AI-11321 @beta
    Scenario: Verify that plans are sorted in ascending order
        When user enter "Test Contract" in contract name search textbox
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on plan header column to sort in ascending order
        Then verify that plan are sorted in ascending order in provision screen
        And verify that provisions are sorted in ascending order