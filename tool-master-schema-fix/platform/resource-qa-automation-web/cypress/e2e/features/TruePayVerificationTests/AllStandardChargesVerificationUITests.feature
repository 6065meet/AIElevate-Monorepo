@AllStandardCharges
Feature: All Standard Charges UI tests

    Background:
        Given I am on the Dashboard page
        When user click on True pay link

    @stable @beta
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

    # Commenting the test cases because of bug: AI-14903
    # @AI-10642 @stable
    # Scenario: Verify user can sort by clicking on the column name area
    #     When user enter "HMO" in search textbox of true pay
    #     And user clicks on Code Column title
    #     Then verify that Sort order should be ascending for that code column
    #     And verify that url contains "/standard-charges?sort=code&sortOrder=asc"

    # @AI-10642 @stable
    # Scenario: Verify user can sort the code column in descending order by clicking on sort icon twice
    #     When user enter "HMO" in search textbox of true pay
    #     And user clicks on Code Column title
    #     Then verify that Sort order should be descending for that code column
    #     And verify that url contains "/standard-charges?sort=code&sortOrder=desc"

    @AI-10741 @stable
    Scenario: Verify that user is able to search with payer name in all standard charges table
        When user enter "11Med Funding" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        Then verify that applied payer filter should be displayed in list

    @AI-10741 @stable
    Scenario: Verify that user is able to search with code type in all standard charges table
        When user enter "CPT" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "CPT" code type should be displayed in list

    @AI-10741 @stable
    Scenario: Verify that user is able to search with code in all standard charges table
        When user enter "99213" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "99213" code should be displayed in list

    @AI-10741 @stable
    Scenario: Verify that user is able to search with plan in all standard charges table
        When user enter "HMO" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "HMO" plan should be displayed in list

    @AI-10741 @stable
    Scenario: Verify that user is able to search with desc in all standard charges table
        When user enter "Office Visit - Level 3" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "Office Visit - Level 3" desc should be displayed in list

    @AI-10741 @stable
    Scenario: Verify that user is able to search with methodology in all standard charges table
        When user enter "fee schedule" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "fee schedule" methodology should be displayed in list

    @AI-10741 @beta
    Scenario: Verify that user is able to search with contract in all standard charges table
        When user search with recently created contract name in contract screen
        Then verify that count should be displayed beside the search textbox
        Then verify that recently created contract should be displayed into list

    @AI-10741 @stable
    Scenario: Verify that user is able to search with setting in all standard charges table
        When user enter "inpatient" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "inpatient" setting should be displayed in list

    @AI-10741 @stable
    Scenario: Verify that user is able to search with modifiers in all standard charges table
        When user enter "95210, 95250" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "95210, 95250" modifiers should be displayed in list

    @AI-10761 @stable
    Scenario: Verify that user is able to apply the filter for the payer
        When user apply the "11Med Funding" filter in all standard charges
        Then verify that applied payer filter should be displayed in list

    # Temp commenting the test case because of electron browser crash
    # @AI-10761 @beta
    # Scenario: Verify that user is able to apply the filter for the contract
    #     When user apply the contract filter
    #     Then verify that contract should be displayed in list

    @AI-10761 @stable
    Scenario: Verify that user is able to apply the filter for the Code
        When user apply the code "99215" filter in all standard charges
        Then verify that "99215" code should be displayed in list

    @AI-10761 @stable
    Scenario: Verify that user is able to apply the filter for the Code type
        When user apply the code type "CPT" filter in all standard charges
        Then verify that "CPT" code type should be displayed in list

    @AI-10761 @beta
    Scenario: Verify that user is able to apply the filter for the Plan
        When user apply the plan "PPO" filter in all standard charges
        Then verify that "PPO" plan should be displayed in list

    @AI-10761 @beta
    Scenario: Verify that user is able to add filter after clicking on + icon
        When user apply the methodology "fee schedule" filter in all standard charges
        Then verify that "fee schedule" methodology should be displayed in list

    @AI-11653 @stable
    Scenario: Verify that X button to clear filter should be displayed
        When user apply the code type "CPT" filter in all standard charges
        And user click on X button to clear filter
        Then verify that filter should be cleared

    @AI-10762 @stable
    Scenario: Verify that Estimated Amount has charge in dollar amount
        When user click on Estimated Amount filter if it is unchecked
        And user click on estimated amount in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @stable
    Scenario: Verify that Contracted Rate has charge in dollar amount
        And user click on Contracted Rate filter if it is unchecked
        And user click on Contracted Rate in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @stable
    Scenario: Verify that minimum charges has charge in dollar amount
        When user click on minimum charges filter if it is unchecked
        And user click on minimum charges in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @stable
    Scenario: Verify that maximum charges has charge in dollar amount
        When user click on maximum charges filter if it is unchecked
        And user click on maximum charges in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @stable
    Scenario: Verify that gross charges has charge in dollar amount
        When user click on gross charges filter if it is unchecked
        And user click on gross charges in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @stable
    Scenario: Verify that discount cash has charge in dollar amount
        When user click on discount cash filter if it is unchecked
        And user click on discount cash in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @stable
    Scenario: Verify that standard charges has value in percentage
        When user click on standard chargs filter if it is unchecked
        And user click on standard chargs in all standard charges
        Then verify that below options should be displayed in standard charges dropdown in percentage
            | 0% - 20%   |
            | 20% - 40%  |
            | 40% - 60%  |
            | 60% - 80%  |
            | 80% - 100% |
            | > 100%     |

    @beta @AI-10125
    Scenario: Verify column customization hamburger menu shows all columns and checkboxes in all standard charges
        When user click on column from right side grid
        Then verify that checkboxes should be displayed beside column name
        And verify that drag icon should be displayed
        And verify that column name should be displayed

    @beta @AI-10126
    Scenario: Verify columns can be dragged from the table itself in all standard charges
        When I wait for loading animation should be disappear
        And user drag the code type and drop before the payer column
        And user wait for 1 seconds
        Then verify that column order should be changed in all standard charges
        And user wait for 3 seconds
        When I reload the page
        And I wait for loading animation should be disappear
        And user wait for 5 seconds
        Then verify that column order should be changed in all standard charges

    @beta @AI-10127 @AI-10128
    Scenario: Verify columns can be pinned in the table
        When I wait for loading animation should be disappear
        And user click on kabob menu that is placed beside the column "estimatedAmount"
        And user click on "Pin Column" option
        And user click on "Pin Left" option
        Then verify that Estimated Amount column should be displayed in pinned section
        And user click on kabob menu that is placed beside the column "plan"
        And user click on "Pin Column" option
        And user click on "Pin Left" option
        Then verify that plan column should be displayed in pinned section
        When I reload the page
        And I wait for loading animation should be disappear
        Then verify that Estimated Amount column should be displayed in pinned section

    @beta @AI-10129
    Scenario: Verify that Column customization is independent for all tables in True Pay page
        When I wait for loading animation should be disappear
        And user wait for 3 seconds
        When user click on column from right side grid
        And user uncheck the payer column
        And user click on contracts link
        Then verify that payer column should be displayed in contract page
