import { expect, type Page, type Response, test } from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

/**
 * Front-end-only e2e coverage for AI-13734: the global `organizationIds` URL search param.
 * Runs against the fake API `full-production` scenario, which ships exactly two organizations.
 */

const SCENARIO = 'full-production'

const ORG_E2E = {
  id: 'krh75ZgBfcs7EKh5Bnhv',
  name: 'E2E Test Organization'
}
const ORG_DEV = {
  id: 'ZkRjzpgBH08jQQ4I4Jz3',
  name: 'Dev Organization'
}

const PARAM = 'organizationIds'

const pickerSelectors = {
  wrapper: 'organization-picker--wrapper',
  trigger: 'basic-picker--button'
}

function picker(page: Page) {
  return page.getByTestId(pickerSelectors.wrapper)
}

/**
 * The picker's trigger button — the only element whose text reflects the current selection.
 *
 * Assert selection against this, never the wrapper: the wrapper also holds an off-screen
 * measurement ruler that renders EVERY candidate label (each org name, the show-all summary) so
 * the trigger can reserve a fixed width. Playwright's toContainText reads textContent, which
 * includes that hidden ruler, so a wrapper-scoped `toContainText(orgName)` passes no matter what
 * is selected and its negation can never pass.
 */
function pickerTrigger(page: Page) {
  return picker(page).getByTestId(pickerSelectors.trigger)
}

function orgIdsParam(page: Page): string | null {
  return new URL(page.url()).searchParams.get(PARAM)
}

async function expectPickerLoaded(page: Page): Promise<void> {
  await expect(picker(page)).toBeVisible()
}

/** True when the response is a Claim Flow v1 claims-list request (`POST /claims`). */
function isV1ClaimsResponse(response: Response): boolean {
  const request = response.request()
  if (request.method() !== 'POST') return false
  return new URL(response.url()).pathname.endsWith('/claims')
}

/** The `organizationIds` the v1 claims request carried (the global picker selection). */
function requestOrgIds(response: Response): unknown {
  try {
    return response.request().postDataJSON()?.organizationIds
  } catch {
    return undefined
  }
}

type ClaimsBody = { docs?: Array<{ organization_id?: string }> }

/**
 * Collects the bodies of v1 claims responses whose request matched `requestPredicate`
 * (by the `organizationIds` it carried). The v1 list cancels superseded in-flight queries,
 * so some response bodies are evicted — those are skipped; the response that renders the
 * grid is captured. Returns the collected bodies plus a `stop()` to detach the listener.
 */
function collectClaimsResponses(
  page: Page,
  requestPredicate: (ids: unknown) => boolean
): { bodies: ClaimsBody[]; stop: () => void } {
  const bodies: ClaimsBody[] = []

  const handler = async (response: Response) => {
    if (!isV1ClaimsResponse(response)) return
    if (!requestPredicate(requestOrgIds(response))) return

    try {
      bodies.push(await response.json())
    } catch {
      // A superseded/cancelled request's body may be evicted — ignore it.
    }
  }

  page.on('response', handler)

  return { bodies, stop: () => page.off('response', handler) }
}

/** Distinct `organization_id`s across all collected claim documents. */
function collectedOrgIds(bodies: ClaimsBody[]): Set<string> {
  return new Set(
    bodies
      .flatMap(body => body.docs ?? [])
      .map(doc => doc.organization_id)
      .filter((id): id is string => Boolean(id))
  )
}

/** Predicate: the request filtered by exactly the given organization. */
function filteredBy(orgId: string) {
  return (ids: unknown): boolean => Array.isArray(ids) && ids.includes(orgId)
}

/** Predicate: the request applied no org filter ("all organizations"). */
function noOrgFilter(ids: unknown): boolean {
  return !Array.isArray(ids) || ids.length === 0
}

/** True when the response is a Claim Flow v2 claims-list request (`GET /beta/claims`). */
function isV2ClaimsResponse(response: Response): boolean {
  const request = response.request()
  if (request.method() !== 'GET') return false
  return new URL(response.url()).pathname.endsWith('/beta/claims')
}

/** The `organizationIds` a v2 list request carried (a single comma-joined query param). */
function v2RequestOrgIds(response: Response): string[] {
  const raw = new URL(response.url()).searchParams.get('organizationIds')
  return raw ? raw.split(',').filter(Boolean) : []
}

type V2ClaimsBody = { data?: Array<{ organization_id?: string }> }

