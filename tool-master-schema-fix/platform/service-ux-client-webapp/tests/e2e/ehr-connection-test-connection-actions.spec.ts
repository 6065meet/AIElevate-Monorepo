import { expect, type Page, test } from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

/**
 * Covers the vendor-driven visibility of the test-connection row actions and the
 * missing-connection toast they raise.
 *
 * The actions used to be keyed off the presence of the connection record, which meant an
 * organization that had lost the connection it needs offered no way to find that out - the
 * action simply disappeared. They are now keyed off the vendor's required connection types, so
 * the action stays put and reports the missing connection instead.
 */

const SCENARIO = 'ehr-connection-missing-connection-actions'
const ROUTE = '/ehr-connection/2'

const ORGANIZATIONS = {
  nextgenComplete: 'Org MCA NextGen Complete',
  nextgenMissingSql: 'Org MCA NextGen Missing SQL',
  nextgenMissingSmb: 'Org MCA NextGen Missing SMB',
  athenaComplete: 'Org MCA Athena Complete',
  athenaMissingApi: 'Org MCA Athena Missing API'
} as const

const ACTION_LABELS = {
  testDatabaseConnection: 'Test Database Connection',
  testFileShareConnection: 'Test File Share Connection',
  testApiConnection: 'Test API Connection'
} as const

const TOAST_KEYS = {
  databaseMissing: 'ehr-database-connection-test-missing',
  apiMissing: 'ehr-api-connection-test-missing',
  apiSuccess: 'ehr-api-connection-test-success'
} as const

function toast(page: Page, key: string) {
  return page.locator(`[data-testid-key="${key}"]`).first()
}

/**
 * AG Grid splits a row across pinned and center containers, so the name and the actions cell
 * live in different DOM subtrees; find the row by name, then act on the pinned-right sibling
 * that shares its row-index.
 */
async function openRowActions(page: Page, organizationName: string) {
  const row = page.locator('.ag-row').filter({ hasText: organizationName })
  await expect(row.first()).toBeVisible()

  const rowIndex = await row.first().getAttribute('row-index')
  if (!rowIndex) {
    throw new Error(
      `Expected grid row for ${organizationName} to have row-index`
    )
  }

  await page
    .locator(`.ag-pinned-right-cols-container .ag-row[row-index="${rowIndex}"]`)
    .getByRole('button', { name: 'Actions' })
    .click()

  await expect(page.getByRole('menuitem').first()).toBeVisible()
}

async function getRowActionLabels(
  page: Page,
  organizationName: string
): Promise<string[]> {
  await openRowActions(page, organizationName)
  const labels = await page.getByRole('menuitem').allInnerTexts()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menuitem')).toHaveCount(0)
  return labels
}

test.describe('EHR connection test-connection row actions', () => {
  test.beforeEach(async ({ page, request }) => {
    await switchScenario(request, SCENARIO)
    await page.goto(ROUTE)
    await expect(
      page.getByRole('heading', { name: 'EHR Connection' })
    ).toBeVisible()
    await expect(page.locator('.ag-row').first()).toBeVisible()
  })

  test('shows the test actions a vendor requires, whether or not the connection exists', async ({
    page
  }) => {
    // NextGen requires SQL + SMB: both actions show even when a connection record is gone.
    for (const organizationName of [
      ORGANIZATIONS.nextgenComplete,
      ORGANIZATIONS.nextgenMissingSql,
      ORGANIZATIONS.nextgenMissingSmb
    ]) {
      const labels = await getRowActionLabels(page, organizationName)
      expect(labels).toContain(ACTION_LABELS.testDatabaseConnection)
      expect(labels).toContain(ACTION_LABELS.testFileShareConnection)
      expect(labels).not.toContain(ACTION_LABELS.testApiConnection)
    }

    // Athena requires only the API connection.
    for (const organizationName of [
      ORGANIZATIONS.athenaComplete,
      ORGANIZATIONS.athenaMissingApi
    ]) {
      const labels = await getRowActionLabels(page, organizationName)
      expect(labels).toContain(ACTION_LABELS.testApiConnection)
      expect(labels).not.toContain(ACTION_LABELS.testDatabaseConnection)
      expect(labels).not.toContain(ACTION_LABELS.testFileShareConnection)
    }
  })

  test('reports a missing API connection instead of attempting the test', async ({
    page
  }) => {
    await openRowActions(page, ORGANIZATIONS.athenaMissingApi)
    await page
      .getByRole('menuitem', { name: ACTION_LABELS.testApiConnection })
      .click()

    const missingToast = toast(page, TOAST_KEYS.apiMissing)
    await expect(missingToast).toBeVisible()
    await expect(missingToast).toContainText('No API Connection Found')
    await expect(
      page.getByText(ORGANIZATIONS.athenaMissingApi).last()
    ).toBeVisible()
  })

  test('reports a missing database connection instead of attempting the test', async ({
    page
  }) => {
    await openRowActions(page, ORGANIZATIONS.nextgenMissingSql)
    await page
      .getByRole('menuitem', { name: ACTION_LABELS.testDatabaseConnection })
      .click()

    const missingToast = toast(page, TOAST_KEYS.databaseMissing)
    await expect(missingToast).toBeVisible()
    await expect(missingToast).toContainText('No Database Connection Found')
  })

  test('still runs the real test when the required connection exists', async ({
    page
  }) => {
    await openRowActions(page, ORGANIZATIONS.athenaComplete)
    await page
      .getByRole('menuitem', { name: ACTION_LABELS.testApiConnection })
      .click()

    await expect(toast(page, TOAST_KEYS.apiSuccess)).toBeVisible()
    await expect(toast(page, TOAST_KEYS.apiMissing)).toHaveCount(0)
  })
})
