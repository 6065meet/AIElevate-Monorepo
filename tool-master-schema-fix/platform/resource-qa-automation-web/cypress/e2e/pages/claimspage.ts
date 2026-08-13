import { TestSelectors } from '@/library-common-resources/testing'
import APIHelper from '../utils/apihelper'
import {
  ensureFilterPopoverOpen,
  sharedDataGridFilterPopoverConfig,
  closeFilterPopover,
  openPickerFilter
} from '../utils/filterpopoverhelper'

const apiHelper = new APIHelper()

class ClaimsPage {
  getEsIdFromClaim: string = ''
  claimId: string = ''
  private namespace = Cypress.expose('NAMESPACE')

  createClaimUsingAPI() {
    cy.getCookie('connect.sid')
      .should('exist')
      .then(cookie => {
        if (!cookie?.name || !cookie.value) {
          throw new Error('connect.sid cookie missing')
        }

        cy.readFile('cypress/fixtures/runtime/claim.json').then(claimBody => {
          cy.request({
            method: 'PUT',
            url: `http://service-ai-claim.${this.namespace}.svc.cluster.local:8000/api/v1/claims`,
            headers: {
              Cookie: `${cookie.name}=${cookie.value}`
            },
            body: claimBody,
            failOnStatusCode: false
          }).then(response => {
            expect(response.status).to.eq(201)
            cy.log('response body:', response.body)
            cy.log(claimBody)
          })
        })
      })
  }

