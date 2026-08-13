@dashboard
Feature: Dashboard Page Verification UI tests

  Background:
    Given I am on the Dashboard page

  @stable
  Scenario: Verify components on dashboard page
    Then the breadcrumb should be visible
    And the breadcrumb should remain sticky after I scroll to bottom
    And I should see personalized greeting message in the Welcome tile
    And I should see "Potential revenue detected" with 2 metrics displayed
    And the right savings metric should show the amount saved
    And the static text "in the last year" should be visible

  @stable
  Scenario: Verify view claim button should be visible
    When user add the ehr conenction from api and add the claim into that ehr connection
    Then I should see view claim button should be visible

  @stable
  Scenario: Verify shimmer loading state on slow network
    When I throttle the network
    And I load the Dashboard page
    Then I should see shimmer loading placeholders

  @stable
  Scenario: Verify graceful error handling when data fails to load
    When data fails to load in Overview widgets
    Then I should see individual error messages per widget

  @AI-4282 @sanity
  Scenario: Verify that I can export the dashboard
    When I click on kabob menu
    And I click on Export to PDF button
    Then verify that "PDF successfully exported!" message should be displayed

  @AI-7464 @stable
  Scenario: verify that Revenue Recovery Report header should be displayed in the pdf
    When I apply the "Last 7 Days" date filter
    And I visit the "dashboard?print=true" page
    Then verify that "Revenue Recovery Report" title should be displayed

  @AI-7464 @stable
  Scenario: verify that selected date range should be displayed in the pdf
    When I apply the "Last 7 Days" date filter
    And I visit the "dashboard?print=true" page
    Then verify that selected date range from the dashboard should be displayed

  @AI-7464 @stable
  Scenario: verify that generated user email should be displayed in pdf
    When I visit the "dashboard?print=true" page
    Then verify that generated user email should be displayed in the pdf

  @AI-7464 @stable
  Scenario: verify that timestamp of when the PDF was created should be displayed
    When I visit the "dashboard?print=true" page
    Then verify that timestamp of when pdf was created should be displayed

  @AI-7464 @stable
  Scenario: verify that orgnization should be displayed
    When I visit the "dashboard?print=true" page
    Then verify that orgnization label should be displayed

  @AI-7464 @stable
  Scenario: verify that company url should be displayed
    When I visit the "dashboard?print=true" page
    Then verify that company url "https://ailevate.com" should be displayed

  @AI-7464 @stable
  Scenario: verify that table of should be displayed
    When I visit the "dashboard?print=true" page
    Then verify that "Table of Contents" text should be displayed

  @AI-7465 @stable
  Scenario: verify that I see Cover page and its content as first page
    When I visit the "dashboard?print=true" page
    Then verify that I see Cover page and its content as first page

  @AI-4099 @stable
  Scenario: verify that I should see the Powered by ailevate branding at the bottom-left corner
    When I visit the "dashboard?print=true" page
    Then verify that I should see the Powered by ailevate branding at the bottom-left corner

  @AI-7463 @stable
  Scenario: verify footer should not be displayed in cover page
    When I visit the "dashboard?print=true" page
    Then verify that footer should not be visible

  @AI-7463 @stable
  Scenario: verify header should not be displayed in cover page
    When I visit the "dashboard?print=true" page
    Then verify that header should not be visible

  @AI-7462 @stable
  Scenario: verify that Table of content page is followed by cover page
    When I visit the "dashboard?print=true" page
    Then verify that table of content page is followed by cover page

  @AI-7462 @stable
  Scenario: verify that page index starting from the table of content page
    When I visit the "dashboard?print=true" page
    Then verify that page "2" of should be displayed in footer

  @AI-7461 @stable
  Scenario: verify that table of content page does not have header
    When I visit the "dashboard?print=true" page
    Then verify that table of content page does not have header

  @AI-7461 @stable
  Scenario: verify that table of content page should have footer
    When I visit the "dashboard?print=true" page
    Then verify that table of content page should have footer

  @AI-7460 @stable
  Scenario: verify I see Welcome page with Revenue Recovery has saved you tile
    When I visit the "dashboard?print=true" page
    Then verify that "Revenue Recovery has saved you" title should be displayed in pdf

  @AI-7468 @stable
  Scenario: verify I see Revenue Recollection Rate page with short description of the widget
    When I visit the "dashboard?print=true" page
    Then verify that I should see "Revenue Recollection Rate" header section
    And verify that short description "Portion of denied revenue successfully recovered. Key indicator of financial performance and the effectiveness of denial recovery efforts." should be displayed below the Revenue Recollection Rate header

  @AI-4291 @stable
  Scenario: verify that main metric card has Total Revenue Collected section
    When I visit the "dashboard?print=true" page
    Then verify that main metric card has Total Revenue Collected section

  @AI-4131 @stable
  Scenario: verify the fixed number of buckets (data points) in X axis for revenue recovery chart
    When I apply the "Current Quarter" date filter
    And I visit the "dashboard?print=true" page
    Then verify that fixed number of buckets in axis should be displayed

  @AI-7469 @stable
  Scenario: Verify that table of contents link "<href_link>" is clickable
    When I visit the "dashboard?print=true" page
    Then verify that "<href_link>" link text should be displayed

    Examples:
      | href_link                  |
      | #welcome                   |
      | #denied_claims_expanded    |
      | #potential_revenue         |
      | #denial_codes_by_payer     |
      | #denial_codes              |
      | #revenue_recollection_rate |
      | #accounts_receivable       |
      | #write_off_ratio           |

  @AI-7469 @sanity
  Scenario: Verify that after clicking on link from table of content it should open "<page_title>" page
    When I visit the "dashboard?print=true" page
    And I click on "<href_link>" link
    Then verify that "<page_title>" should be opened

    Examples:
      | href_link                  | page_title                  |
      | #potential_revenue         | Potential Revenue           |
      | #revenue_recollection_rate | Revenue Recollection Rate   |
      | #accounts_receivable       | Days in Accounts Receivable |
      | #write_off_ratio           | Write-off Ratio             |

  @AI-4689 @stable
  Scenario: verify I can multi page print the dashboard pdf
    When I visit the "dashboard?print=true" page
    Then verify that page "10" of should be displayed in footer

  @AI-8023 @stable
  Scenario: Verify that Revenue Recovery - Dashboard title should be displayed
    Then verify that "Revenue Recovery - Dashboard" page title should be displayed

  @AI-7596 @stable
  Scenario: Verify that I see Potential Revenue page with its overview text
    When I visit the "dashboard?print=true" page
    Then I should see "Potential Revenue" header section for potenial revenue
    And I should see the "Estimated value of recoverable revenue tied to unresolved or in-process denials. Helps prioritize high-impact work and forecast cash recovery opportunities." short desc under the potenial revenue section

  @AI-7473 @stable
  Scenario: In Revenue Recollection Rate page, verify I see Success Rate below area chart
    When I visit the "dashboard?print=true" page
    Then on right side of the main metric I should see the "First Pass Resolution Rate" KPI metric

  @AI-7472 @stable
  Scenario: Verify the days in account receivable header section
    When I visit the "dashboard?print=true" page
    Then verify that "Days in Accounts Receivable" header title should be displayed
    And verify that "Average number of days it takes to resolve and collect payment on denied claims. Shorter timelines improve cash flow and reflect process efficiency." short desc should be displayed

  @AI-4298 @stable
  Scenario: verify the fixed number of buckets (data points) in X axis for Accounts Receivable chart
    When I apply the "Current Quarter" date filter
    And I visit the "dashboard?print=true" page
    Then verify that fixed number of buckets in axis should be displayed for Accounts Receivable chart

  @AI-7470 @stable
  Scenario: Verify I see Card with metrics to provide overview of the Accounts Receivable chart
    When I apply the "Current Quarter" date filter
    And I get the main metric value from dashboard for Accounts Receivable chart
    And I visit the "dashboard?print=true" page
    Then verify that I should see Main Metric Card that displays metric as displayed in Dashboard for Accounts Receivable chart

  @AI-7474 @stable
  Scenario: Verify I see Days in Account Receivable KPI Metrics with "<Aging Buckets Value>" below Accounts Receivable area chart
    When I apply the "Current Quarter" date filter
    And I visit the "dashboard?print=true" page
    Then on right side of the main metric I should see "Aging Buckets" KPI metric
    And I should see division of Aging Buckets in "<Aging Buckets Value>"

    Examples:
      | Aging Buckets Value |
      | 0-30                |
      | 31-60               |
      | 61-90               |
      | >90                 |

  @AI-7478 @stable
  Scenario: verify I see write off ratio page with header
    When I visit the "dashboard?print=true" page
    Then verify that I should see "Write-off Ratio" header in write off ratio section
    And verify that short description "Percentage of the gross charges written off due to uncollectible denied claims during the period. Helps identify financial loss and justify where automation can reduce waste." should be displayed below the write off ratio header


  @AI-4303 @stable
  Scenario: verify the fixed number of buckets (data points) in X axis for write-off ratio chart
    When I apply the "Current Quarter" date filter
    And I visit the "dashboard?print=true" page
    Then verify that fixed number of buckets in axis should be displayed for write-off ratio chart

  @AI-7476 @stable
  Scenario: Verify I see Card with metrics to provide overview of the Write off ratio chart
    When I apply the "Current Quarter" date filter
    And I get the main metric value from dashboard for write off ratio chart
    And I visit the "dashboard?print=true" page
    Then verify that I should see Main Metric Card that displays metric as displayed in Dashboard for write off ratio chart

  @AI-5819 @stable
  Scenario: I want to filter my date easily with date filter "<Date Filter>"
    When I apply the "<Date Filter>" date filter
    Then verify that I should see the "<Date Filter>" to be applied

    Examples:
      | Date Filter     |
      | Last 7 Days     |
      | Current Month   |
      | Last Month      |
      | Current Quarter |
      | Last Quarter    |

  @AI-5819 @stable
  Scenario: Verify that date filter dropdown has an option "<Date Filter>"
    Then verify that I should see the "<Date Filter>" option

    Examples:
      | Date Filter     |
      | Last 7 Days     |
      | Current Month   |
      | Last Month      |
      | Current Quarter |
      | Last Quarter    |
      | Custom Range    |

  @AI-5821 @stable
  Scenario: verify Dates in Date Picker dropdown is dynamically updated
    Then verify that user should see dates in the options are dynamic as per today's date

  @AI-5822 @stable
  Scenario: Verify Same day selection
    When I apply the "Custom Range" date filter for current date
    And I select the today's date from date picker
    Then verify that user should see today's date populated

  @AI-5824 @stable
  Scenario: Verify Date Selection "<Date Filter>" filter affects Dashboard KPI widgets
    When I apply the "<Date Filter>" date filter
    Then verify that "<Widget Label>" should be displayed in all widgets

    Examples:
      | Date Filter     | Widget Label       |
      | Last 7 Days     | in the last 7 days |
      | Current Month   | this month         |
      | Last Month      | last month         |
      | Current Quarter | this quarter       |
      | Last Quarter    | last quarter       |