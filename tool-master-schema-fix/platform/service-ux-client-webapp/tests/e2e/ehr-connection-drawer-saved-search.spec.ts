import { expect, type Page, test } from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

const FULL_PRODUCTION_SCENARIO = 'full-production'
const FILTERED_ROUTE =
  '/ehr-connection/2?sort=name&sortOrder=asc&names=%5B%22Dev+Organization%22%5D'
const CLEARED_ROUTE = /\/ehr-connection\/2\?sort=name&sortOrder=asc$/
const FILTER_POPOVER_TRIGGER_TEST_ID = 'filter-popover--trigger'
const CLEAR_ALL_FILTERS_TEST_ID = 'filter-popover--clear-all-button'

function getOrganizationCell(page: Page) {
  return page.getByRole('gridcell', { name: 'Dev Organization' }).first()
}

function getFilterPopoverTrigger(page: Page) {
  return page.getByTestId(FILTER_POPOVER_TRIGGER_TEST_ID)
}

function getClearAllFiltersButton(page: Page) {
  return page.getByTestId(CLEAR_ALL_FILTERS_TEST_ID)
}

function getDrawer(page: Page) {
  return page.getByRole('dialog', { name: 'Drawer' })
}

async function gotoFilteredEhrConnection(page: Page): Promise<void> {
  await page.goto(FILTERED_ROUTE)

  await expect(
    page.getByRole('heading', { name: 'EHR Connection' })
  ).toBeVisible()
  await expect(getFilterPopoverTrigger(page)).toBeVisible()
  await expect(page.getByText('1 result')).toBeVisible()
}

/** Clear-all lives inside the filter popover, so it has to be opened first. */
async function clearAllFilters(
  page: Page,
  options: { noWaitAfter?: boolean } = {}
): Promise<void> {
  await getFilterPopoverTrigger(page).click()
  await expect(getClearAllFiltersButton(page)).toBeVisible()
  await getClearAllFiltersButton(page).click(options)
}

/**
 * Dismisses the filter popover.
 *
 * The popover is modal — its underlay covers the page and swallows the click that dismisses it,
 * so the click has to be forced past Playwright's actionability check (which sees the underlay
 * intercepting) and cannot target anything that needs to react to it. Escape does not close it.
 */
async function closeFilterPopover(page: Page): Promise<void> {
  await page.getByRole('heading', { name: 'EHR Connection' }).click({
    force: true
  })
  await expect(getClearAllFiltersButton(page)).toBeHidden()
}

/**
 * Clicks the organization row to open the drawer while the filter popover is still open.
 *
 * The first click is swallowed by the modal underlay (dismissing the popover) and the second
 * reaches the grid. Neither waits for the page to settle, so the drawer opens as soon as the UI
 * allows after clearing.
 */
async function dismissPopoverAndOpenDrawer(page: Page): Promise<void> {
  const cell = getOrganizationCell(page)
  await cell.click({ force: true, noWaitAfter: true })
  await cell.click({ noWaitAfter: true })
}

function getSavedSearch(page: Page): Record<string, unknown> | null {
  const url = new URL(page.url())
  const savedSearch = url.searchParams.get('savedSearch')

  if (!savedSearch) {
    return null
  }

  return JSON.parse(decodeURIComponent(savedSearch))
}

async function expectSavedSearchToMatchClearedFilters(
  page: Page
): Promise<void> {
  await expect(getDrawer(page)).toBeVisible()
  await expect
    .poll(() => Boolean(new URL(page.url()).searchParams.get('savedSearch')))
    .toBe(true)

  const savedSearch = getSavedSearch(page)

  if (!savedSearch) {
    throw new Error('Expected drawer URL to include a savedSearch parameter')
  }

  expect(savedSearch).toEqual({
    sort: 'name',
    sortOrder: 'asc'
  })

  expect(page.url()).not.toContain('%22names%22')
}

async function closeDrawerAndReturnToClearedRoute(page: Page): Promise<void> {
  await getDrawer(page).getByRole('button', { name: 'Close' }).click()

  const discardButton = page.getByRole('button', { name: 'Discard Changes' })
  await discardButton
    .waitFor({ state: 'visible', timeout: 2_000 })
    .then(() => discardButton.click())
    .catch(() => undefined)

  await expect(page).toHaveURL(CLEARED_ROUTE)
}

test.describe('EHR Connection drawer savedSearch regression', () => {
  test.beforeEach(async ({ request }) => {
    await switchScenario(request, FULL_PRODUCTION_SCENARIO)
  })

  test('does not restore cleared filters when the URL is already clean before opening the drawer', async ({
    page
  }) => {
    await gotoFilteredEhrConnection(page)

    await clearAllFilters(page)
    await closeFilterPopover(page)
    await expect(page).toHaveURL(CLEARED_ROUTE)
    await expect(page.getByText('2 total connections')).toBeVisible()

    await getOrganizationCell(page).click()

    await expectSavedSearchToMatchClearedFilters(page)
    await closeDrawerAndReturnToClearedRoute(page)
  })

  test('does not restore cleared filters when clear-all and drawer open happen back-to-back', async ({
    page
  }) => {
    await gotoFilteredEhrConnection(page)

    // The URL still carries the filter at the moment clear-all fires; the route search catches
    // up a tick later. Opening the drawer with no settling in between is the tightest sequence
    // the UI now permits — clear-all moved inside a modal popover, so the sub-tick window the
    // original version of this test targeted is no longer reachable by clicking.
    await clearAllFilters(page, { noWaitAfter: true })
    expect(page.url()).toContain('names=')

    await dismissPopoverAndOpenDrawer(page)

    await expectSavedSearchToMatchClearedFilters(page)
    await closeDrawerAndReturnToClearedRoute(page)
  })
})