  clickOnClaimFlowLink() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'side-menu-claim-flow']
    ]).click()
  }

  verifyClaimsPage(pageTitle: string) {
    cy.getFromSelectors([TestSelectors.components.TypographySelectors.pageTitle.root])
      .should('be.visible')
      .and('have.text', pageTitle)
  }

  private openOrganizationPicker() {
    cy.getFromSelectors(
      [[TestSelectors.components.PickerSelectors.button, 'organization-picker']],
      { timeout: 10000 }
    )
      .should('be.visible')
      .and('not.be.disabled')
      .click()
  }

  applyEhrConnectionFilter() {
    this.openOrganizationPicker()
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.showAllOption]).click()
    cy.readFile('cypress/fixtures/runtime/org.json').then(({ withTokenOrgName }) => {
      expect(withTokenOrgName).to.be.a('string')
      cy.getFromSelectors([
        TestSelectors.components.PickerSelectors.dialog,
        TestSelectors.components.InputSelectors.wrapper,
        TestSelectors.components.FieldSelectors.group,
        TestSelectors.components.InputSelectors.input
      ])
        .click()
        .clear()
        .type(withTokenOrgName)
    })
    cy.getFromSelectors([TestSelectors.components.CheckboxSelectors.input]).click()
    closeFilterPopover()
  }

  verifyTotalClaimsCount(): void {
    const interval = 30000 // 30s between checks
    const maxRetryTime = 15 * 60 * 1000 // 10 minutes
    const CELL_SELECTOR = 'div[col-id="id"][role="gridcell"]'

    const startTime = Date.now()

    const checkClaimPresence = (attempt: number = 1): void => {
      const elapsedTime = Date.now() - startTime

      // Abort if exceeded max retry time
      if (elapsedTime >= maxRetryTime) {
        cy.task(
          'log',
          `❌ Claims not found within 10 minutes. Aborting after ${attempt - 1} attempts.`
        )

        throw new Error('Claims were not fetched within 10 minutes')
      }

      cy.wait(3000)

      cy.task('log', `=== Attempt ${attempt} ===`)
      cy.task('log', `Elapsed time: ${Math.floor(elapsedTime / 1000)}s / 600s`)

      cy.get('div.ag-pinned-left-cols-container', { timeout: 10000 })
        .should('exist')
        .should('be.visible')
        .then($container => {
          cy.task('log', 'Grid container visible')

          const $cells = $container.find(CELL_SELECTOR)
          cy.task('log', `Found ${$cells.length} claim cells`)

          if ($cells.length > 0) {
            cy.wrap($cells.first()).should('be.visible')
            cy.task('log', '✅ CLAIMS FOUND - stopping polling')
            return
          }

          cy.task(
            'log',
            `No claims yet... waiting ${interval / 1000}s then refresh (attempt ${attempt + 1})`
          )

          cy.wait(interval).then(() => {
            cy.task('log', 'Refreshing page...')
            cy.reload()
            cy.wait(3000)
            cy.task('log', 'Page refreshed + 3s wait complete. Rechecking...')

            checkClaimPresence(attempt + 1)
          })
        })
    }

    checkClaimPresence()
  }

  clickOnClaimId(claimId: string) {
    cy.get('div.ag-pinned-left-cols-container div[col-id="id"]')
      .contains(claimId)
      .scrollIntoView()
      .click()
  }

  clickOnClaimIdAndStoreResponse(claimId: string) {
    cy.intercept('GET', '**/api/claims/*').as('getClaim')

    cy.get('div.ag-center-cols-container div[col-id="id"]')
      .contains(claimId)
      .scrollIntoView()
      .click()

    cy.wait('@getClaim').then(interception => {
      const body = interception.response?.body

      // defensive check
      expect(body, 'claim API response body').to.exist

      cy.writeFile(`cypress/fixtures/claim-${claimId}.json`, body)
    })
  }

  verifyEhrStatus() {
    cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, 'complete']])
      .first()
      .scrollIntoView()
      .should('be.visible')
  }

  triggerApiToFetchClaims() {
    cy.getCookie('connect.sid')
      .should('exist')
      .then(cookie => {
        if (!cookie?.name || !cookie.value) {
          throw new Error('connect.sid cookie missing')
        }

        cy.readFile('cypress/fixtures/runtime/connection.json').then(({ id }) => {
          expect(id).to.be.a('string')

          const requestBody = {
            connectionId: id
          }

          const requestOptions = {
            method: 'POST',
            url: `http://service-ai-executor.${this.namespace}.svc.cluster.local:8000/api/v1/executor/denied_claims/enqueue/${id}`,
            headers: {
              Cookie: `${cookie.name}=${cookie.value}`
            },
            body: requestBody,
            failOnStatusCode: false
          }

          // Print complete request in pipeline logs
          cy.task('log', '========== API REQUEST ==========')
          cy.task('log', JSON.stringify(requestOptions, null, 2))

          cy.request(requestOptions).then(response => {
            // Print complete response in pipeline logs
            cy.task('log', '========== API RESPONSE ==========')
            cy.task(
              'log',
              JSON.stringify(
                {
                  status: response.status,
                  statusText: response.statusText,
                  headers: response.headers,
                  body: response.body
                },
                null,
                2
              )
            )
          })
        })
      })
  }

  cleanupDeniedClaimsQueue() {
    // Get the queue status before cleanup
    cy.request({
      method: 'GET',
      url: `http://service-ai-executor.${this.namespace}.svc.cluster.local:8000/api/v1/executor/denied_claims/queue`,
      failOnStatusCode: false
    }).then(response => {
      expect(
        response.status,
        `Failed to get queued or in-progress organizations. Response status code: ${response.status}`
      ).to.eq(200)

      const queuedOrganizations = response.body?.queued?.organizations ?? []
      const runningOrganizations = response.body?.running?.organizations ?? []

      const queuedCount = queuedOrganizations.length
      const runningCount = runningOrganizations.length

      // Remove all queued organizations
      cy.request({
        method: 'DELETE',
        url: `http://service-ai-executor.${this.namespace}.svc.cluster.local:8000/api/v1/executor/denied_claims/queue`,
        failOnStatusCode: false
      }).then(deleteResponse => {
        expect(
          deleteResponse.status,
          `Failed to clean up the queue using DELETE /api/v1/executor/denied_claims/queue. Response status code: ${deleteResponse.status}`
        ).to.eq(200)

        cy.log(`Removed ${queuedCount} organization(s) from the denied claims queue.`)
      })

      // Interrupt any running executions
      if (runningCount > 0) {
        const payload = {
          execution_id: ''
        }

        runningOrganizations.forEach((execution: any) => {
          expect(execution.execution_id, 'execution_id is missing').to.exist
          expect(execution.org_id, 'org_id is missing').to.exist

          const requestBody = {
            ...payload,
            execution_id: execution.execution_id
          }

          cy.request({
            method: 'POST',
            url: `http://service-ai-executor.${this.namespace}.svc.cluster.local:8000/api/v1/executions/interrupt`,
            body: requestBody,
            failOnStatusCode: false
          }).then(interruptResponse => {
            expect(
              interruptResponse.status,
              `Failed to interrupt execution for org ${execution.org_id}`
            ).to.eq(200)

            cy.log(
              `Interrupted execution ${execution.execution_id} for organization ${execution.org_id}.`
            )
          })
        })

        cy.log(`Interrupted ${runningCount} running organization(s).`)
      } else {
        cy.log('No running organizations to interrupt.')
      }
    })
  }

  clickXIconToCloseToaster() {
    cy.get('[data-testid="toast-close-button"]').click()
  }

  verifyNoClaimPage() {
    cy.get('[data-testid="error-page"] h1', { timeout: 10000 }).should('be.visible')
  }

  searchClaim(claim: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
    ]).type(claim)
  }

  clickClaim() {
    cy.get('[role="gridcell"][col-id="id"] span').click()
  }

  verifyClaimInList(claim: string) {
    cy.get('[role="gridcell"][col-id="id"] span').should('have.text', claim)
  }

  verifyAppealStatusInList(status: string) {
    cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, status]]).should(
      'be.visible'
    )
  }

  verifyPotentialRevenueInList(revenue: string) {
    cy.get('[data-testid="potential-revenue-value--container"] span').should('have.text', revenue)
  }

  applyClaimFilter(claim: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'id')
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(claim)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, claim]]).click()
    closeFilterPopover()
  }

  applyAppealFilter(status: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'appealStatus')
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(status)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, status]]).click()
    closeFilterPopover()
  }

  applyRevenueFilter(revenue: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'potentialAmount')
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, revenue]]).click()
    closeFilterPopover()
  }

  openFilterPopup() {
    cy.get('[data-testid="filter-popover--trigger"]').click()
  }

  verifyClearAllFilterButton() {
    cy.get('[data-testid="filter-popover--clear-all-button"]')
      .should('be.visible')
      .and('be.disabled')
  }

  clickEncounterLink() {
    cy.get('[data-key="encounters"]').click()
  }

  clickServicesLink() {
    cy.get('[data-key="services"]').click()
  }

  verifyRecommendedSection(title: string) {
    cy.get('h2[data-testid="headline--root"]').should('have.text', title)
  }

  verifyConfidenceScore() {
    cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, 'confidence']]).should(
      'be.visible'
    )
  }

  verifyServiceConfidenceScore() {
    cy.getFromSelectors([
      [TestSelectors.components.TagSelectors.container, 'service-recommendation-confidence']
    ]).should('be.visible')
  }

  applyClaimIdFilterInServices(claim: string) {
    openPickerFilter(sharedDataGridFilterPopoverConfig, 'claimId')
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.input
    ]).type(claim)
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.gridlistitem, claim]]).click()
    closeFilterPopover()
  }

  clickServiceId() {
    cy.get('[role="gridcell"][col-id="procedureCode"] span').click()
  }

  clickOnFirstClaimId() {
    cy.get('div.ag-pinned-left-cols-container div[col-id="id"]').first().scrollIntoView().click()
  }

  enterSearch(searchTerm: string) {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
    ]).type(searchTerm)
  }

  verifyProcedureCodeInList(code: string) {
    cy.get('[role="gridcell"][col-id="procedureCode"] span').should('have.text', code)
  }

  verifyDescInList(desc: string) {
    cy.get('[role="gridcell"][col-id="description"] span').should('have.text', desc)
  }

  verifyDenialCodeInList(code: string) {
    cy.get(`[data-testid="denial-codes--container"] span[data-key="${code}"]`).should(
      'have.text',
      code
    )
  }

  verifyErrorMessage(message: string) {
    cy.get(`div[aria-label="${message}"]`).should('be.visible')
  }

  verifyEmptySearch() {
    cy.getFromSelectors([
      [TestSelectors.components.InputSelectors.input, 'data-grid-search-input-tooltip']
    ])
      .should('be.visible')
      .and('be.empty')
  }

  clickServiceStartCalendarIcon() {
    cy.getFromSelectors([
      [TestSelectors.components.DatePickerSelectors.calendarTriggerButton.button, 'serviceStart']
    ]).click()
  }

  clickServiceLastUpdatedCalendarIcon() {
    cy.getFromSelectors([
      [TestSelectors.components.DatePickerSelectors.calendarTriggerButton.button, 'lastUpdated']
    ]).click()
  }

  verifyCount(text: string) {
    cy.get('[data-testid="data-grid--container"] span.text-sm').should('have.text', text)
  }

  clickClearAllButton() {
    cy.get('[data-testid="filter-popover--clear-all-button"]').click()
  }

  verifyCountGreaterThan1() {
    cy.get('[data-testid="data-grid--container"] span.text-sm').should('not.have.text', '1 result')
  }

  verifyEncounterIdInList(encounterId: string) {
    cy.get('[role="gridcell"][col-id="encounterId"] span').should('have.text', encounterId)
  }
}

export default ClaimsPage
