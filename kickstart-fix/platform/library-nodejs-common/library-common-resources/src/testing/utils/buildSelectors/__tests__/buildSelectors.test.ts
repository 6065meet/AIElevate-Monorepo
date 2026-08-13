import { describe, expect, it } from 'vitest'
import { TestSelectors } from '../../..'
import {
  buildCypressSelector,
  buildDomPath,
  buildDomPathFromTSPath,
  buildSelectorsFromTestIdSelectors,
  buildTsPath,
  type TestIdSelector,
  type TsPath
} from '..'

describe('buildSelectors', () => {
  describe('buildSelectorsFromTestIdSelectors', () => {
    it('should build Selector objects', () => {
      const testIdSelectors: TestIdSelector[] = [
        'selector-dont-exist',
        'dialog--container',
        'confirm-dialog--container',
        ['button--container', 'submitNewOrganization']
      ]

      const selectors = buildSelectorsFromTestIdSelectors(testIdSelectors)

      expect(selectors[0]).toEqual({
        testId: 'selector-dont-exist',
        testIdKey: null,
        typescriptSelectorName: null
      })

      expect(selectors[1]).toEqual({
        testId: 'dialog--container',
        testIdKey: null,
        typescriptSelectorName:
          'TestSelectors.components.DialogSelectors.container'
      })

      expect(selectors[2]).toEqual({
        testId: 'confirm-dialog--container',
        testIdKey: null,
        typescriptSelectorName:
          'TestSelectors.components.DialogSelectors.confirmDialog.container'
      })

      expect(selectors[3]).toEqual({
        testId: 'button--container',
        testIdKey: 'submitNewOrganization',
        typescriptSelectorName:
          'TestSelectors.components.ButtonSelectors.container'
      })

      expect(selectors.length).toEqual(4)
    })
  })

  describe('buildDomPath', () => {
    it('should build a DOM path from Selectors', () => {
      const testIdSelectors: TestIdSelector[] = [
        'selector-dont-exist',
        'dialog--container',
        'confirm-dialog--container',
        ['button--container', 'submitNewOrganization']
      ]

      const selectors = buildSelectorsFromTestIdSelectors(testIdSelectors)
      const domPath = buildDomPath(selectors)

      expect(domPath).toBe(
        '[data-testid="selector-dont-exist"] [data-testid="dialog--container"] [data-testid="confirm-dialog--container"] [data-testid="button--container"][data-testid-key="submitNewOrganization"]'
      )
    })
  })

  describe('buildTsPath', () => {
    it('should build a TS path from Selectors', () => {
      const testIdSelectors: TestIdSelector[] = [
        'selector-dont-exist',
        'dialog--container',
        'confirm-dialog--container',
        ['button--container', 'submitNewOrganization']
      ]

      const selectors = buildSelectorsFromTestIdSelectors(testIdSelectors)
      const tsPath = buildTsPath(selectors)

      expect(tsPath).toBe(
        "[TestSelectors.components.DialogSelectors.container, TestSelectors.components.DialogSelectors.confirmDialog.container, [TestSelectors.components.ButtonSelectors.container, 'submitNewOrganization']]"
      )
    })
  })

  describe('buildCypressSelector', () => {
    it('should build a Cypress selector query from Selectors', () => {
      const testIdSelectors: TestIdSelector[] = [
        'selector-dont-exist',
        'dialog--container',
        'confirm-dialog--container',
        ['button--container', 'submitNewOrganization']
      ]

      const selectors = buildSelectorsFromTestIdSelectors(testIdSelectors)
      const cypressSelector = buildCypressSelector(selectors)

      expect(cypressSelector).toBe(
        "cy.getFromSelectors([TestSelectors.components.DialogSelectors.container, TestSelectors.components.DialogSelectors.confirmDialog.container, [TestSelectors.components.ButtonSelectors.container, 'submitNewOrganization']])"
      )
    })
  })

  describe('buildDomPathFromTSPath', () => {
    it('should build a DOM path from a TypeScript path', () => {
      const tsPath: TsPath = [
        TestSelectors.components.DialogSelectors.container,
        TestSelectors.components.DialogSelectors.confirmDialog.container,
        [
          TestSelectors.components.ButtonSelectors.container,
          'submitNewOrganization'
        ]
      ]

      const domPath = buildDomPathFromTSPath(tsPath)

      expect(domPath).toBe(
        '[data-testid="dialog--container"] [data-testid="confirm-dialog--container"] [data-testid="button--container"][data-testid-key="submitNewOrganization"]'
      )
    })
  })
})
