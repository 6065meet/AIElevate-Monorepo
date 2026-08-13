import { TestSelectors } from '@/library-common-resources/testing'
import { dragAndDropColumns, validateOrderByIndex } from '../utils/commonhelper'

class PayersPage {
  clickPayers() {
    cy.wait(2000)
    cy.getFromSelectors([
      [
        TestSelectors.components.TabsSelectors.tab,
        TestSelectors.pages.TruePayRouteSelectors.tabs.payersTabKey
      ]
    ]).click()
  }

  clickKabobMenuOfPayer() {
    cy.wait(700)
    cy.get('div[col-id="name"][role="columnheader"] span[data-ref="eMenu"]')
      .should('be.visible')
      .click()
  }

  verifyFilterOptions(expectedFilters: string[]) {
    expectedFilters.forEach(filter => {
      cy.get('[aria-label="Column Menu"] span[data-ref="eName"]')
        .contains(filter)
        .should('be.visible')
    })
  }

  verifyFilterOptionNotVisible(expectedFilters: string[]) {
    expectedFilters.forEach(filter => {
      cy.get('[aria-label="Column Menu"] span[data-ref="eName"]')
        .contains(filter)
        .should('not.exist')
    })
  }

  clickOnPayerColumn() {
    cy.get('div[col-id="name"][role="columnheader"] span[data-ref="eSortIndicator"]')
      .should('be.visible')
      .click()
  }

  getPayerColumnData(): Cypress.Chainable<string[]> {
    return cy.get('p[data-testid="paragraph--root"]').then($cells => {
      return [...$cells].map(cell => cell.textContent?.trim() || '')
    })
  }

  verifySortPayer(order: 'asc' | 'desc') {
    cy.scrollTo('bottom', { duration: 1000, ensureScrollable: false })
    this.getPayerColumnData().then(payer => {
      const actual = payer.map(id => id.trim())
      const expected = [...actual].sort((a, b) => a.localeCompare(b))

      if (order === 'desc') {
        expected.reverse()
      }

      actual.forEach((name, index) => {
        if (name !== expected[index]) {
          console.log(`Mismatch at index ${index}: "${name}" vs "${expected[index]}"`)
        }
      })
      expect(actual, `Payer should be sorted in ${order}ending order`).to.deep.equal(expected)
    })
  }

  private readonly NAME_HEADER = 'div[col-id="name"][role="columnheader"]'
  private readonly SORT_INDICATOR = `${this.NAME_HEADER} span[data-ref="eSortIndicator"]`
  private readonly SORT_ASC_ICON = `${this.NAME_HEADER} [data-ref="eSortAsc"]`
  private readonly SORT_DESC_ICON = `${this.NAME_HEADER} [data-ref="eSortDesc"]`

  ensurePayerColumnSorted(direction: 'asc' | 'desc', retry: number = 3): void {
    if (retry <= 0) {
      throw new Error(`Sort icon ${direction} not visible after multiple clicks`)
    }

    const targetIcon = direction === 'asc' ? this.SORT_ASC_ICON : this.SORT_DESC_ICON

    cy.get(targetIcon).then($icon => {
      if ($icon.is(':visible')) {
        return
      }

      cy.get(this.SORT_INDICATOR).then($indicator => {
        if ($indicator.length > 0 && $indicator.is(':visible')) {
          cy.get(this.SORT_INDICATOR).click()
        } else {
          cy.get(this.NAME_HEADER).click()
        }

        cy.get(targetIcon).then($icon2 => {
          if (!$icon2.is(':visible')) {
            this.ensurePayerColumnSorted(direction, retry - 1)
          }
        })
      })
    })
  }

  verifySortingResetForPayerColumn() {
    cy.get(this.SORT_DESC_ICON).should('have.class', 'ag-hidden')

    cy.get(this.SORT_ASC_ICON).should('have.class', 'ag-hidden')
  }

  clickOnPayerId() {
    cy.get('div[col-id="externalPayerId"][role="columnheader"]').should('be.visible').click()
  }

  getPayerIdColumnData(): Cypress.Chainable<string[]> {
    return cy.get('[role="gridcell"][col-id="externalPayerId"] span').then($cells => {
      return [...$cells].map(cell => cell.textContent?.trim() || '')
    })
  }

  verifySortPayerId(order: 'asc' | 'desc') {
    cy.scrollTo('bottom', { duration: 1000, ensureScrollable: false })
    this.getPayerIdColumnData().then(payerId => {
      const actual = payerId.map(id => id.trim())
      const expected = [...actual].sort((a, b) => a.localeCompare(b))

      if (order === 'desc') {
        expected.reverse()
      }

      actual.forEach((name, index) => {
        if (name !== expected[index]) {
          console.log(`Mismatch at index ${index}: "${name}" vs "${expected[index]}"`)
        }
      })
      expect(actual, `Payer Id should be sorted in ${order}ending order`).to.deep.equal(expected)
    })
  }

  verifySortingResetForPayerIdColumn() {
    cy.get('[role="columnheader"][col-id="externalPayerId"] [data-ref="eSortAsc"]').should(
      'have.class',
      'ag-hidden'
    )

    cy.get('[role="columnheader"][col-id="externalPayerId"] [data-ref="eSortDesc"]').should(
      'have.class',
      'ag-hidden'
    )
  }

  dragAndDropPayerColumn() {
    dragAndDropColumns(
      '[role="columnheader"][col-id="externalPayerId"]',
      '[role="columnheader"][col-id="name"]'
    )
  }

  validatePayerHeaderColumnOrder() {
    validateOrderByIndex(
      '[role="columnheader"][col-id="externalPayerId"]',
      '[role="columnheader"][col-id="name"]',
      ['Payer Id', 'Payer']
    )
  }
}

export default PayersPage