/**
 * Collects the bodies of v2 claims responses whose request carried org ids matching
 * `requestPredicate`. Mirrors {@link collectClaimsResponses} for the v2 GET endpoint.
 */
function collectV2ClaimsResponses(
  page: Page,
  requestPredicate: (ids: string[]) => boolean
): { bodies: V2ClaimsBody[]; stop: () => void } {
  const bodies: V2ClaimsBody[] = []

  const handler = async (response: Response) => {
    if (!isV2ClaimsResponse(response)) return
    if (!requestPredicate(v2RequestOrgIds(response))) return

    try {
      bodies.push(await response.json())
    } catch {
      // A superseded/cancelled request's body may be evicted — ignore it.
    }
  }

  page.on('response', handler)

  return { bodies, stop: () => page.off('response', handler) }
}

/** Distinct `organization_id`s across all collected v2 claim rows. */
function collectedV2OrgIds(bodies: V2ClaimsBody[]): Set<string> {
  return new Set(
    bodies
      .flatMap(body => body.data ?? [])
      .map(row => row.organization_id)
      .filter((id): id is string => Boolean(id))
  )
}

test.describe('Global organizationIds URL param (fake-mode)', () => {
  test.beforeEach(async ({ request }) => {
    await switchScenario(request, SCENARIO)
  })

  test('a URL organizationIds list pre-selects that organization and stays in the URL', async ({
    page
  }) => {
    await page.goto(`/dashboard?${PARAM}=${ORG_E2E.id}`)

    await expectPickerLoaded(page)

    // URL precedence: the picker reflects the URL selection (not "all").
    await expect(pickerTrigger(page)).toContainText(ORG_E2E.name)

    // The param is the shareable contract — it is NOT stripped on load.
    await expect.poll(() => orgIdsParam(page)).toBe(ORG_E2E.id)
  })

  test('an empty organizationIds value selects all organizations and stays in the URL', async ({
    page
  }) => {
    await page.goto(`/dashboard?${PARAM}=`)

    await expectPickerLoaded(page)

    // "All" state: the picker does not narrow to a single named organization.
    await expect(pickerTrigger(page)).not.toContainText(ORG_E2E.name)
    await expect(pickerTrigger(page)).not.toContainText(ORG_DEV.name)

    // Present-but-empty param is preserved.
    await expect.poll(() => orgIdsParam(page)).toBe('')
  })

  test('the param persists across in-app navigation (retainSearchParams)', async ({
    page
  }) => {
    await page.goto(`/dashboard?${PARAM}=${ORG_E2E.id}`)
    await expectPickerLoaded(page)

    // Navigate to another route via the in-app side menu (a typed Link).
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Claim Flow' })
      .click()
    await expect
      .poll(() => new URL(page.url()).pathname)
      .toContain('/claim-flow')

    // The global param is retained by the root-route middleware across navigation,
    // and the global picker keeps reflecting it.
    await expect.poll(() => orgIdsParam(page)).toBe(ORG_E2E.id)
    await expect(pickerTrigger(page)).toContainText(ORG_E2E.name)
  })

  test('changing the picker removes organizationIds from the URL', async ({
    page
  }) => {
    await page.goto(`/dashboard?${PARAM}=${ORG_E2E.id}`)
    await expectPickerLoaded(page)
    await expect.poll(() => orgIdsParam(page)).toBe(ORG_E2E.id)

    // Clearing the picker is a user-initiated change, which strips the URL override.
    await picker(page).getByRole('button', { name: 'Clear' }).click()

    await expect.poll(() => orgIdsParam(page)).toBeNull()
  })

  test('email digest loads under full-production and reflects the org selection', async ({
    page
  }) => {
    await page.goto(`/email-digest?${PARAM}=${ORG_E2E.id}`)

    await expect(
      page.getByRole('heading', { name: 'Email Digest' })
    ).toBeVisible()
    await expectPickerLoaded(page)
    await expect(pickerTrigger(page)).toContainText(ORG_E2E.name)
    await expect.poll(() => orgIdsParam(page)).toBe(ORG_E2E.id)
  })

  test('ehr connection loads under full-production and reflects the org selection', async ({
    page
  }) => {
    await page.goto(`/ehr-connection?${PARAM}=${ORG_E2E.id}`)

    await expect(
      page.getByRole('heading', { name: 'EHR Connection' })
    ).toBeVisible()
    await expectPickerLoaded(page)
    await expect(pickerTrigger(page)).toContainText(ORG_E2E.name)
    await expect.poll(() => orgIdsParam(page)).toBe(ORG_E2E.id)
  })

  test('claim flow v1 populates the picker and filters the claims list to the URL-selected org', async ({
    page
  }) => {
    const claims = collectClaimsResponses(page, filteredBy(ORG_E2E.id))

    await page.goto(`/claim-flow/1?${PARAM}=${ORG_E2E.id}`)
    await expectPickerLoaded(page)

    // URL precedence populates the global picker with the selected organization.
    await expect(pickerTrigger(page)).toContainText(ORG_E2E.name)

    // The list actually rendered.
    await expect(page.locator('.ag-row').first()).toBeVisible()

    // The returned claims belong ONLY to the selected organization — the list is filtered.
    await expect.poll(() => claims.bodies.length).toBeGreaterThan(0)
    expect([...collectedOrgIds(claims.bodies)]).toEqual([ORG_E2E.id])
    claims.stop()
  })

  test('claim flow v1 filters by the org from saved preferences when no URL param is present', async ({
    page
  }) => {
    // Seed the localStorage preference before any app code runs.
    await page.addInitScript(orgId => {
      window.localStorage.setItem('orgs', JSON.stringify({ ids: [orgId] }))
    }, ORG_DEV.id)

    const claims = collectClaimsResponses(page, filteredBy(ORG_DEV.id))

    await page.goto('/claim-flow/1')
    await expectPickerLoaded(page)
    await expect(pickerTrigger(page)).toContainText(ORG_DEV.name)
    await expect(page.locator('.ag-row').first()).toBeVisible()

    // Preference-based selections drive the same filtering, and are never written to the URL.
    await expect.poll(() => orgIdsParam(page)).toBeNull()
    await expect.poll(() => claims.bodies.length).toBeGreaterThan(0)
    expect([...collectedOrgIds(claims.bodies)]).toEqual([ORG_DEV.id])
    claims.stop()
  })

  test('claim flow v1 shows claims from all organizations when organizationIds is empty', async ({
    page
  }) => {
    const claims = collectClaimsResponses(page, noOrgFilter)

    await page.goto(`/claim-flow/1?${PARAM}=`)
    await expectPickerLoaded(page)

    // Empty param means "all organizations" — the picker is not narrowed to one org.
    await expect(pickerTrigger(page)).not.toContainText(ORG_E2E.name)
    await expect(pickerTrigger(page)).not.toContainText(ORG_DEV.name)
    await expect(page.locator('.ag-row').first()).toBeVisible()

    // The returned claims include BOTH organizations — the list shows everything.
    await expect.poll(() => claims.bodies.length).toBeGreaterThan(0)
    const orgIds = collectedOrgIds(claims.bodies)
    expect(orgIds.has(ORG_E2E.id)).toBe(true)
    expect(orgIds.has(ORG_DEV.id)).toBe(true)
    claims.stop()
  })

  test('claim flow v2 populates the picker and filters the claims list to the URL-selected org', async ({
    page
  }) => {
    const claims = collectV2ClaimsResponses(page, filteredBy(ORG_E2E.id))

    await page.goto(`/claim-flow/2/claims?${PARAM}=${ORG_E2E.id}`)
    await expectPickerLoaded(page)

    // URL precedence populates the global picker with the selected organization.
    await expect(pickerTrigger(page)).toContainText(ORG_E2E.name)

    // The list actually rendered.
    await expect(page.locator('.ag-row').first()).toBeVisible()

    // The global param is retained, and the returned claims belong ONLY to the
    // selected organization — the v2 list is now filtered server-side.
    await expect.poll(() => orgIdsParam(page)).toBe(ORG_E2E.id)
    await expect.poll(() => claims.bodies.length).toBeGreaterThan(0)
    expect([...collectedV2OrgIds(claims.bodies)]).toEqual([ORG_E2E.id])
    claims.stop()
  })

  test('claim flow v2 shows claims from all organizations when organizationIds is empty', async ({
    page
  }) => {
    const claims = collectV2ClaimsResponses(page, ids => ids.length === 0)

    await page.goto(`/claim-flow/2/claims?${PARAM}=`)
    await expectPickerLoaded(page)

    // Empty param means "all organizations" — the picker is not narrowed to one org.
    await expect(pickerTrigger(page)).not.toContainText(ORG_E2E.name)
    await expect(pickerTrigger(page)).not.toContainText(ORG_DEV.name)
    await expect(page.locator('.ag-row').first()).toBeVisible()

    // The returned claims include BOTH organizations — orphan-excluded but unfiltered.
    await expect.poll(() => claims.bodies.length).toBeGreaterThan(0)
    const orgIds = collectedV2OrgIds(claims.bodies)
    expect(orgIds.has(ORG_E2E.id)).toBe(true)
    expect(orgIds.has(ORG_DEV.id)).toBe(true)
    claims.stop()
  })

  test('claim flow v2 reactively refilters the claims list when the org picker changes', async ({
    page
  }) => {
    // Start unfiltered (all organizations) so the page renders rows from both orgs.
    const allOrgs = collectV2ClaimsResponses(page, ids => ids.length === 0)
    await page.goto('/claim-flow/2/claims?sort=dateOfService&sortOrder=asc')
    await expectPickerLoaded(page)
    await expect(page.locator('.ag-row').first()).toBeVisible()
    await expect.poll(() => allOrgs.bodies.length).toBeGreaterThan(0)
    expect(collectedV2OrgIds(allOrgs.bodies).has(ORG_DEV.id)).toBe(true)
    allOrgs.stop()

    // Now change the org picker via the UI — no navigation, no URL param.
    const scoped = collectV2ClaimsResponses(page, filteredBy(ORG_E2E.id))

    await picker(page).getByRole('button').first().click()
    const dialog = page.getByRole('dialog')
    // With nothing selected the picker is in "show all" mode (every org row is selected).
    // Toggle that off first, then pick a single org, so the result is exactly that org.
    await dialog.getByText('Show all organizations', { exact: true }).click()
    const e2eOption = dialog
      .getByTestId('basic-picker--gridlistitem')
      .filter({ hasText: ORG_E2E.name })
    await expect(e2eOption).toBeVisible()
    await e2eOption.click()

    // The picker selection pushes a refresh to the v2 grid, which refetches scoped to
    // the chosen organization — proving the list reacts to picker changes, not just URLs.
    await expect(pickerTrigger(page)).toContainText(ORG_E2E.name)
    await expect.poll(() => scoped.bodies.length).toBeGreaterThan(0)
    expect([...collectedV2OrgIds(scoped.bodies)]).toEqual([ORG_E2E.id])
    scoped.stop()
  })

  test('a dashboard chart drilldown to claims preserves organizationIds', async ({
    page
  }) => {
    await page.goto(`/dashboard?${PARAM}=${ORG_E2E.id}`)
    await expectPickerLoaded(page)

    // Denial-code bars drill into claims via navigate({ search: { denialCodes, ... } }) —
    // an explicit-search navigation. retainSearchParams must still carry the global org
    // filter so the claims list stays scoped to the dashboard's organization selection.
    const bar = page.locator('.recharts-bar-rectangle').first()
    await expect(bar).toBeVisible()
    await bar.click()

    await expect
      .poll(() => new URL(page.url()).pathname)
      .toContain('/claim-flow')
    await expect.poll(() => orgIdsParam(page)).toBe(ORG_E2E.id)
    await expect(pickerTrigger(page)).toContainText(ORG_E2E.name)
  })

  test('dashboard share link encodes the applied org filter even when it comes from preferences', async ({
    page,
    context
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])

    // The org selection comes from saved preferences (no URL param) — the case that
    // previously omitted organizationIds from generated links, so a headless PDF renderer
    // (which has no access to preferences) would have reproduced the wrong org scope.
    await page.addInitScript(orgId => {
      window.localStorage.setItem('orgs', JSON.stringify({ ids: [orgId] }))
    }, ORG_DEV.id)

    await page.goto('/dashboard')
    await expectPickerLoaded(page)
    await expect(pickerTrigger(page)).toContainText(ORG_DEV.name)
    expect(orgIdsParam(page)).toBeNull()

    // Open the dashboard tools menu and copy the share link.
    await page
      .getByTestId('dashboard-tools--menu')
      .getByRole('button')
      .first()
      .click()
    await page.getByRole('menuitem', { name: 'Share Report' }).click()

    // The copied link encodes the exact applied org filter, so the shared/exported view
    // reproduces the same organization scope independent of the viewer's preferences.
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toContain(`${PARAM}=${ORG_DEV.id}`)
  })
})
