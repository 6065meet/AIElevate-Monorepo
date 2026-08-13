@claimsautomation
Feature: Claims Verification UI tests

    Background:
        Given I am on the Dashboard page
        And I click on claims link

    @stable
    Scenario: Verify claims page should be visible
        Then I should see the "Claim Flow" page header

    @AI-8021 @stable
    Scenario: Verify that Revenue Recovery - Claim Flow title should be displayed
        Then verify that "Revenue Recovery - Claim Flow" page title should be displayed

    # It is failing because of bug
    # @AI-8021 @stable
    # Scenario: Verify that Revenue Recovery - Claim ID: "<claim>" title should be displayed
    #     When I apply filter for the ehr connection "static - do not delete"
    #     And I click on "<claim>" after applying claim filter
    #     Then verify that "Revenue Recovery - Claim ID: <claim>" page title should be displayed

    #     Examples:
    #         | claim   |
    #         | 2089420 |
    #         | 2073311 |

    @AI-6109 @stable
    Scenario: Verify that each claim shows claim ID
        When I apply filter for the ehr connection "static - do not delete"
        And I click on "<claim>" after applying claim filter
        Then verify that "<claim>" should be displayed in claim interface

        Examples:
            | claim   |
            | 2089420 |

    @AI-6109 @stable
    Scenario: Verify that each claim shows patient ID
        When I apply filter for the ehr connection "static - do not delete"
        And I click on "<claim>" after applying claim filter
        Then verify that patient ID "<patient ID>" should be displayed in claim interface

        Examples:
            | claim   | patient ID                           |
            | 2089420 | bd7103d1-08bc-4076-9c5b-49c3051dda82 |

    @AI-6112 @stable
    Scenario:  Verify cost of treatment is visible for each claim
        When I apply filter for the ehr connection "static - do not delete"
        And I click on "<claim>" after applying claim filter
        Then each claim entry should display the total cost "$114.00" of the treatment associated with that claim

        Examples:
            | claim   |
            | 2364012 |

    @AI-6153 @stable
    Scenario: Verify my search supports partial encounter id "<Encounter ID>" match
        When I apply filter for the ehr connection "static - do not delete"
        And I enter the "<Encounter ID>" in search textbox
        Then verify that encounter id "<Encounter ID>" should be displayed in list

        Examples:
            | Encounter ID |
            | 3675         |
            | 3675332      |

    @AI-6153 @stable
    Scenario: Verify my search supports partial claim id "<Claim ID>" match
        When I apply filter for the ehr connection "static - do not delete"
        And I enter the "<Claim ID>" in search textbox
        Then verify that claim id "<Claim ID>" should be displayed in list

        Examples:
            | Claim ID |
            | 2073309  |
            | 2073     |

    @AI-6153 @stable
    Scenario: Verify my search supports partial patient id "<Patient ID>" match
        When I apply filter for the ehr connection "static - do not delete"
        And I enter the "<Patient ID>" in search textbox
        Then verify that patient id "<Patient ID>" should be displayed in list

        Examples:
            | Patient ID                           |
            | 2f14958e-35e4-4275-b746-d37a3d3833e8 |
            | 2f14958e                             |

    @AI-6153 @stable
    Scenario: Verify my search supports partial patient name "<Patient Name>" match
        When I apply filter for the ehr connection "static - do not delete"
        And I enter the "<Patient Name>" in search textbox
        Then verify that patient name "<Patient Name>" should be displayed in list

        Examples:
            | Patient Name      |
            | Shelby Lacroix Jr |
            | *Lacroix          |
            | Shelby            |

    @AI-6153 @stable
    Scenario: Verify my search supports partial payer "<payer>" Name match
        When I enter the "<payer>" in search textbox
        Then verify that payer "<payer>" should be displayed in list

        Examples:
            | payer           |
            | Medicare Part B |
            | Medicare        |
            | *Part B         |

    @AI-6153 @stable
    Scenario: Verify my search supports partial ehr status "<ehr status>" match
        When I enter the "<ehr status>" in search textbox
        Then verify that ehr status should be displayed in list

        Examples:
            | ehr status |
            | Complete   |
            | Comple     |

    @AI-6135 @stable
    Scenario:  Verify I can see Search bar in Claim Flow page
        Then verify that search textbox should be displayed
        And verify that "Search..." search placeholder text should be displayed
        And verify that magnifying glass icon should be displayed

    @AI-6652 @stable
    Scenario: Verify that X icon should be displayed to clear the search text
        When I enter the "2364012" in search textbox
        Then verify that X icon should be displayed

    @AI-6652 @stable
    Scenario: Verify that after clicking on X icon should clear the search textbox
        When I enter the "2364012" in search textbox
        Then verify that X icon should be displayed
        When I click on X icon
        Then verify that claims search textbox should be empty

    @AI-6995 @stable
    Scenario: Verify the error message after searching with the "<Search Term>" special char
        When I enter the "<Search Term>" in search textbox
        Then verify that "No Claims Available" error message should be displayed while no claims are present

        Examples:
            | Search Term |
            | @@@@@@@@@   |
            | #########   |
            | $$$$$   |
            | &&&&&&&&    |

    @AI-6995 @stable
    Scenario: Verify that user is able to search with space
        When I enter the "  " in search textbox
        Then verify that ehr status should be displayed in list

    @AI-6137 @stable
    Scenario: Verify I can sort in ascending order by clicking on sort icon once
        When I apply filter for the ehr connection "static - do not delete"
        And I click claim id sort indicator once
        Then verify that Sort order should be ascending for that column

    @AI-6138 @stable
    Scenario: Verify I can sort in descending order by clicking on sort icon once
        When I apply filter for the ehr connection "static - do not delete"
        And I click claim id sort indicator twice
        Then verify that Sort order should be descending for that column

    @AI-6139 @stable
    Scenario: Verify clicking on Sort icon 3 times can reset the sort order applied on the column
        When I apply filter for the ehr connection "static - do not delete"
        Then verify that sort order should reset for that column

    @AI-7228 @stable
    Scenario: Verify that sort does not reset after refreshing the page
        When I apply filter for the ehr connection "static - do not delete"
        And I click claim id sort indicator once
        And I refresh the claims page
        Then verify that sort does not reset

    # It is failing because of bug: AI-9441
    # @beta @AI-6653
    # Scenario: Verify that search does not reset after refreshing the page
    #     When I apply filter for the ehr connection "static - do not delete"
    #     And I enter the "2073304" in search textbox
    #     And I refresh the claims page
    #     Then verify that claims search textbox should be empty

    @AI-7035 @stable
    Scenario: Verify default sorting criteria in Claim flow page
        When I apply filter for the ehr connection "static - do not delete"
        Then verify that default sorting order is last updated

    @AI-6114 @stable
    Scenario: Verify potential revenue is shown on claim list view
        When I apply filter for the ehr connection "static - do not delete"
        Then verify that each eligible claim should display the Potential Revenue value column

    @AI-6123 @stable
    Scenario: Verify users can navigate between claims without losing context
        When I apply filter for the ehr connection "static - do not delete"
        And I enter the "2362" in search textbox
        And I click on claim "2362847"
        And I click on X icon to close the claim detail page
        Then verify that I should return to the same scroll position and claim "2362847" should be displayed