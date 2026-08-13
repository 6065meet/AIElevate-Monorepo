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
      /**
       * Asserts that the subject element is effectively disabled.
       * Passes if the element has any number of props or attributes that indicate it is disabled.
       */
      shouldBeDisabled(): Chainable<JQuery<HTMLElement>>
      /**
       * Asserts that the subject element is NOT effectively disabled.
       * Passes if the element has none of the props or attributes that indicate it is disabled.
       */
      shouldNotBeDisabled(): Chainable<JQuery<HTMLElement>>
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

function isElementDisabled($el: JQuery<HTMLElement>): boolean {
  return (
    $el.attr('disabled') !== undefined ||
    $el.prop('disabled') === true ||
    $el.attr('readonly') !== undefined ||
    $el.prop('readonly') === true ||
    $el.attr('data-disabled') === 'true' ||
    $el.attr('data-readonly') === 'true' ||
    $el.data('aria-disabled') === true ||
    $el.data('aria-readonly') === true
  )
}

/**
 * Asserts that the element is effectively disabled via any recognised mechanism:
 * - `disabled` attribute or property
 * - `readonly` attribute or property
 * - `data-disabled="true"`
 * - `data-readonly="true"`
 */
Cypress.Commands.add('shouldBeDisabled', { prevSubject: 'element' }, subject => {
  return cy.wrap(subject).should($el => {
    expect(
      isElementDisabled($el),
      'expected element to be disabled (disabled, readonly, data-disabled="true", data-readonly="true")'
    ).to.be.true
  })
})

/**
 * Asserts that the element is NOT effectively disabled via any recognised mechanism:
 * - `disabled` attribute or property
 * - `readonly` attribute or property
 * - `data-disabled="true"`
 * - `data-readonly="true"`
 */
Cypress.Commands.add('shouldNotBeDisabled', { prevSubject: 'element' }, subject => {
  return cy.wrap(subject).should($el => {
    expect(
      isElementDisabled($el),
      'expected element not to be disabled (no disabled, readonly, data-disabled="true", or data-readonly="true")'
    ).to.be.false
  })
})
