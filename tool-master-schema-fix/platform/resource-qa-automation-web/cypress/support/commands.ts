/// <reference types="cypress" />

import { TestSelectors } from '@/library-common-resources/testing'
import { isElementDisabled } from '../e2e/utils/elementstatehelper'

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

type TestSelector =
  | string
  | [string, string]
  | ['agGridCell', string, string]
  | ['agGridHeader', string]
  | ['agGridRow', string]

type TestSelectorPath = TestSelector[]

const AUTH_HANDOFF_TIMEOUT_MS = Number(Cypress.env('AUTH_HANDOFF_TIMEOUT_MS') || 8000)
const INITIAL_LOADER_SELECTOR = '#initial-loader'

declare global {
  namespace Cypress {
    interface Chainable {
      /**
       * Custom command to select elements by selectors.
       * Supports standard data-testid selectors and AG Grid selectors.
       * @example cy.getFromSelectors([TestSelectors.page.Login, TestSelectors.component.Button.root]).click()
       * @example cy.getFromSelectors([TestSelectors.page.Content, ['agGridCell', 'name', '0']]).click()
       */
      getFromSelectors(testSelectors: TestSelectorPath, options?: GetOption): Chainable
      /**
       * Opens a BasicMenu trigger using the shared keyboard-accessible interaction path.
       * @example cy.openBasicMenuTrigger([[TestSelectors.components.MenuSelectors.basic.trigger, 'user-menu']])
       */
      openBasicMenuTrigger(testSelectors: TestSelectorPath, options?: GetOption): Chainable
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
      /**
       * Waits until the auth redirect handoff loader is hidden.
       * The loader may be absent in some flows, which is treated as already ready.
       */
      waitForAuthRedirectHandoff(options?: Partial<Cypress.Timeoutable>): Chainable
    }
  }
}

/**
 * Custom command to select elements from TestSelectors.
 * Handles both standard data-testid selectors and AG Grid selectors.
 */
Cypress.Commands.add('getFromSelectors', (testSelectors: TestSelectorPath, options?: GetOption) => {
  const domPath = TestSelectors.helpers.buildDomPathFromTSPath(testSelectors)
  return cy.get(domPath, options)
})

Cypress.Commands.add(
  'openBasicMenuTrigger',
  (testSelectors: TestSelectorPath, options?: GetOption) => {
    cy.getFromSelectors(testSelectors, options)
      .first()
      .scrollIntoView()
      .should('be.visible')
      .focus()
      .should('have.focus')

    cy.press(Cypress.Keyboard.Keys.ENTER)

    return cy.getFromSelectors(testSelectors, options).should('have.attr', 'aria-expanded', 'true')
  }
)

/**
 * Asserts that the element is effectively disabled via any recognised mechanism:
 * - `disabled` attribute or property
 * - `readonly` attribute or property
 * - `aria-disabled="true"` or `aria-readonly="true"`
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
 * - `aria-disabled="true"` or `aria-readonly="true"`
 * - `data-disabled="true"`
 * - `data-readonly="true"`
 */
Cypress.Commands.add('shouldNotBeDisabled', { prevSubject: 'element' }, subject => {
  return cy.wrap(subject).should($el => {
    expect(
      isElementDisabled($el),
      'expected element not to be disabled (no disabled, readonly, aria-disabled="true", aria-readonly="true", data-disabled="true", or data-readonly="true")'
    ).to.be.false
  })
})

Cypress.Commands.add('waitForAuthRedirectHandoff', (options?: Partial<Cypress.Timeoutable>) => {
  const timeout = options?.timeout ?? AUTH_HANDOFF_TIMEOUT_MS

  return cy.get('body', { log: false }).then($body => {
    if ($body.find(INITIAL_LOADER_SELECTOR).length === 0) {
      return
    }

    return cy.get(INITIAL_LOADER_SELECTOR, { timeout, log: false }).should($loader => {
      const hasHiddenAttribute = $loader.is('[hidden]')
      const hasAriaHidden = $loader.attr('aria-hidden') === 'true'
      const hasInert = $loader.is('[inert]')
      const isNotVisible = !$loader.is(':visible')

      expect(
        hasHiddenAttribute || isNotVisible || (hasAriaHidden && hasInert),
        'expected initial loader handoff to complete before proceeding'
      ).to.be.true
    })
  })
})
