import { TestSelectors } from '@/library-common-resources/testing'
import { isElementDisabled } from './elementstatehelper'

export interface FilterPopoverConfig {
  rootSelector?: string
  triggerSelector: string
  popoverSelector: string
  clearAllButtonTestId?: string
}

export const sharedDataGridFilterPopoverConfig: FilterPopoverConfig = {
  triggerSelector: TestSelectors.components.FilterPopoverSelectors.trigger,
  popoverSelector: TestSelectors.components.FilterPopoverSelectors.popover,
  clearAllButtonTestId: TestSelectors.components.FilterPopoverSelectors.clearAllButton
}

export function getScopedDataGridFilterPopoverConfig(rootSelector: string): FilterPopoverConfig {
  return {
    ...sharedDataGridFilterPopoverConfig,
    rootSelector
  }
}

function getDataTestIdSelector(testId: string) {
  return `[data-testid="${testId}"]`
}

function getTriggerSelector(config: FilterPopoverConfig) {
  const triggerSelector = getDataTestIdSelector(config.triggerSelector)

  return config.rootSelector ? `${config.rootSelector} ${triggerSelector}` : triggerSelector
}

function getPopoverSelector(config: FilterPopoverConfig) {
  return getDataTestIdSelector(config.popoverSelector)
}

function getPopoverChildSelector(config: FilterPopoverConfig, childSelector: string) {
  return `${getPopoverSelector(config)} ${childSelector}`
}

function getPickerDialogSelector() {
  return getDataTestIdSelector(TestSelectors.components.PickerSelectors.dialog)
}

function getPickerFilterButtonSelector(filterKey: string) {
  return `${getDataTestIdSelector(TestSelectors.components.PickerSelectors.button)}[data-testid-key="${filterKey}"]`
}

function getExpandedPickerFilterButtonSelector(config: FilterPopoverConfig, filterKey: string) {
  return getPopoverChildSelector(
    config,
    `${getPickerFilterButtonSelector(filterKey)}[aria-expanded="true"]`
  )
}

function getVisibleElements($body: JQuery<HTMLElement>, selector: string) {
  return $body.find(selector).filter((_index, element) => Cypress.dom.isVisible(element))
}

function hasVisibleElement($body: JQuery<HTMLElement>, selector: string) {
  return getVisibleElements($body, selector).length > 0
}

function clickInsideFilterPopover(config: FilterPopoverConfig) {
  cy.get(
    getPopoverChildSelector(
      config,
      getDataTestIdSelector(TestSelectors.components.FilterPopoverSelectors.content)
    )
  )
    .filter(':visible')
    .first()
    .click('topLeft', { force: true })
}

function clickOutsideFilterPopover(config?: FilterPopoverConfig) {
  if (config?.rootSelector) {
    cy.get(config.rootSelector).filter(':visible').first().click('topLeft', { force: true })
    return
  }

  cy.get('body').click(0, 0, { force: true })
}

function closeVisiblePickerDialog(config?: FilterPopoverConfig) {
  cy.get('body').then($body => {
    if (!hasVisibleElement($body, getPickerDialogSelector())) {
      return
    }

    if (config && hasVisibleElement($body, getPopoverSelector(config))) {
      clickInsideFilterPopover(config)
      return
    }

    clickOutsideFilterPopover(config)
  })

  cy.get('body').then($body => {
    if (hasVisibleElement($body, getPickerDialogSelector())) {
      clickOutsideFilterPopover(config)
    }
  })

  cy.get('body').should($body => {
    const visiblePickerDialog = getVisibleElements($body, getPickerDialogSelector())

    expect(visiblePickerDialog.length).to.eq(0)
  })
}

function getClearAllButtonTestId(config: FilterPopoverConfig) {
  return (
    config.clearAllButtonTestId ?? TestSelectors.components.FilterPopoverSelectors.clearAllButton
  )
}

export function ensureFilterPopoverOpen(config: FilterPopoverConfig) {
  cy.get('body').then($body => {
    const visiblePopover = getVisibleElements($body, getPopoverSelector(config))

    if (visiblePopover.length === 0) {
      cy.get(getTriggerSelector(config)).filter(':visible').first().click()
    }
  })

  cy.get(getPopoverSelector(config)).filter(':visible').first().should('be.visible')
}

export function closeFilterPopover(config?: FilterPopoverConfig) {
  closeVisiblePickerDialog(config)

  if (!config) {
    clickOutsideFilterPopover()
    return
  }

  cy.get('body').then($body => {
    if (hasVisibleElement($body, getPopoverSelector(config))) {
      clickOutsideFilterPopover(config)
    }
  })

  cy.get('body').should($body => {
    const visiblePopover = getVisibleElements($body, getPopoverSelector(config))
    const visiblePickerDialog = getVisibleElements($body, getPickerDialogSelector())

    expect(visiblePopover.length).to.eq(0)
    expect(visiblePickerDialog.length).to.eq(0)
  })
}

function clickPickerFilterButton(config: FilterPopoverConfig, filterKey: string) {
  cy.get(getPopoverChildSelector(config, getPickerFilterButtonSelector(filterKey)))
    .scrollIntoView()
    .filter(':visible')
    .first()
    .should('be.visible')
    .click()
}

export function openPickerFilter(config: FilterPopoverConfig, filterKey: string) {
  ensureFilterPopoverOpen(config)

  cy.get('body').then($body => {
    const isRequestedPickerOpen = hasVisibleElement(
      $body,
      getExpandedPickerFilterButtonSelector(config, filterKey)
    )

    if (isRequestedPickerOpen && hasVisibleElement($body, getPickerDialogSelector())) {
      return
    }

    if (hasVisibleElement($body, getPickerDialogSelector())) {
      closeVisiblePickerDialog(config)
      ensureFilterPopoverOpen(config)
    }

    clickPickerFilterButton(config, filterKey)
  })

  cy.getFromSelectors([
    TestSelectors.components.PickerSelectors.dialog,
    TestSelectors.components.PickerSelectors.options
  ]).should('be.visible')
}

export function openSelectFilter(config: FilterPopoverConfig, filterKey: string) {
  ensureFilterPopoverOpen(config)
  cy.get(
    getPopoverChildSelector(
      config,
      `${getDataTestIdSelector(TestSelectors.components.SelectSelectors.trigger)}[data-testid-key="${filterKey}"]`
    )
  )
    .filter(':visible')
    .first()
    .should('be.visible')
    .click()
}

export function openSelectFilterAfterScroll(config: FilterPopoverConfig, filterKey: string) {
  ensureFilterPopoverOpen(config)
  cy.get(
    getPopoverChildSelector(
      config,
      `${getDataTestIdSelector(TestSelectors.components.SelectSelectors.trigger)}[data-testid-key="${filterKey}"]`
    )
  )
    .scrollIntoView()
    .filter(':visible')
    .first()
    .should('be.visible')
    .click()
}

export function clearAllFiltersIfEnabled(config: FilterPopoverConfig) {
  ensureFilterPopoverOpen(config)
  cy.get('body').then($body => {
    const clearAllButton = $body
      .find(getPopoverChildSelector(config, getDataTestIdSelector(getClearAllButtonTestId(config))))
      .filter((_index, element) => Cypress.dom.isVisible(element))
    const isDisabled = isElementDisabled(clearAllButton)

    if (clearAllButton.length > 0 && !isDisabled) {
      cy.wrap(clearAllButton).click()
      closeFilterPopover(config)
      return
    }

    closeFilterPopover(config)
  })
}
