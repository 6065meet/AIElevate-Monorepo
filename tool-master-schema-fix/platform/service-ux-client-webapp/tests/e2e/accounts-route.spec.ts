import { readFile } from 'node:fs/promises'
import {
  type APIRequestContext,
  expect,
  type Page,
  test
} from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

const ACCOUNTS_SCENARIO = 'accounts-e2e'
const ACCOUNTS_ROUTE = '/config/accounts'
const DEFAULT_FAKE_API_BASE_URL = 'http://127.0.0.1:3130'
const CSV_EXPORT_ITEM_KEY = 'export-menu-item-csv'

const accountsSelectors = {
  addUserButton: 'accounts-route--add-user-button',
  universalMenu: 'accounts-route--universal-menu',
  exportButton: 'accounts-route--export-button',
  bulkActions: {
    selectedCountLabel: 'accounts-route--selected-count-label',
    actionsMenu: 'accounts-route--actions-menu',
    items: {
      edit: 'edit',
      export: 'export',
      delete: 'delete'
    }
  },
  dataTable: {
    container: 'accounts-route--data-table',
    rowActionsMenu: {
      items: {
        edit: 'edit',
        delete: 'delete'
      }
    }
  },
  userModal: {
    container: 'accounts-route--user-modal',
    emailInput: 'accounts-route--user-modal-email-input',
    roleSelect: 'accounts-route--user-modal-role-select',
    statusToggle: 'accounts-route--user-modal-status-toggle'
  }
}

const designSystemSelectors = {
  dataGridContainer: 'data-grid--container',
  dialogContainer: 'dialog--container',
  textFieldInput: 'textfield--input',
  basicMenuTrigger: 'basic-menu--trigger',
  menuItem: 'menu--item',
  confirmButton: 'confirm-dialog--confirm-button'
}

const accountEmails = {
  alpha: 'alpha.sort@example.com',
  beta: 'beta.filter@example.com',
  edit: 'crud.edit@example.com',
  singleDelete: 'single.really.allow.delete@example.com',
  bulkEditOne: 'bulk.edit.one@example.com',
  bulkEditTwo: 'bulk.edit.two@example.com',
  bulkDeleteOne: 'bulk.delete.one@example.com',
  bulkDeleteTwo: 'bulk.delete.two@example.com',
  selectedExport: 'export.selected@example.com',
  zeta: 'zeta.sort@example.com'
}

// Every account in the accounts-e2e scenario. Used by the "select all" export
// test to assert that every row reaches the CSV.
const allAccountEmails = [
  'john.doe@example.com',
  'alpha.sort@example.com',
  'beta.filter@example.com',
  'gamma.persist@example.com',
  'crud.edit@example.com',
  'single.really.allow.delete@example.com',
  'bulk.edit.one@example.com',
  'bulk.edit.two@example.com',
  'bulk.delete.one@example.com',
  'bulk.delete.two@example.com',
  'export.selected@example.com',
  'zeta.sort@example.com'
]

const roleOptionNames: Record<string, string> = {
  role_admin: 'Administrator',
  role_contributor: 'Contributor',
  role_viewer: 'Viewer',
  role_no_access: 'No Access',
  role_internal: 'Internal'
}

const statusOptionNames: Record<string, string> = {
  enabled: 'Enabled',
  disabled: 'Disabled'
}

function byTestIdAndKey(testId: string, testIdKey: string): string {
  return `[data-testid="${testId}"][data-testid-key="${testIdKey}"]`
}

function byTestIdKey(testIdKey: string): string {
  return `[data-testid-key="${testIdKey}"]`
}

function grid(page: Page) {
  return page.locator(
    byTestIdAndKey(
      designSystemSelectors.dataGridContainer,
      accountsSelectors.dataTable.container
    )
  )
}

function userModal(page: Page) {
  return page.locator(
    byTestIdAndKey(
      designSystemSelectors.dialogContainer,
      accountsSelectors.userModal.container
    )
  )
}

function gridRow(page: Page, email: string) {
  return grid(page).locator('.ag-row').filter({ hasText: email }).first()
}

function gridRows(page: Page, email: string) {
  return grid(page).locator('.ag-row').filter({ hasText: email })
}

function gridCell(page: Page, email: string, columnId: string) {
  return gridRow(page, email).locator(`[col-id="${columnId}"]`).first()
}

