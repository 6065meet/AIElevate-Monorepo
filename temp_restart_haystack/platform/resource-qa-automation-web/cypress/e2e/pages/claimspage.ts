import { TestSelectors } from '@/library-common-resources/testing'
import APIHelper from '../utils/apihelper'

const apiHelper = new APIHelper()

class ClaimsPage {
  getEsIdFromClaim: string
  claimId: string

  createClaimUsingAPI() {
    cy.getCookie('connect.sid')
      .should('exist')
      .then(cookie => {
        cy.readFile('cypress/fixtures/runtime/claim.json').then(claimBody => {
          cy.request({
            method: 'PUT',
            url: 'http://service-ai-claim.ai.svc.cluster.local:8000/api/v1/claims',
            headers: {
              Cookie: `${cookie!.name}=${cookie!.value}`
            },
            body: claimBody,
            failOnStatusCode: false
          }).then(response => {
            expect(response.status).to.eq(201)
            cy.log('response body:', response.body)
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

  applyEhrConnectionFilter() {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'organization-picker']
    ]).click()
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
    cy.get('body').click(0, 0)
  }

  applyEhrConnectionFilterWithName(ehrConnectionName: string) {
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.button, 'organization-picker']
    ]).click()
    cy.getFromSelectors([TestSelectors.components.PickerSelectors.showAllOption]).click()
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.wrapper,
      TestSelectors.components.FieldSelectors.group,
      TestSelectors.components.InputSelectors.input
    ])
      .click()
      .clear()
      .type(ehrConnectionName)
    cy.getFromSelectors([TestSelectors.components.CheckboxSelectors.input]).click()
    cy.get('body').click(0, 0)
  }

  verifyTotalClaimsCount(): void {
    const interval = 30000 // 30s between checks
    const CELL_SELECTOR = 'div[col-id="id"][role="gridcell"]'

    const checkClaimPresence = (attempt: number = 1): void => {
      cy.wait(3000)
      cy.task('log', `=== Attempt ${attempt} ===`)

      cy.get('div.ag-center-cols-container', { timeout: 10000 })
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

          // Retry forever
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

  applyClaimFilter(claimId: string) {
    cy.getFromSelectors([[TestSelectors.components.PickerSelectors.button, 'id']])
      .should('be.visible')
      .click()
    cy.getFromSelectors([
      TestSelectors.components.PickerSelectors.dialog,
      TestSelectors.components.InputSelectors.wrapper,
      TestSelectors.components.FieldSelectors.group,
      TestSelectors.components.InputSelectors.input
    ])
      .should('be.visible')
      .click()
      .clear()
      .type(claimId)
    cy.wait(500) //added static wait because claims are not rendering immediately
    cy.getFromSelectors([
      [TestSelectors.components.PickerSelectors.gridlistitem, claimId],
      TestSelectors.components.CheckboxSelectors.input
    ])
      .should('be.visible')
      .click()
    cy.get('body').click(0, 0)
  }

  clickOnClaimId(claimId: string) {
    cy.get('div.ag-center-cols-container div[col-id="id"]')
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

  verifyClaimIdInsideInterface(claimId: string) {
    cy.getFromSelectors([
      TestSelectors.components.DialogSelectors.overlay,
      TestSelectors.webapp.ClaimFlowRouteSelectors.modal,
      [TestSelectors.webapp.ClaimFlowRouteSelectors.modalHeader, 'main'],
      [TestSelectors.webapp.ClaimFlowRouteSelectors.modalTitle, 'claim-id']
    ])
      .should('be.visible')
      .contains(claimId)
  }

  verifyPatientIdInsideInterface(patientId: string) {
    cy.getFromSelectors([['agGridCell', 'patientId', '0']])
      .should('be.visible')
      .contains(patientId)
  }

  verifyTotalBilledAmountInsideInterface(billedAmount: string) {
    cy.get('button[aria-label="metric-billedAmount"] div.font-bold span')
      .should('be.visible')
      .contains(billedAmount)
  }

  enterSearchText(searchText: string) {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Search claims']])
      .click()
      .type(searchText)
  }

  verifyEncounterId(encounterId: string) {
    cy.wait(1000) //Added static wait because rednring take time after search
    cy.getFromSelectors([['agGridCell', 'encounterId', '0']]).as('encounter')
    cy.get('@encounter').should('be.visible')
    cy.get('@encounter').contains(encounterId)
  }

  verifyClaimId(claimId: string) {
    cy.wait(1000)
    cy.getFromSelectors([['agGridCell', 'id', '0']]).as('claim')
    cy.get('@claim').should('be.visible')
    cy.get('@claim').contains(claimId)
  }

  verifyPatientId(patientId: string) {
    cy.wait(1000)
    cy.getFromSelectors([['agGridCell', 'patientId', '0']]).as('patient')
    cy.get('@patient').should('be.visible')
    cy.get('@patient').contains(patientId)
  }

  verifyPatientName(patientName: string) {
    cy.wait(1000)
    cy.getFromSelectors([['agGridCell', 'patientName', '0']]).as('patient')
    cy.get('@patient').should('be.visible')
    cy.get('@patient').contains(patientName)
  }

  verifyPayer(payer: string) {
    cy.wait(1000)
    cy.getFromSelectors([['agGridCell', 'payer', '0']]).as('payers')
    cy.get('@payers').should('be.visible')
    cy.get('@payers').contains(payer)
  }

  verifyEhrStatus() {
    cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, 'complete']])
      .first()
      .scrollIntoView()
      .should('be.visible')
  }

  verifySearchTextbox() {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Search claims']]).should(
      'be.visible'
    )
  }

  verifySearchPlaceholder(searchPlaceholder: string) {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Search claims']])
      .should('be.visible')
      .and('have.attr', 'placeholder', searchPlaceholder)
  }

  verifyMagnifyingGlassIcon() {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.iconBefore]).should('be.visible')
  }

  verifyXIconInSearchTextbox() {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.clearButton]).should('be.visible')
  }

  clickOnXIcon() {
    cy.getFromSelectors([TestSelectors.components.InputSelectors.clearButton])
      .should('be.visible')
      .click()
  }

  verifyEmptySearchTextbox() {
    cy.getFromSelectors([[TestSelectors.components.InputSelectors.input, 'Search claims']]).should(
      'have.attr',
      'value',
      ''
    )
  }

  verifyNoClaimsMessage(message: string) {
    cy.get('div[data-ref="eOverlayWrapper"] h2').should('be.visible').and('have.text', message)
  }

  clickOnClaimIdSortIndicator() {
    cy.get('div[col-id="id"] span[data-ref="eSortIndicator"]').click()
  }

  getClaimIdColumnData(): Cypress.Chainable<string[]> {
    return cy.get('div[col-id="id"][role="gridcell"]').then($cells => {
      return [...$cells].map(cell => cell.textContent?.trim() || '')
    })
  }

  verifySortClaimId(order: 'asc' | 'desc') {
    cy.wait(3000) // Added static wait for complete the sorting
    cy.scrollTo('bottom', { duration: 1000, ensureScrollable: false })
    this.getClaimIdColumnData().then(claimId => {
      const actual = claimId.map(id => id.trim())
      const expected = [...actual].sort((a, b) => a.localeCompare(b))

      if (order === 'desc') {
        expected.reverse()
      }

      console.log('Order type:', order)
      console.log('Actual order:', actual)
      console.log('Expected order:', expected)

      // Log mismatches
      actual.forEach((name, index) => {
        if (name !== expected[index]) {
          console.log(`Mismatch at index ${index}: "${name}" vs "${expected[index]}"`)
        }
      })

      expect(actual, `Claim IDs should be sorted in ${order}ending order`).to.deep.equal(expected)
    })
  }

  clickOnLastUpdatedSortIndicator() {
    cy.get('div[col-id="lastUpdated"] span[data-ref="eSortIndicator"]').click()
  }

  verifySortingReset() {
    this.getClaimIdColumnData().then(originalClaimIds => {
      const originalOrder = originalClaimIds.map(id => id.trim())

      // Now perform your sorting operations and reset
      this.clickOnClaimIdSortIndicator()
      cy.wait(300)

      this.clickOnClaimIdSortIndicator()
      cy.wait(300)

      this.clickOnClaimIdSortIndicator()
      cy.wait(300)

      this.clickOnLastUpdatedSortIndicator()
      cy.wait(300)

      this.clickOnLastUpdatedSortIndicator()

      // After reset, verify it matches the original
      cy.wait(2000)

      this.getClaimIdColumnData().then(resetClaimIds => {
        const resetOrder = resetClaimIds.map(id => id.trim())

        cy.log('Original order:', originalOrder)
        cy.log('Order after reset:', resetOrder)

        resetOrder.forEach((name, index) => {
          if (name !== originalOrder[index]) {
            cy.log(`Reset mismatch at index ${index}: "${name}" vs "${originalOrder[index]}"`)
          }
        })

        expect(resetOrder, 'Claim IDs should return to original order after reset').to.deep.equal(
          originalOrder
        )
      })
    })
  }

  refershPage() {
    cy.wait(300)
    cy.reload()
  }

  verifyUrlAfterSorting() {
    cy.url().should('include', 'sort=id&sortOrder=asc')
  }

  verifyDefaultSorting() {
    cy.url().should('include', 'sortOrder=desc')
  }

  verifyPotentialRevenue() {
    cy.getFromSelectors([
      ['agGridCell', 'potentialAmount', '0'],
      TestSelectors.components.ButtonSelectors.container,
      TestSelectors.components.ButtonSelectors.label
    ])
      .should('be.visible')
      .and('not.be.empty')
  }

  clickOnCloseIconToCloseClaimView() {
    cy.getFromSelectors([
      [TestSelectors.webapp.ClaimFlowRouteSelectors.modalButton, 'close']
    ]).click()
  }

  verifyScrollPoisition(claimId: string) {
    cy.get('div.ag-center-cols-container div[col-id="id"]').contains(claimId).should('be.visible')
  }

  verifyBilledAmountWithAPI(claimId: string) {
    apiHelper.verifyNumberDataField(
      '[data-testid-key="metric-billedAmount"] [data-testid="button--label"] div.flex > span',
      claimId,
      'service_totals.billed_amount'
    )
  }

  verifyAllowedAmountWithAPI(claimId: string) {
    apiHelper.verifyNumberDataField(
      '[data-testid-key="metric-allowedAmount"] [data-testid="button--label"] div.flex > span',
      claimId,
      'service_totals.allowed_amount'
    )
  }

  verifyPatientIdWithAPI(claimId: string) {
    apiHelper.verifyField('[data-testid-key="patient-id"]', claimId, 'patient.id', 'containsText')
  }

  clickOnServices() {
    cy.getFromSelectors([
      [TestSelectors.webapp.ClaimFlowRouteSelectors.modalTab, 'services']
    ]).click()
  }

  clickOnRecommendation() {
    cy.getFromSelectors([
      [TestSelectors.webapp.ClaimFlowRouteSelectors.modalTab, 'recommendation']
    ]).click()
  }

  clickOnAIAgentLog() {
    cy.getFromSelectors([[TestSelectors.webapp.ClaimFlowRouteSelectors.modalTab, 'log']]).click()
  }

  clickOnFiles() {
    cy.getFromSelectors([[TestSelectors.webapp.ClaimFlowRouteSelectors.modalTab, 'files']]).click()
  }

  verifyConfidenceScore(claimId: string) {
    apiHelper.verifyNumberDataField(
      '[data-testid="claim-details-recommendation-confidence-score"] span',
      claimId,
      'recommendation.confidence_score'
    )
  }

  verifyCopyRecommendationButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'Copy']]).should(
      'be.visible'
    )
  }

  clickOnCopyRecommendationButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'Copy']]).click()
  }

  verifyDownloadRecommendationButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'Download']]).should(
      'be.visible'
    )
  }

  clickDownloadRecommendationButton() {
    cy.getFromSelectors([[TestSelectors.components.ButtonSelectors.container, 'Download']]).click()
  }

  verifyRecommendationSummary(claimId: string) {
    apiHelper.verifyField(
      '[data-testid="claim-details-service-recommendation-summary"] p',
      claimId,
      'recommendation.summary',
      'keyPhrases',
      {
        keyPhrases: [
          'svc_line_id: 01',
          'CPT code 93000',
          'ordering provider name',
          'discrepancy between submitting and stored referring names',
          'billing for unreported amounts',
          'documentation issues',
          'resubmit the corrected claim',
          'payer for processing'
        ]
      }
    )
  }

  verifyCarcsCode(claimId: string) {
    apiHelper.verifyField(
      '[data-testid-key="Denial Code: CO16"]',
      claimId,
      'adjustments.carc_code',
      'containsText'
    )
  }

  verifyRarcCode(claimId: string) {
    apiHelper.verifyField(
      '[data-testid-key="Denial Code: MA13"]',
      claimId,
      'adjustments.carc_code',
      'containsText'
    )
  }

  verifyDenialCode(code: string) {
    cy.getFromSelectors([[TestSelectors.components.TagSelectors.container, code]]).should(
      'be.visible'
    )
  }

  verifyLastUpdatedDate() {
    cy.get('[role="gridcell"][col-id="lastUpdated"]').should('be.visible')
  }

  verifyDenialOptionInService() {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.ClaimFlowRouteSelectors.serviceAccordionTrigger,
        '49CA8D45-E215-42FB-96A5-93517A1AA706'
      ]
    ]).should('be.visible')
  }

  verifyRecommendationDesc() {
    cy.get('[data-testid="claim-details-service-recommendation-summary"] p').should('be.visible')
  }

  verifyAgentLogMessage(logMessage: string) {
    cy.get(`[data-testid="claim-details-agent-log-table-cell"] span:contains("${logMessage}")`)
      .should('be.visible')
      .and('contains.text', logMessage)
  }

  verifyDownloadFileButton() {
    cy.getFromSelectors([
      [TestSelectors.webapp.ClaimFlowRouteSelectors.fileDownloadButton, 'EDI-0'],
      TestSelectors.components.ButtonSelectors.container
    ]).should('be.visible')
  }

  clickOnEdiFileDownloadfButton() {
    cy.getFromSelectors([
      [TestSelectors.webapp.ClaimFlowRouteSelectors.fileDownloadButton, 'EDI-0'],
      TestSelectors.components.ButtonSelectors.container
    ]).click()
  }

  verifyDisablePreviousClaimButton() {
    cy.getFromSelectors([
      [TestSelectors.webapp.ClaimFlowRouteSelectors.modalButton, 'previous-claim']
    ]).should('be.disabled')
  }

  verifyEnablePreviousClaimButton() {
    cy.getFromSelectors([
      [TestSelectors.webapp.ClaimFlowRouteSelectors.modalButton, 'previous-claim']
    ]).should('be.enabled')
  }

  clickPreviousClaimButton() {
    cy.getFromSelectors([
      [TestSelectors.webapp.ClaimFlowRouteSelectors.modalButton, 'previous-claim']
    ]).click()
  }

  verifyDisableNextClaimButton() {
    cy.getFromSelectors([
      [TestSelectors.webapp.ClaimFlowRouteSelectors.modalButton, 'next-claim']
    ]).should('be.disabled')
  }

  verifyEnableNextClaimButton() {
    cy.getFromSelectors([
      [TestSelectors.webapp.ClaimFlowRouteSelectors.modalButton, 'next-claim']
    ]).should('be.enabled')
  }

  clickNextClaimButton() {
    cy.getFromSelectors([
      [TestSelectors.webapp.ClaimFlowRouteSelectors.modalButton, 'next-claim']
    ]).click()
  }

  verifyServiceDate(claimId: string) {
    apiHelper.verifyDateField(
      '[data-testid-key="patient-info"] span:nth-child(6)',
      claimId,
      'source_created_at'
    )
  }

  verifyClaimIdWithAPI(claimId: string) {
    apiHelper.verifyField('[data-testid-key="claim-id"]', claimId, 'id', 'containsText')
  }

  verifyEventTimeInChronologicalOrder() {
    const parseDateTime = (s: string): number => {
      const [datePart, timePart] = s.split(',').map(p => p.trim())
      const [month, day, year] = datePart.split('/').map(Number)
      const [hour, minute, second] = timePart.split(':').map(Number)

      return new Date(year, month - 1, day, hour, minute, second).getTime()
    }

    cy.get('button[data-testid="claim-details-agent-log-table-row"] > div:nth-child(1) span').then(
      $els => {
        const firstTen = [...$els].slice(0, 10).map(el => el.textContent!.trim())
        const timestamps = firstTen.map(parseDateTime)

        // for DESCENDING (newest to oldest)
        for (let i = 0; i < timestamps.length - 1; i++) {
          expect(
            timestamps[i],
            `entry ${i} (${firstTen[i]}) should be >= entry ${i + 1} (${firstTen[i + 1]})`
          ).to.be.at.least(timestamps[i + 1])
        }
      }
    )
  }

  verifyTimeStampDisplay() {
    cy.get(
      'button[data-testid="claim-details-agent-log-table-row"]:nth-child(1) > div:nth-child(1) span'
    ).should('be.visible')
  }

  verifyStageDisplay() {
    cy.get(
      'button[data-testid="claim-details-agent-log-table-row"]:nth-child(1) > div:nth-child(4) span'
    ).should('be.visible')
  }

  verifyStatus(status: string) {
    cy.getFromSelectors([
      [TestSelectors.components.TagSelectors.container, status.toLowerCase()]
    ]).should('be.visible')
  }

  verifyViewEvent() {
    cy.getFromSelectors([
      [TestSelectors.components.ButtonSelectors.container, 'View Event']
    ]).should('be.visible')
  }

  verifyEachEventDetails() {
    cy.get(
      'button[data-testid="claim-details-agent-log-table-row"]:nth-child(1) > div:nth-child(1) span'
    ).should('be.visible')
    cy.get(
      'button[data-testid="claim-details-agent-log-table-row"]:nth-child(1) > div:nth-child(2) span'
    ).should('be.visible')
    cy.get(
      'button[data-testid="claim-details-agent-log-table-row"]:nth-child(1) > div:nth-child(3) span'
    ).should('be.visible')
    cy.get(
      'button[data-testid="claim-details-agent-log-table-row"]:nth-child(1) > div:nth-child(4) span'
    ).should('be.visible')
  }

  getEsIdFromClaimPageTitle() {
    cy.title().then(title => {
      this.getEsIdFromClaim = title.split('Claim ID: ')[1]
      cy.log(this.getEsIdFromClaim)
    })
  }

  verifyTitle(fullTitle: string) {
    cy.wait(300)
    cy.title().then(pageTitle => {
      const splitText = pageTitle.split('Claim ID: ')
      if (splitText.length < 2) {
        throw new Error('Claim ID not found in title')
      }
      this.claimId = splitText[1].split(' (')[0]
      cy.log('Extracted Claim ID: ' + this.claimId)

      let suffix = ''

      const match = fullTitle.match(/\((.*?)\)/)
      if (match) {
        suffix = match[1]
      }
      let expectedTitle = `Revenue Recovery - Claim ID: ${this.claimId}`
      if (suffix) {
        expectedTitle += ` (${suffix})`
      }
      expect(pageTitle).to.eq(expectedTitle)
    })
  }
}

export default ClaimsPage
