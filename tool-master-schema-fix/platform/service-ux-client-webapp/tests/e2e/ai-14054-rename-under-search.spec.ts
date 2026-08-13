import { expect, type Page, test } from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

// AI-14054: searching for an org via the grid's global search, then renaming it
// to a value that no longer matches the active search, must NOT surface the
// "requested organization could not be found" error after saving.

const FULL_PRODUCTION_SCENARIO = 'full-production'
// This org's description ("End to end test") shares no search tokens with its
// name, so searching the name and then renaming genuinely drops the row from
// the filtered grid — the exact condition that surfaced AI-14054.
const ORG_NAME = 'E2E Test Organization'
const NEW_ORG_NAME = 'Zephyr Renamed ZZZ'
const NOT_FOUND_TEXT =
  'The requested organization could not be found. It may have been deleted or the link is invalid.'

function getDrawer(page: Page) {
  return page.getByRole('dialog', { name: 'Drawer' })
}

test.describe('AI-14054 rename under active global search', () => {
  test.beforeEach(async ({ request }) => {
    await switchScenario(request, FULL_PRODUCTION_SCENARIO)
  })

  test('renaming a searched org and saving does not report it as not found', async ({
    page
  }) => {
    await page.goto('/ehr-connection/2?sort=name&sortOrder=asc')
    await expect(
      page.getByRole('heading', { name: 'EHR Connection' })
    ).toBeVisible()

    // 1. Global search narrows the grid to the single matching org.
    await page.getByRole('searchbox', { name: 'Search' }).fill(ORG_NAME)
    await expect(
      page.getByRole('gridcell', { name: ORG_NAME }).first()
    ).toBeVisible()

    // 2. Open the org's drawer (summary mode).
    await page.getByRole('gridcell', { name: ORG_NAME }).first().click()
    const drawer = getDrawer(page)
    await expect(drawer).toBeVisible()
    await expect(drawer.getByText('Organization Details')).toBeVisible()

    // 3. Edit the Organization Details section.
    await drawer.getByRole('button', { name: 'Edit' }).first().click()

    const nameField = drawer.getByRole('textbox', { name: 'Organization Name' })
    await expect(nameField).toBeVisible()

    // 4. Rename to a value that no longer matches the active search term.
    await nameField.fill(NEW_ORG_NAME)

    // The seeded admins for this org don't resolve to backend accounts, so the
    // required "admins" field renders empty. Pick a real admin to satisfy
    // validation so the save can actually fire.
    const adminsTrigger = drawer.getByRole('button', {
      name: 'Assign or Create Admins'
    })
    await adminsTrigger.click()
    const adminRow = page.locator(
      '[data-testid="basic-picker--gridlistitem"][data-key="carol.white@example.com"]'
    )
    await adminRow.click()
    await expect(adminRow).toHaveAttribute('aria-selected', 'true')
    // Close the picker popover (it dismisses on an outside/underlay click) so it
    // stops covering the Save button.
    await page.mouse.click(350, 450)
    await expect(
      page.locator('[data-testid="basic-picker--gridlist"]')
    ).toHaveCount(0)
    await expect(
      drawer.getByText('Assign or Create Admins is required')
    ).toHaveCount(0)

    // 5. Save.
    await drawer.getByRole('button', { name: 'Save Changes' }).click()

    // 6. The false not-found error must NOT appear, and the drawer must still
    //    show the organization (now under its new name).
    await expect(drawer.getByText(NEW_ORG_NAME).first()).toBeVisible({
      timeout: 15_000
    })
    await expect(page.getByText(NOT_FOUND_TEXT)).toHaveCount(0)
  })
})
