@dashboard
Feature: Dashboard Page Verification UI tests

  Background:
    Given I am on the Dashboard page

  Scenario: Verify Dashboard link navigates correctly
    When I click on the Dashboard link
    Then the Dashboard page should load successfully

  Scenario: Verify Overview tab is visible
    Then the "Overview" tab should be visible on dashboard screen

  Scenario: Verify Overview card is visible
    Then the Overview card should be visible

  Scenario: Verify personalized welcome message with first name
    Then I should see personalized greeting message "Welcome, automation_user1!" in the Welcome tile

  Scenario: Verify we found claim made easy with Revenue Recovery
    Then I should see the most relevant dynamic message in the Welcome tile

  Scenario: Verify savings in potenial revenue detected welcome tile
    Then I should see "Potential revenue detected" with 2 metrics displayed

  Scenario: Verify savings from the last year in Revenue Recovery tile
    Then the right savings metric should show the amount saved
    And the static text "in the last year" should be visible

  @beta
  Scenario: Verify go to claim button should be visible
    Then I should see Go to claim button should be visible

  Scenario: Verify Welcome tile shows in default Overview tab
    Then the "Overview" tab should be active by default
    And the Welcome tile should be visible

  Scenario: Verify placeholder images in Overview and Performance sections
    Then I should see placeholder SVGs Overview and Performance sections

  Scenario: Verify shimmer loading state on slow network
    When I throttle the network
    And I load the Dashboard page
    Then I should see shimmer loading placeholders

  Scenario: Verify graceful error handling when data fails to load
    When data fails to load in Overview widgets
    Then I should see individual error messages per widget

  Scenario: User navigates to Dashboard using the Dashboard left panel button
    When I click on the Dashboard link
    Then the Dashboard page should load successfully

  Scenario: Dashboard left panel button is visible in the sidebar
    Then the Dashboard left panel button should be visible

  Scenario: Clicking Config button in left panel redirects to Configuration page
    When I click on the Config link in the left panel
    Then the Configuration page should load successfully

  Scenario: Configuration link appears in left navigation panel
    Then the Config left panel button should be visible

  Scenario: User navigates to EHR Connection via left navigation
    When I click on the EHR Connection link in the left panel
    Then the EHR Connection page should load successfully

  Scenario: EHR Connection sidebar link is visible
    Then the EHR Connection left panel button should be visible

  @AI-4282
  Scenario: Verify that I can export the dashboard
    When I click on kabob menu
    And I click on "Export to PDF" button
    Then verify that "PDF successfully exported!" message should be displayed

  @AI-7464
  Scenario: verify that Revenue Recovery Report header should be displayed in the pdf
    When I apply the "Last 7 Days" date filter
    And I visit the print pdf page
    Then verify that "Revenue Recovery Report" title should be displayed

  @AI-7464
  Scenario: verify that selected date range should be displayed in the pdf
    When I apply the "Last 7 Days" date filter
    And I visit the print pdf page
    Then verify that selected date range from the dashboard should be displayed

  @AI-7464
  Scenario: verify that generated user email should be displayed in pdf
    When I visit the print pdf page
    Then verify that "automation_user1@ailevatetest.onmicrosoft.com" should be displayed

  @AI-7464
  Scenario: verify that timestamp of when the PDF was created should be displayed
    When I visit the print pdf page
    Then verify that timestamp of when pdf was created should be displayed

  @AI-7464
  Scenario: verify that orgnization should be displayed
    When I visit the print pdf page
    Then verify that orgnization label should be displayed

  @AI-7464
  Scenario: verify that company url should be displayed
    When I visit the print pdf page
    Then verify that company url "https://ailevate.com" should be displayed

  @AI-7464
  Scenario: verify that table of should be displayed
    When I visit the print pdf page
    Then verify that "Table of Contents" text should be displayed

  @AI-7465
  Scenario: verify that I see Cover page and its content as first page
    When I visit the print pdf page
    Then verify that I see Cover page and its content as first page

  @AI-4099
  Scenario: verify that I should see the Powered by ailevate branding at the bottom-left corner
    When I visit the print pdf page
    Then verify that I should see the Powered by ailevate branding at the bottom-left corner

  @AI-7463
  Scenario: verify footer should not be displayed in cover page
    When I visit the print pdf page
    Then verify that footer should not be visible

  @AI-7463
  Scenario: verify header should not be displayed in cover page
    When I visit the print pdf page
    Then verify that header should not be visible

  @AI-7462
  Scenario: verify that Table of content page is followed by cover page
    When I visit the print pdf page
    Then verify that table of content page is followed by cover page

  @AI-7462
  Scenario: verify that page index starting from the table of content page
    When I visit the print pdf page
    Then verify that page "2" of "9" should be displayed in footer

  @AI-7461
  Scenario: verify that table of content page does not have header
    When I visit the print pdf page
    Then verify that table of content page does not have header

  @AI-7461
  Scenario: verify that table of content page should have footer
    When I visit the print pdf page
    Then verify that table of content page should have footer

  @AI-7460
  Scenario: verify I see Welcome page with Revenue Recovery has saved you tile
    When I visit the print pdf page
    Then verify that "Revenue Recovery has saved you" title should be displayed in pdf

  @AI-7468
  Scenario: verify I see Revenue Recollection Rate page with short description of the widget
    When I visit the print pdf page
    Then verify that I should see "Revenue Recollection Rate" header section

  @AI-7468
  Scenario: verify that short description should be displayed below the Revenue Recollection Rate header
    When I visit the print pdf page
    Then verify that short description "Portion of denied revenue successfully recovered. Key indicator of financial performance and the effectiveness of denial recovery efforts." should be displayed below the Revenue Recollection Rate header

  @AI-4291
  Scenario: verify that main metric card has Total Revenue Collected section
    When I visit the print pdf page
    Then verify that main metric card has Total Revenue Collected section

  @AI-4131
  Scenario: verify the fixed number of buckets (data points) in X axis for revenue recovery chart
    When I apply the "Current Quarter" date filter
    And I visit the print pdf page
    Then verify that fixed number of buckets in axis should be displayed

  @AI-4131
  Scenario: verify that Date label should be displayed on X axis for revenue recovery chart
    When I apply the "Current Quarter" date filter
    And I visit the print pdf page
    Then verify that "Date" label should be displayed on X-Axis

  @AI-4131
  Scenario: verify that Recollection Rate label should be displayed on y axis for revenue recovery chart
    When I visit the print pdf page
    Then verify that Recollection Rate label should be displayed on Y axis

  @AI-4284
  Scenario: Verify that table of contents link "<href_link>" is clickable
    When I visit the print pdf page
    Then verify that "<href_link>" link text should be displayed

    Examples:
      | href_link                  |
      | #welcome                   |
      | #potential_revenue         |
      | #denied_claims             |
      | #claim_value               |
      | #revenue_recollection_rate |
      | #accounts_receivable       |
      | #write_off_ratio           |

  @AI-4692
  Scenario: Verify that after clicking on link from table of content it should open "<page_title>" page
    When I visit the print pdf page
    And I click on "<href_link>" link
    Then verify that "<page_title>" should be opened

    Examples:
      | href_link                  | page_title                  |
      | #potential_revenue         | Potential Revenue           |
      | #denied_claims             | Denied Claims per Payer     |
      | #claim_value               | Claim Value by Payer        |
      | #revenue_recollection_rate | Revenue Recollection Rate   |
      | #accounts_receivable       | Days in Accounts Receivable |
      | #write_off_ratio           | Write-off Ratio             |

  @AI-4689
  Scenario: verify I can multi page print the dashboard pdf
    When I visit the print pdf page
    Then verify that page "9" of "9" should be displayed in footer

  @AI-8023 @beta
  Scenario: Verify that Revenue Recovery - Dashboard title should be displayed
    Then verify that "Revenue Recovery - Dashboard" page title should be displayed