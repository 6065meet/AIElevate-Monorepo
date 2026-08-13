@payers
Feature: Payers UI tests

    Background:
        Given I am on the Dashboard page
        When user click on True pay link
        And user click on Payers tab

    @AI-11365 @beta
    Scenario: Verify that user is able to see the options in customize column menu
        When verify that payer name column should be in ascending order
        And user click on Kabob menu of payer
        Then verify that below options should be displayed
            | Sort Descending      |
            | Autosize This Column |
            | Clear Sort           |
            | Autosize All Columns |
            | Choose Columns       |
            | Reset Columns        |
            | Reset Table          |

    @AI-11365 @beta
    Scenario: Verify that pin column option should not be displayed 
        When user click on Kabob menu of payer
        Then verify that option should not be displayed
            | Pin Column |

    @AI-10642 @beta
    Scenario: Verify user can sort the payer column in ascending order by clicking on sort icon once
        When verify that payer name column should be in ascending order
        Then verify that Sort order should be ascending for that payer column

    # this test is failing because of BUG AI-12294
    @AI-11367 @beta
    Scenario: Verify user can sort by clicking on the payer name area
        When verify that payer name column should be in ascending order
        And user clicks on payer column title
        Then verify that Sort order should be descending for that payer column

    @AI-10642 @beta
    Scenario: Verify clicking on Sort icon 3 times can reset the sort order applied on the payer column
        When verify that column should be in descending order
        And user clicks on payer column title
        Then verify that sort order should reset for that payer column

    @AI-10642 @beta
    Scenario: Verify user can sort the payer Id Column in ascending order by clicking on sort icon once
        When verify that payer name column should be in ascending order
        And user clicks on payer id column title
        Then verify that Sort order should be ascending for that payer id column

    @AI-11367 @beta
    Scenario: Verify user can sort by clicking on the payer id area
        When verify that payer name column should be in ascending order
        And user clicks on payer id column title
        Then verify that Sort order should be ascending for that payer id column
        When user clicks on payer id column title
        Then verify that Sort order should be descending for that payer id column

    @AI-10642 @beta
    Scenario: Verify clicking on Sort icon 3 times can reset the sort order applied on the payer column
        When verify that payer name column should be in ascending order
        When verify that payer name column should be in ascending order
        And user clicks on payer id column title
        Then verify that Sort order should be ascending for that payer id column
        When user clicks on payer id column title
        Then verify that Sort order should be descending for that payer id column
        When user clicks on payer id column title
        Then verify that sort order should reset for that payer id column