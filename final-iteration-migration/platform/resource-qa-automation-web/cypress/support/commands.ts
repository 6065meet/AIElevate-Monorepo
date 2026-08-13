/// <reference types="cypress" />

import { TestSelectors } from '@/library-common-resources/testing'

// ***********************************************
// This example commands.ts shows you how to
// create various custom commands and overwrite
// existing commands.
//
// For more comprehensive examples of custom
// commands please read more here:
// https://on.cypress.io/custom-commands
// ***********************************************
//
//
// -- This is a parent command --
// Cypress.Commands.add('login', (email, password) => { ... })
//
//
// -- This is a child command --
// Cypress.Commands.add('drag', { prevSubject: 'element'}, (subject, options) => { ... })
//
//
// -- This is a dual command --
// Cypress.Commands.add('dismiss', { prevSubject: 'optional'}, (subject, options) => { ... })
//
//
// -- This will overwrite an existing command --
// Cypress.Commands.overwrite('visit', (originalFn, url, options) => { ... })
//

type GetOption = Partial<
  Cypress.Loggable & Cypress.Timeoutable & Cypress.Withinable & Cypress.Shadow
>

declare global {
  namespace Cypress {
    interface Chainable {
      /**
       * Custom command to select elements by selectors.
       * Supports standard data-testid selectors and AG Grid selectors.
       * @example cy.getFromSelectors([TestSelectors.page.Login, TestSelectors.component.Button.root]).click()
       * @example cy.getFromSelectors([TestSelectors.page.Content, ['agGridCell', 'name', '0']]).click()
       */
      getFromSelectors(
        testSelectors: Array<
          | string
          | [string, string]
          | ['agGridCell', string, string]
          | ['agGridHeader', string]
          | ['agGridRow', string]
        >,
        options?: GetOption
      ): Chainable
    }
  }
}

/**
 * Custom command to select elements from TestSelectors.
 * Handles both standard data-testid selectors and AG Grid selectors.
 */
Cypress.Commands.add(
  'getFromSelectors',
  (
    testSelectors: Array<
      | string
      | [string, string]
      | ['agGridCell', string, string]
      | ['agGridHeader', string]
      | ['agGridRow', string]
    >,
    options?: GetOption
  ) => {
    const domPath = TestSelectors.helpers.buildDomPathFromTSPath(testSelectors)
    return cy.get(domPath, options)
  }
)
