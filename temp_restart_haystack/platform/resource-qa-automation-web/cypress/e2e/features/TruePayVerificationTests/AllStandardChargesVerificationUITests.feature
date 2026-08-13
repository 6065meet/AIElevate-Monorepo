@AllStandardCharges
Feature: All Standard Charges UI tests

    Background:
        Given I am on the Dashboard page
        When user click on True pay link

    @AI-10642 @beta
    Scenario: Verify user can sort by clicking on the column name area
        When user clicks on Code Column title
        Then verify that Sort order should be ascending for that code column
        And verify that url contains "/standard-charges?sort=code&sortOrder=asc"

    @AI-10642 @beta
    Scenario: Verify user can sort the code column in descending order by clicking on sort icon once
        When I click code sort indicator twice
        Then verify that Sort order should be descending for that code column
        And verify that url contains "/standard-charges?sort=code&sortOrder=desc"

    @AI-10642 @beta
    Scenario: Verify clicking on Sort icon 3 times can reset the sort order applied on the code column
        Then verify that sort order should reset for that code column after clicking on it three time

    @AI-10741 @beta
    Scenario: Verify that user is able to search with payer name in all standard charges table
        When user enter "Aetna" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that Aetna should be displayed in list

    @AI-10741 @beta
    Scenario: Verify that user is able to search with code type in all standard charges table
        When user enter "CPT" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "CPT" code type should be displayed in list

    @AI-10741 @beta
    Scenario: Verify that user is able to search with code in all standard charges table
        When user enter "33229" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "33229" code should be displayed in list

    @AI-10741 @beta
    Scenario: Verify that user is able to search with plan in all standard charges table
        When user enter "PPO" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "PPO" plan should be displayed in list

    @AI-10741 @beta
    Scenario: Verify that user is able to search with desc in all standard charges table
        When user enter "Insert/Replace Perm. PM, Atrial & Ventri" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "Insert/Replace Perm. PM, Atrial & Ventri" desc should be displayed in list

    @AI-10741 @beta
    Scenario: Verify that user is able to search with methodology in all standard charges table
        When user enter "fee schedule" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "fee schedule" methodology should be displayed in list

    # It is failing because of bug AI-12375
    # @AI-10741 @beta
    # Scenario: Verify that user is able to search with contract in all standard charges table
    #     When user enter "Alexis Attempt 1" in search textbox of true pay
    #     Then verify that count should be displayed beside the search textbox
    #     And verify that "Alexis Attempt 1" contract should be displayed in list

    @AI-10741 @beta
    Scenario: Verify that user is able to search with setting in all standard charges table
        When user enter "inpatient" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "inpatient" setting should be displayed in list

    @AI-10741 @beta
    Scenario: Verify that user is able to search with payer notes in all standard charges table
        When user enter "This charge is for the insertion or replacement of a permanent pacemaker with atrial and ventricular leads." in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "This charge is for the insertion or replacement of a permanent pacemaker with atrial and ventricular leads." payer note should be displayed in list

    @AI-10741 @beta
    Scenario: Verify that user is able to search with modifiers in all standard charges table
        When user enter "95210, 95250" in search textbox of true pay
        Then verify that count should be displayed beside the search textbox
        And verify that "95210, 95250" modifiers should be displayed in list

    @AI-10761 @beta
    Scenario: Verify that user is able to apply the filter for the payer
        When user click on clear filter if it is visible
        When user apply the "Aetna" filter in all standard charges
        Then verify that Aetna should be displayed in list

    @AI-10761 @beta
    Scenario: Verify that user is able to apply the filter for the contract
        When user click on clear filter if it is visible
        When user apply the contract "Alexis Attempt 1" filter in all standard charges
        Then verify that "Alexis Attempt 1" contract should be displayed in list

    @AI-10761 @beta
    Scenario: Verify that user is able to apply the filter for the Code
        When user click on clear filter if it is visible
        When user apply the code "33229" filter in all standard charges
        Then verify that "33229" code should be displayed in list

    @AI-10761 @beta
    Scenario: Verify that user is able to apply the filter for the Code type
        When user click on clear filter if it is visible
        When user apply the code type "CPT" filter in all standard charges
        Then verify that "CPT" code type should be displayed in list

    @AI-10761 @beta
    Scenario: Verify that user is able to apply the filter for the Plan
        When user click on clear filter if it is visible
        When user apply the plan "PPO" filter in all standard charges
        Then verify that "PPO" plan should be displayed in list

    @AI-10761 @beta
    Scenario: Verify that user is able to add filter after clicking on + icon
        When user click on clear filter if it is visible
        And user click on + icon
        And user click on methodology filter if it is unchecked
        When user apply the methodology "fee schedule" filter in all standard charges
        Then verify that "fee schedule" methodology should be displayed in list

    @AI-11653 @beta
    Scenario: Verify that X button to clear filter should be displayed
        When user click on clear filter if it is visible
        And user apply the code type "CPT" filter in all standard charges
        And user click on X button to clear filter
        Then verify that filter should be cleared

    @AI-10762 @beta
    Scenario: Verify that Estimated Amount has charge in dollar amount
        When user click on clear filter if it is visible
        And user click on + icon
        And user click on Estimated Amount filter if it is unchecked
        And user click on estimated amount in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @beta
    Scenario: Verify that Contracted Rate has charge in dollar amount
        When user click on clear filter if it is visible
        And user click on + icon
        And user click on Contracted Rate filter if it is unchecked
        And user click on Contracted Rate in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @beta
    Scenario: Verify that minimum charges has charge in dollar amount
        When user click on clear filter if it is visible
        And user click on + icon
        And user click on minimum charges filter if it is unchecked
        And user click on minimum charges in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @beta
    Scenario: Verify that maximum charges has charge in dollar amount
        When user click on clear filter if it is visible
        And user click on + icon
        And user click on maximum charges filter if it is unchecked
        And user click on maximum charges in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @beta
    Scenario: Verify that gross charges has charge in dollar amount
        When user click on clear filter if it is visible
        And user click on + icon
        And user click on gross charges filter if it is unchecked
        And user click on gross charges in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @beta
    Scenario: Verify that discount cash has charge in dollar amount
        When user click on clear filter if it is visible
        And user click on + icon
        And user click on discount cash filter if it is unchecked
        And user click on discount cash in all standard charges
        Then verify that below options should be displayed in charges dropdown
            | $0 - $10K     |
            | $10K - $50K   |
            | $50K - $100K  |
            | $100K - $500K |
            | $500K+        |

    @AI-10762 @beta
    Scenario: Verify that standard charges has value in percentage
        When user click on clear filter if it is visible
        And user click on + icon
        And user click on standard chargs filter if it is unchecked
        And user click on standard chargs in all standard charges
        Then verify that below options should be displayed in standard charges dropdown in percentage
            | 0% - 20%   |
            | 20% - 40%  |
            | 40% - 60%  |
            | 60% - 80%  |
            | 80% - 100% |
            | > 100%     |