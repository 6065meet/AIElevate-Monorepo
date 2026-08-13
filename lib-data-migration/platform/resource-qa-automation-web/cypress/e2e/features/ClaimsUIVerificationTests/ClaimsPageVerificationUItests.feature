@claimsautomation
Feature: Claims Verification UI tests

    Background:
        Given I am on the Dashboard page
        And I click on claims link

    @beta
    Scenario: Verify claims page should be visible
        Then I should see the "Claim Flow" page header

    @beta @claimsfetch
    Scenario: verify that user is able to see the claims for the specific ehr connection
        When I apply filter for the ehr connection
        Then verify that claims related to that ehr connection should be displayed

    @AI-8021 @beta
    Scenario: Verify that Revenue Recovery - Claim Flow title should be displayed
        Then verify that "Revenue Recovery - Claim Flow" page title should be displayed

    @AI-8021 @beta
    Scenario: Verify that Revenue Recovery - Claim ID: "<claim>" title should be displayed
        When I apply filter for the ehr connection "ng_prod db"
        And I click on "<claim>" after applying "Claim ID" filter
        Then verify that "Revenue Recovery - Claim ID: <claim>" page title should be displayed

        Examples:
            | claim   |
            | 2089420 |
            | 2073311 |

    @AI-6109 @beta
    Scenario: Verify that each claim shows claim ID
        When I apply filter for the ehr connection "ng_prod db"
        And I click on "<claim>" after applying "Claim ID" filter
        Then verify that "<claim>" should be displayed in claim interface

        Examples:
            | claim   |
            | 2089420 |

    @AI-6109 @beta
    Scenario: Verify that each claim shows patient ID
        When I apply filter for the ehr connection "ng_prod db"
        And I click on "<claim>" after applying "Claim ID" filter
        Then verify that patient ID "<patient ID>" should be displayed in claim interface

        Examples:
            | claim   | patient ID                           |
            | 2089420 | bd7103d1-08bc-4076-9c5b-49c3051dda82 |

    @AI-6112 @beta
    Scenario:  Verify cost of treatment is visible for each claim
        When I apply filter for the ehr connection "ng_prod db"
        And I click on "<claim>" after applying "Claim ID" filter
        Then each claim entry should display the total cost "$92.00" of the treatment associated with that claim

        Examples:
            | claim   |
            | 2089420 |

    @AI-6153 @beta
    Scenario: Verify my search supports partial encounter id "<Encounter ID>" match
        When I enter the "<Encounter ID>" in search textbox
        Then verify that encounter id "<Encounter ID>" should be displayed in list

        Examples:
            | Encounter ID |
            | 4345         |
            | 4345847      |

    @AI-6153 @beta
    Scenario: Verify my search supports partial claim id "<Claim ID>" match
        When I enter the "<Claim ID>" in search textbox
        Then verify that claim id "<Claim ID>" should be displayed in list

        Examples:
            | Claim ID |
            | 2321245  |
            | 2321     |

    @AI-6153 @beta
    Scenario: Verify my search supports partial patient id "<Patient ID>" match
        When I enter the "<Patient ID>" in search textbox
        Then verify that patient id "<Patient ID>" should be displayed in list

        Examples:
            | Patient ID                           |
            | e7c99808-8157-44e2-8f4e-a61292cb2179 |
            | e7c99808                             |

    @AI-6153 @beta
    Scenario: Verify my search supports partial patient name "<Patient Name>" match
        When I enter the "<Patient Name>" in search textbox
        Then verify that patient name "<Patient Name>" should be displayed in list

        Examples:
            | Patient Name   |
            | Virginia Sloan |
            | Virginia       |
            | Sloan          |

    @AI-6153 @beta
    Scenario: Verify my search supports partial payer "<payer>" Name match
        When I enter the "<payer>" in search textbox
        Then verify that payer "<payer>" should be displayed in list

        Examples:
            | payer           |
            | Medicare Part B |
            | Medicare        |
            | Part B          |

    @AI-6153 @beta
    Scenario: Verify my search supports partial ehr status "<ehr status>" match
        When I enter the "<ehr status>" in search textbox
        Then verify that ehr status should be displayed in list

        Examples:
            | ehr status |
            | Complete   |
            | Comple     |

    @beta @AI-6135
    Scenario:  Verify I can see Search bar in Claim Flow page
        Then verify that search textbox should be displayed
        And verify that "Search..." search placeholder text should be displayed
        And verify that magnifying glass icon should be displayed