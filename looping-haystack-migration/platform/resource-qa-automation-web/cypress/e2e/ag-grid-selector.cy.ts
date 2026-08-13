/// <reference types="cypress" />

import { TestSelectors } from '@/library-common-resources/testing'

describe('AG Grid Selector Test', () => {
  it('should verify buildDomPathFromTSPath handles AG Grid selectors correctly', () => {
    // Test AG Grid cell selector
    const cellPath = TestSelectors.helpers.buildDomPathFromTSPath([
      'page-content',
      'fancy-data-table',
      ['agGridCell', 'name', '0']
    ])
    
    expect(cellPath).to.equal(
      '[data-testid="page-content"] [data-testid="fancy-data-table"] [row-id="0"][role="row"] [col-id="name"][role="gridcell"]'
    )

    // Test AG Grid header selector
    const headerPath = TestSelectors.helpers.buildDomPathFromTSPath([
      'page-content',
      'fancy-data-table',
      ['agGridHeader', 'name']
    ])
    
    expect(headerPath).to.equal(
      '[data-testid="page-content"] [data-testid="fancy-data-table"] [col-id="name"][role="columnheader"]'
    )

    // Test AG Grid row selector
    const rowPath = TestSelectors.helpers.buildDomPathFromTSPath([
      'page-content',
      'fancy-data-table',
      ['agGridRow', '0']
    ])
    
    expect(rowPath).to.equal(
      '[data-testid="page-content"] [data-testid="fancy-data-table"] [row-id="0"][role="row"]'
    )
  })

  it('should verify getFromSelectors command accepts AG Grid selector types', () => {
    // This test verifies TypeScript compilation and type checking
    // Create a mock HTML structure
    cy.document().then((doc) => {
      doc.body.innerHTML = `
        <div data-testid="page-content">
          <div data-testid="fancy-data-table">
            <div row-id="0" role="row">
              <div col-id="name" role="gridcell">John Doe</div>
              <div col-id="email" role="gridcell">john@example.com</div>
            </div>
            <div row-id="1" role="row">
              <div col-id="name" role="gridcell">Jane Smith</div>
              <div col-id="email" role="gridcell">jane@example.com</div>
            </div>
          </div>
        </div>
      `
    })

    // Test that we can select AG Grid cells using the new selector format
    cy.getFromSelectors([
      'page-content',
      'fancy-data-table',
      ['agGridCell', 'name', '0']
    ]).should('exist').and('contain', 'John Doe')

    cy.getFromSelectors([
      'page-content',
      'fancy-data-table',
      ['agGridCell', 'email', '1']
    ]).should('exist').and('contain', 'jane@example.com')
  })

  it('should verify getFromSelectors works with standard selectors too', () => {
    // Verify backward compatibility with standard selectors
    cy.document().then((doc) => {
      doc.body.innerHTML = `
        <div data-testid="page-content">
          <button data-testid="submit-button" data-testid-key="save">Save</button>
        </div>
      `
    })

    cy.getFromSelectors([
      'page-content',
      ['submit-button', 'save']
    ]).should('exist').and('contain', 'Save')
  })
})
