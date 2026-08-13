@payers
Feature: Payers UI tests

    Background:
        Given I am on the Dashboard page
        When user click on True pay link
        And user click on Payers tab

    @AI-11365 @intensive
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

    @AI-10642 @intensive
    Scenario: Verify user can sort the payer column in ascending order by clicking on sort icon once
        When verify that payer name column should be in ascending order
        Then verify that Sort order should be ascending for that payer column

    @AI-11367 @intensive
    Scenario: Verify user can sort by clicking on the payer name area
        When verify that payer name column should be in ascending order
        And user clicks on payer column title
        Then verify that Sort order should be descending for that payer column

    @AI-10642 @intensive
    Scenario: Verify clicking on Sort icon 3 times can reset the sort order applied on the payer column
        When verify that column should be in descending order
        And user clicks on payer column title
        Then verify that sort order should reset for that payer column

    @AI-10642 @intensive
    Scenario: Verify user can sort the payer Id Column in ascending order by clicking on sort icon once
        When verify that payer name column should be in ascending order
        And user clicks on payer id column title
        Then verify that Sort order should be ascending for that payer id column

    @AI-11367 @intensive
    Scenario: Verify user can sort by clicking on the payer id area
        When verify that payer name column should be in ascending order
        And user clicks on payer id column title
        Then verify that Sort order should be ascending for that payer id column
        When user clicks on payer id column title
        Then verify that Sort order should be descending for that payer id column

    @AI-10642 @intensive
    Scenario: Verify clicking on Sort icon 3 times can reset the sort order applied on the payer column
        When verify that payer name column should be in ascending order
        When verify that payer name column should be in ascending order
        And user clicks on payer id column title
        Then verify that Sort order should be ascending for that payer id column
        When user clicks on payer id column title
        Then verify that Sort order should be descending for that payer id column
        When user clicks on payer id column title
        Then verify that sort order should reset for that payer id column

    @AI-10125 @intensive
    Scenario: Verify column customization hamburger menu shows all columns and checkboxes in payers
        When user click on column from right side grid
        Then verify that checkboxes should be displayed beside column name
        And verify that drag icon should be displayed
        And verify that column name should be displayed

    @AI-10126 @intensive
    Scenario: Verify columns can be dragged from the table itself in Payers
        When I wait for loading animation should be disappear
        And user drag the payer id and drop before the payer name column
        Then verify that column order should be changed in payers
        And user wait for 3 seconds
        When I reload the page
        And I wait for loading animation should be disappear
        And user wait for 5 seconds
        Then verify that column order should be changed in payers