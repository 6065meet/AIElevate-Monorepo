@claimsautomation
Feature: Claims Verification UI tests

    Background:
        Given I am on the Dashboard page
        And I click on claims link

    @beta
    Scenario: Verify claims page should be visible
        Then I should see the "Claim Flow" page header

    @AI-8021 @sanity
    Scenario: Verify that Revenue Recovery - Claim Flow title should be displayed
        Then verify that "Revenue Recovery - Claim Flow" page title should be displayed

    @AI-8021 @AI-8743 @beta
    Scenario: Verify that Revenue Recovery - Claim ID: "<claim>" title should be displayed
        When user add the ehr conenction from api and add the claim into that ehr connection
        And I reload the page 
        And I apply filter for the ehr connection which is created from api
        And I click on "<claim>" after applying claim filter
        Then verify that "Revenue Recovery - Claim ID: " page title should be displayed for claim
        When I click on Services
        Then verify that "Revenue Recovery - Claim ID: (services)" page title should be displayed for claim
        When I click on Recommendation
        Then verify that "Revenue Recovery - Claim ID: (recommendation)" page title should be displayed for claim
        When I click on AI Agent Log
        Then verify that "Revenue Recovery - Claim ID: (log)" page title should be displayed for claim
        When I click on Files
        Then verify that "Revenue Recovery - Claim ID: (files)" page title should be displayed for claim
        And user deleted the created organization from api

        Examples:
            | claim   |
            | 2458200 |

    @AI-6109 @beta
    Scenario: Verify that each claim shows claim ID
        When I apply filter for the ehr connection "static - do not delete"
        And I click on "<claim>" after applying claim filter
        Then verify that "<claim>" should be displayed in claim interface

        Examples:
            | claim   |
            | 2473140 |

    @AI-6109 @beta
    Scenario: Verify that each claim shows patient ID
        When I apply filter for the ehr connection "static - do not delete"
        And I click on "<claim>" after applying claim filter
        Then verify that patient ID "<patient ID>" should be displayed in claim interface

        Examples:
            | claim   | patient ID  |
            | 2473140 | 4W77R25EH62 |

    @AI-6112 @beta
    Scenario:  Verify cost of treatment is visible for each claim
        When I apply filter for the ehr connection "static - do not delete"
        And I click on "<claim>" after applying claim filter
        Then each claim entry should display the total cost "$100.00" of the treatment associated with that claim

        Examples:
            | claim   |
            | 2473140 |

    @AI-6153 @beta
    Scenario: Verify my search supports partial encounter id "<Encounter ID>" match
        When I apply filter for the ehr connection "static - do not delete"
        And I enter the "<Encounter ID>" in search textbox
        Then verify that encounter id "<Encounter ID>" should be displayed in list

        Examples:
            | Encounter ID |
            | 4739         |
            | 4739879      |

    @AI-6153 @beta
    Scenario: Verify my search supports partial claim id "<Claim ID>" match
        When I apply filter for the ehr connection "static - do not delete"
        And I enter the "<Claim ID>" in search textbox
        Then verify that claim id "<Claim ID>" should be displayed in list

        Examples:
            | Claim ID |
            | 2471738  |
            | 2471     |

    @AI-6153 @beta
    Scenario: Verify my search supports partial patient id "<Patient ID>" match
        When I apply filter for the ehr connection "static - do not delete"
        And I enter the "<Patient ID>" in search textbox
        Then verify that patient id "<Patient ID>" should be displayed in list

        Examples:
            | Patient ID   |
            | 102055526100 |
            | 1020         |

    @AI-6153 @beta
    Scenario: Verify my search supports partial patient name "<Patient Name>" match
        When I apply filter for the ehr connection "static - do not delete"
        And I enter the "<Patient Name>" in search textbox
        Then verify that patient name "<Patient Name>" should be displayed in list

        Examples:
            | Patient Name  |
            | Monica Atkins |
            | *Atkins       |

    @AI-6153 @beta
    Scenario: Verify my search supports partial payer "<payer>" Name match
        When I enter the "<payer>" in search textbox
        Then verify that payer "<payer>" should be displayed in list

        Examples:
            | payer           |
            | Medicare Part B |
            | Medicare        |
            | *Part B         |

    @AI-6153 @beta
    Scenario: Verify my search supports partial ehr status "<ehr status>" match
        When I enter the "<ehr status>" in search textbox
        Then verify that ehr status should be displayed in list

        Examples:
            | ehr status |
            | Complete   |
            | Comple     |

    @AI-6135 @beta
    Scenario:  Verify I can see Search bar in Claim Flow page
        Then verify that search textbox should be displayed
        And verify that "Search..." search placeholder text should be displayed
        And verify that magnifying glass icon should be displayed

    @AI-6652 @beta
    Scenario: Verify that X icon should be displayed to clear the search text
        When I enter the "2470317" in search textbox
        Then verify that X icon should be displayed

    @AI-6652 @beta
    Scenario: Verify that after clicking on X icon should clear the search textbox
        When I enter the "2470317" in search textbox
        Then verify that X icon should be displayed
        When I click on X icon
        Then verify that claims search textbox should be empty

    @AI-6995 @beta
    Scenario: Verify the error message after searching with the "<Search Term>" special char
        When I enter the "<Search Term>" in search textbox
        Then verify that "No Claims Available" error message should be displayed while no claims are present

        Examples:
            | Search Term |
            | @@@@@@@@@   |
            | #########   |
            | $$$$$$$$$   |
            | &&&&&&&&    |

    @AI-6995 @beta
    Scenario: Verify that user is able to search with space
        When I enter the "  " in search textbox
        Then verify that ehr status should be displayed in list

    @AI-6137 @beta
    Scenario: Verify I can sort in ascending order by clicking on sort icon once
        When I apply filter for the ehr connection "static - do not delete"
        And I click claim id sort indicator once
        Then verify that Sort order should be ascending for that column

    @AI-6138 @beta
    Scenario: Verify I can sort in descending order by clicking on sort icon once
        When I apply filter for the ehr connection "static - do not delete"
        And I click claim id sort indicator twice
        Then verify that Sort order should be descending for that column

    @AI-6139 @beta
    Scenario: Verify clicking on Sort icon 3 times can reset the sort order applied on the column
        When I apply filter for the ehr connection "static - do not delete"
        Then verify that sort order should reset for that column

    @AI-7228 @beta
    Scenario: Verify that sort does not reset after refreshing the page
        When I apply filter for the ehr connection "static - do not delete"
        And I click claim id sort indicator once
        And I refresh the claims page
        Then verify that sort does not reset

    @AI-7035 @beta
    Scenario: Verify default sorting criteria in Claim flow page
        When I apply filter for the ehr connection "static - do not delete"
        Then verify that default sorting order is last updated

    @AI-6114 @beta
    Scenario: Verify potential revenue is shown on claim list view
        When I apply filter for the ehr connection "static - do not delete"
        Then verify that each eligible claim should display the Potential Revenue value column

    @AI-6197 @beta
    Scenario: Verify that claim details show more information than what is shown on claim list page
        When I apply filter for the ehr connection "static - do not delete"
        And I enter the "2470860" in search textbox
        Then verify that patient name "Monica Atkins" should be displayed in list
        And verify that encounter id "4757594" should be displayed in list
        And verify that I see the "CO96" denial code for the claim
        Then verify that payer "Humana Full Access (PPO)" should be displayed in list
        And verify that I see the Last Updated for the claim
        And verify that ehr status should be displayed in list

    @AI-6197 @beta
    Scenario: Verify that each tab has some data after clicking on it
        When I apply filter for the ehr connection "static - do not delete"
        And I click on "2458213" after applying claim filter
        Then each claim entry should display the total cost "$140.00" of the treatment associated with that claim
        And I click on Services
        Then verify that denial services section should be displayed
        When I click on Recommendation
        Then verify that recommendation description should be displayed
        When I click on AI Agent Log
        Then verify that "Success" status should be displayed
        When I click on Files
        Then verify that download button should be displayed

    @AI-5916 @beta
    Scenario: Verify that user is able to download the EDI file
        When I click on "2458213" after applying claim filter
        And I click on Files
        And I click on EDI file download button
        Then verify that "Download Successful!" message should be displayed

    @AI-5909 @beta
    Scenario: Verify that previous and next button should be disabled if apply the claim filter with 1 claim
        When I click on "2458213" after applying claim filter
        Then verify that previous and next button should be disabled

    @AI-5909 @beta
    Scenario: Verify that previous and next button should be enabled and only filtered claims should be displayed if apply the claim filter with more then 1 claim
        When I select the claim "2458213" from claim dropdown
        And I select the claim "2471738" from claim dropdown
        And I click on claim "2458213"
        Then verify that previous and next button should be enabled
        And verify that "2458213" should be displayed in claim interface
        When I click on next claim button
        Then verify that "2471738" should be displayed in claim interface

    @AI-6763 @beta
    Scenario: Verify visibility when data is not available for some fields
        When I apply filter for the ehr connection "static - do not delete"
        And I click on "2458213" after applying claim filter
        And I click on AI Agent Log
        Then verify that "Not available" message should be displayed for AI agent logs

    @AI-6732 @beta
    Scenario: Verify trace claim processing workflow through connected events
        When I apply filter for the ehr connection "static - do not delete"
        And I click on "2458213" after applying claim filter
        And I click on AI Agent Log
        Then verify that events connected in chronological order reflecting the claim processing workflow

    @AI-6731 @beta
    Scenario: Verify that event context shows related claim events
        When I apply filter for the ehr connection "static - do not delete"
        And I click on "2458213" after applying claim filter
        And I click on AI Agent Log
        Then verify that time stamp should be displayed
        And verify that denied_claims_remediation stage should be displayed
        And verify that "Success" status should be displayed
        And verify that view event button should be displayed

    @AI-6722 @beta
    Scenario: Verify user can view claim events from within the event stream UI
        When I apply filter for the ehr connection "static - do not delete"
        And I click on "2458213" after applying claim filter
        And I click on AI Agent Log
        Then verify that event should include a timestamp, message, stage and status