function gridColumnHeader(page: Page, columnId: string) {
  return grid(page).locator(`.ag-header-cell[col-id="${columnId}"]`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getUrlArrayParam(page: Page, key: string): unknown {
  const rawValue = new URL(page.url()).searchParams.get(key)

  if (!rawValue) {
    return null
  }

  try {
    return JSON.parse(rawValue)
  } catch {
    return null
  }
}

function getFakeApiBaseUrl(): string {
  return process.env.PLAYWRIGHT_FAKE_API_BASE_URL || DEFAULT_FAKE_API_BASE_URL
}

async function gotoAccounts(page: Page): Promise<void> {
  await page.goto(ACCOUNTS_ROUTE)
  await expect(page.getByRole('heading', { name: 'Accounts' })).toBeVisible()
  await expect(grid(page)).toBeVisible()
  await expect(gridRow(page, accountEmails.alpha)).toBeVisible()
}

async function getFakeUser(
  request: APIRequestContext,
  email: string
): Promise<Record<string, unknown> | null> {
  const response = await request.get(
    `${getFakeApiBaseUrl()}/users/${encodeURIComponent(email)}`
  )

  if (response.status() === 404) {
    return null
  }

  expect(response.ok()).toBe(true)

  const body = await response.json()

  if (!isRecord(body) || !isRecord(body.user)) {
    throw new Error(`Expected fake API to return a user for ${email}`)
  }

  return body.user
}

async function expectFakeUserField(
  request: APIRequestContext,
  email: string,
  field: string,
  expectedValue: unknown
): Promise<void> {
  await expect
    .poll(async () => {
      const user = await getFakeUser(request, email)
      return user?.[field]
    })
    .toEqual(expectedValue)
}

async function expectFakeUserDeleted(
  request: APIRequestContext,
  email: string
): Promise<void> {
  await expect
    .poll(async () => {
      const user = await getFakeUser(request, email)
      return user === null
    })
    .toBe(true)
}

async function openRowActions(page: Page, email: string): Promise<void> {
  const row = gridRow(page, email)
  await expect(row).toBeVisible()

  const rowIndex = await row.getAttribute('row-index')

  if (!rowIndex) {
    throw new Error(`Expected Accounts grid row for ${email} to have row-index`)
  }

  await grid(page)
    .locator(`.ag-pinned-right-cols-container .ag-row[row-index="${rowIndex}"]`)
    .getByRole('button', { name: 'Actions' })
    .click()
}

async function clickMenuItem(page: Page, key: string): Promise<void> {
  const item = page.locator(byTestIdAndKey(designSystemSelectors.menuItem, key))
  await expect(item).toBeVisible()
  await item.click()
}

async function fillModalFields(
  page: Page,
  options: {
    email?: string
    role?: string
    status?: string
  }
): Promise<void> {
  if (options.email) {
    await userModal(page)
      .getByRole('textbox', { name: 'Email' })
      .fill(options.email)
  }

  if (options.role) {
    await userModal(page).getByRole('button', { name: /Role/ }).click()
    await page
      .getByRole('option', { name: roleOptionNames[options.role] })
      .click()
  }

  if (options.status) {
    await userModal(page)
      .getByRole('button', { name: /Status/ })
      .click()
    await page
      .getByRole('option', { name: statusOptionNames[options.status] })
      .click()
  }
}

async function submitModal(page: Page, buttonName: string): Promise<void> {
  await userModal(page).getByRole('button', { name: buttonName }).click()
  await expect(userModal(page)).toBeHidden()
}

async function confirmDelete(page: Page): Promise<void> {
  await page.getByTestId(designSystemSelectors.confirmButton).click()
}

async function selectRows(page: Page, emails: string[]): Promise<void> {
  for (const email of emails) {
    const row = gridRow(page, email)
    await expect(row).toBeVisible()
    await row.getByRole('checkbox').click()
  }

  await expect(
    page.getByText(`${emails.length} selected`, { exact: true })
  ).toBeVisible()
}

async function selectAllRows(page: Page, expectedCount: number): Promise<void> {
  await grid(page)
    .locator('.ag-header-select-all')
    .getByRole('checkbox')
    .click()

  await expect(
    page.getByText(`${expectedCount} selected`, { exact: true })
  ).toBeVisible()
}

async function openBulkActionsMenu(page: Page): Promise<void> {
  await page.locator('button').filter({ hasText: 'Actions' }).click()
}

async function triggerBulkMenuItem(page: Page, itemKey: string): Promise<void> {
  await openBulkActionsMenu(page)
  await clickMenuItem(page, itemKey)
}

async function downloadCsv(
  page: Page,
  triggerDownload: () => Promise<void>
): Promise<string> {
  const downloadPromise = page.waitForEvent('download')
  await triggerDownload()
  const download = await downloadPromise
  const downloadPath = await download.path()

  if (!downloadPath) {
    throw new Error('Expected Playwright to provide a downloaded CSV path')
  }

  return await readFile(downloadPath, 'utf8')
}

async function triggerHeaderCsvExport(page: Page): Promise<void> {
  await page
    .locator(
      byTestIdAndKey(
        designSystemSelectors.basicMenuTrigger,
        accountsSelectors.universalMenu
      )
    )
    .click()

  const exportItem = page.locator(
    byTestIdAndKey(
      designSystemSelectors.menuItem,
      accountsSelectors.exportButton
    )
  )
  await expect(exportItem).toBeVisible()
  await exportItem.hover()
  await exportItem.click()
  await clickMenuItem(page, CSV_EXPORT_ITEM_KEY)
}

async function triggerSelectedCsvExport(page: Page): Promise<void> {
  await triggerBulkMenuItem(page, accountsSelectors.bulkActions.items.export)
}

async function getVisibleColumnTexts(
  page: Page,
  columnId: string
): Promise<string[]> {
  const cellTexts = await grid(page)
    .locator(`.ag-center-cols-container [col-id="${columnId}"]`)
    .allTextContents()

  return cellTexts
    .map(cellText => cellText.trim())
    .filter(cellText => cellText.length > 0)
}

test.describe('Accounts route fake-mode e2e', () => {
  test.beforeEach(async ({ request }) => {
    await switchScenario(request, ACCOUNTS_SCENARIO)
  })

  test('supports create, edit, and single delete operations', async ({
    page,
    request
  }) => {
    const createdEmail = 'created.account@example.com'

    await gotoAccounts(page)

    await page.getByRole('button', { name: 'Add User' }).click()
    await expect(userModal(page)).toBeVisible()
    await fillModalFields(page, {
      email: createdEmail,
      role: 'role_contributor',
      status: 'disabled'
    })
    await submitModal(page, 'Add User')

    await expectFakeUserField(request, createdEmail, 'roles', [
      'role_contributor'
    ])
    await expectFakeUserField(request, createdEmail, 'active', false)
    await expect(gridRow(page, createdEmail)).toBeVisible()

    await openRowActions(page, accountEmails.edit)
    await clickMenuItem(
      page,
      accountsSelectors.dataTable.rowActionsMenu.items.edit
    )
    await expect(userModal(page)).toBeVisible()
    await fillModalFields(page, {
      role: 'role_contributor',
      status: 'disabled'
    })
    await submitModal(page, 'Save Changes')

    await expectFakeUserField(request, accountEmails.edit, 'roles', [
      'role_contributor'
    ])
    await expectFakeUserField(request, accountEmails.edit, 'active', false)
    await expect(gridCell(page, accountEmails.edit, 'role')).toContainText(
      'Contributor'
    )

    await openRowActions(page, accountEmails.singleDelete)
    await clickMenuItem(
      page,
      accountsSelectors.dataTable.rowActionsMenu.items.delete
    )
    await confirmDelete(page)

    await expectFakeUserDeleted(request, accountEmails.singleDelete)
    await expect(gridRows(page, accountEmails.singleDelete)).toHaveCount(0)
  })

  test('supports bulk edit, bulk delete, and selected CSV export', async ({
    page,
    request
  }) => {
    await gotoAccounts(page)

    await selectRows(page, [
      accountEmails.selectedExport,
      accountEmails.bulkEditOne
    ])
    const selectedCsv = await downloadCsv(page, () =>
      triggerSelectedCsvExport(page)
    )

    expect(selectedCsv).toContain(accountEmails.selectedExport)
    expect(selectedCsv).toContain(accountEmails.bulkEditOne)
    expect(selectedCsv).not.toContain(accountEmails.alpha)
    expect(selectedCsv).not.toContain('Actions')

    await triggerBulkMenuItem(page, accountsSelectors.bulkActions.items.edit)
    await expect(userModal(page)).toBeVisible()
    await fillModalFields(page, {
      role: 'role_admin',
      status: 'disabled'
    })
    await submitModal(page, 'Save Changes')

    for (const email of [
      accountEmails.selectedExport,
      accountEmails.bulkEditOne
    ]) {
      await expectFakeUserField(request, email, 'roles', ['role_admin'])
      await expectFakeUserField(request, email, 'active', false)
      await expect(gridCell(page, email, 'role')).toContainText('Administrator')
    }

    await selectRows(page, [
      accountEmails.bulkDeleteOne,
      accountEmails.bulkDeleteTwo
    ])
    await triggerBulkMenuItem(page, accountsSelectors.bulkActions.items.delete)
    await confirmDelete(page)

    for (const email of [
      accountEmails.bulkDeleteOne,
      accountEmails.bulkDeleteTwo
    ]) {
      await expectFakeUserDeleted(request, email)
      await expect(gridRows(page, email)).toHaveCount(0)
    }
  })

  test('supports search, filters, sorting, and URL persistence', async ({
    page
  }) => {
    await gotoAccounts(page)

    await grid(page)
      .getByRole('searchbox', { name: 'Search' })
      .fill('Alpha Sort')
    await expect(gridRow(page, accountEmails.alpha)).toBeVisible()
    await expect(gridRows(page, accountEmails.beta)).toHaveCount(0)

    await grid(page).getByRole('searchbox', { name: 'Search' }).fill('')
    await expect(gridRow(page, accountEmails.beta)).toBeVisible()

    await gridColumnHeader(page, 'name').click()

    await expect
      .poll(() => new URL(page.url()).searchParams.get('sort'))
      .toBe('name')
    await expect
      .poll(() => new URL(page.url()).searchParams.get('sortOrder'))
      .toBe('asc')

    await page.goto(
      `${ACCOUNTS_ROUTE}?sort=name&sortOrder=asc&statuses=%5B%22false%22%5D`
    )
    await expect(page.getByRole('heading', { name: 'Accounts' })).toBeVisible()

    await expect
      .poll(() => getUrlArrayParam(page, 'statuses'))
      .toEqual(['false'])
    await expect
      .poll(async () => getVisibleColumnTexts(page, 'name'))
      .toEqual(['Beta Filter', 'Zeta Sort'])

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Accounts' })).toBeVisible()
    await expect
      .poll(() => getUrlArrayParam(page, 'statuses'))
      .toEqual(['false'])
    await expect
      .poll(() => new URL(page.url()).searchParams.get('sort'))
      .toBe('name')
    await expect
      .poll(async () => getVisibleColumnTexts(page, 'name'))
      .toEqual(['Beta Filter', 'Zeta Sort'])
  })

  test('persists column preferences and exports the full table CSV', async ({
    page
  }) => {
    await gotoAccounts(page)

    const fullCsv = await downloadCsv(page, () => triggerHeaderCsvExport(page))

    expect(fullCsv).toContain('Email')
    expect(fullCsv).toContain('Name')
    expect(fullCsv).toContain(accountEmails.alpha)
    expect(fullCsv).toContain(accountEmails.bulkDeleteTwo)
    expect(fullCsv).not.toContain('Actions')

    await expect(gridColumnHeader(page, 'name')).toBeVisible()
    await page.getByRole('tab', { name: 'Columns' }).click()

    const nameColumnToggle = page
      .locator('.ag-column-select-column')
      .filter({ hasText: 'Name' })
      .first()
    await expect(nameColumnToggle).toBeVisible()

    const columnPreferenceSave = page.waitForResponse(response => {
      return (
        response.request().method() === 'PUT' &&
        response
          .url()
          .includes('/user_preferences/grid-filter-state-accounts') &&
        response.ok()
      )
    })

    await nameColumnToggle.locator('.ag-checkbox-input-wrapper').click()

    await expect(gridColumnHeader(page, 'name')).toHaveCount(0)
    await columnPreferenceSave

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Accounts' })).toBeVisible()
    await expect(gridRow(page, accountEmails.alpha)).toBeVisible()
    await expect(gridColumnHeader(page, 'name')).toHaveCount(0)
  })

  test('exports the right rows for individual and "select all" selection', async ({
    page
  }) => {
    await gotoAccounts(page)

    // Individual selection exports only the chosen rows.
    await selectRows(page, [accountEmails.selectedExport, accountEmails.zeta])
    const individualCsv = await downloadCsv(page, () =>
      triggerSelectedCsvExport(page)
    )

    expect(individualCsv).toContain(accountEmails.selectedExport)
    expect(individualCsv).toContain(accountEmails.zeta)
    expect(individualCsv).not.toContain(accountEmails.alpha)
    expect(individualCsv).not.toContain('Actions')

    // Reset the grid (and its selection) before exercising "select all".
    await gotoAccounts(page)

    // "Select all" must export every account. Regression for AI-14221: the
    // server-side row model empties AG Grid's selected-nodes map on select-all,
    // which previously made the export produce a header-only CSV.
    await selectAllRows(page, allAccountEmails.length)
    const selectAllCsv = await downloadCsv(page, () =>
      triggerSelectedCsvExport(page)
    )

    for (const email of allAccountEmails) {
      expect(selectAllCsv).toContain(email)
    }
    expect(selectAllCsv).not.toContain('Actions')
  })
})
