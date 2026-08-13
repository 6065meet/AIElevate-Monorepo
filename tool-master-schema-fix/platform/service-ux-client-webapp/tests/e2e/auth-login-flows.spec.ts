import { expect, type Page, test } from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

const SCENARIOS = {
  baseline: 'auth-e2e-baseline',
  openIdAccessDenied: 'auth-e2e-openid-access-denied',
  profileMissingUser: 'auth-e2e-profile-missing-user',
  manualMethods: 'auth-e2e-manual-methods'
} as const

const TEST_IDS = {
  loginRoute: 'login-route',
  loginAlert: 'login-route-alert',
  toastTitle: 'toast-title',
  toastDescription: 'toast-description',
  magicLinkCheckEmail: 'magic-link-check-email',
  magicLinkCodeWrapper: 'magic-link-code-input-form-code-input-wrapper'
} as const

const TEST_ID_KEYS = {
  microsoftButton: 'login-method-button-microsoft',
  emailButton: 'login-method-button-email',
  internalButton: 'login-method-button-internal',
  magicLinkEmailField: 'magic-link-email',
  magicLinkSubmit: 'magic-link-submit',
  magicLinkManualEntryButton: 'magic-link-check-email-manual-button',
  userMenu: 'user-menu',
  logoutMenuItem: 'logout'
} as const

function byTestIdKey(page: Page, key: string) {
  return page.locator(`[data-testid-key="${key}"]`).first()
}

async function waitForLoginDialog(page: Page): Promise<void> {
  await expect(page.getByTestId(TEST_IDS.loginRoute)).toBeVisible()
}

async function getDisableAutoLoginValue(page: Page): Promise<string | null> {
  try {
    return await page.evaluate(() => localStorage.getItem('disableAutoLogin'))
  } catch {
    return null
  }
}

async function fillMagicLinkCode(page: Page, code: string): Promise<void> {
  const wrapper = page.getByTestId(TEST_IDS.magicLinkCodeWrapper)
  await expect(wrapper).toBeVisible()

  const codeInputs = wrapper.locator('input')
  await expect(codeInputs).toHaveCount(6)

  for (let index = 0; index < code.length; index++) {
    await codeInputs.nth(index).fill(code[index])
  }
}

test.describe('Auth login flows (fake scenarios)', () => {
  test('Entra callback error disables auto-login and prevents redirect loops', async ({
    page,
    request
  }) => {
    await switchScenario(request, SCENARIOS.openIdAccessDenied)

    let openIdRequestCount = 0
    page.on('request', req => {
      if (req.url().includes('/api/auth/openid')) {
        openIdRequestCount += 1
      }
    })

    await page.goto('/login/return?error=access_denied')

    await expect
      .poll(() => getDisableAutoLoginValue(page), { timeout: 15_000 })
      .toBe('true')

    await expect(page.getByTestId(TEST_IDS.loginAlert)).toBeVisible()
    await expect
      .poll(() => new URL(page.url()).searchParams.get('error'))
      .toBe('access_denied')

    const openIdRequestsAfterError = openIdRequestCount

    await page.waitForTimeout(1200)
    expect(openIdRequestCount).toBe(openIdRequestsAfterError)

    await page.goto('/login')
    await waitForLoginDialog(page)

    await page.waitForTimeout(1200)
    expect(openIdRequestCount).toBe(openIdRequestsAfterError)
  })

  test('Unknown callback failure shows toast and disables auto-login', async ({
    page,
    request
  }) => {
    await switchScenario(request, SCENARIOS.profileMissingUser)

    let openIdRequestCount = 0
    page.on('request', req => {
      if (req.url().includes('/api/auth/openid')) {
        openIdRequestCount += 1
      }
    })

    await page.goto('/login/return')

    await expect
      .poll(() => getDisableAutoLoginValue(page), { timeout: 15_000 })
      .toBe('true')

    await waitForLoginDialog(page)

    await expect(page.getByTestId(TEST_IDS.toastTitle)).toBeVisible()
    await expect(page.getByTestId(TEST_IDS.toastDescription)).toBeVisible()
    await expect
      .poll(() => new URL(page.url()).searchParams.get('error'))
      .toBeNull()

    const openIdRequestsAfterFailure = openIdRequestCount

    await page.waitForTimeout(1200)
    expect(openIdRequestCount).toBe(openIdRequestsAfterFailure)
  })

  test('Logout disables auto-login until successful login, then re-enables it', async ({
    page,
    request
  }) => {
    await switchScenario(request, SCENARIOS.baseline)

    let openIdRequestCount = 0
    page.on('request', req => {
      if (req.url().includes('/api/auth/openid')) {
        openIdRequestCount += 1
      }
    })

    await page.goto('/')

    const userMenuButton = byTestIdKey(page, TEST_ID_KEYS.userMenu)
    await expect(userMenuButton).toBeVisible({ timeout: 30_000 })
    await userMenuButton.click()

    const logoutMenuItem = byTestIdKey(page, TEST_ID_KEYS.logoutMenuItem)
    await expect(logoutMenuItem).toBeVisible()
    await logoutMenuItem.click()

    await waitForLoginDialog(page)
    await expect.poll(() => getDisableAutoLoginValue(page)).toBe('true')

    const openIdRequestsWhileDisabled = openIdRequestCount

    await page.waitForTimeout(1200)
    expect(openIdRequestCount).toBe(openIdRequestsWhileDisabled)

    const microsoftButton = byTestIdKey(page, TEST_ID_KEYS.microsoftButton)
    await expect(microsoftButton).toBeVisible()

    const openIdRequestsBeforeManualLogin = openIdRequestCount
    await microsoftButton.click()

    await expect
      .poll(() => openIdRequestCount)
      .toBeGreaterThan(openIdRequestsBeforeManualLogin)
    await expect.poll(() => getDisableAutoLoginValue(page)).toBeNull()

    const openIdRequestsAfterManualLogin = openIdRequestCount

    await page.goto('/login')
    await waitForLoginDialog(page)
    expect(openIdRequestCount).toBe(openIdRequestsAfterManualLogin)
  })

  test('Magic Link invalid code flow disables auto-login and returns to login error state', async ({
    page,
    request
  }) => {
    await switchScenario(request, SCENARIOS.manualMethods)

    await page.goto('/login')
    await waitForLoginDialog(page)

    const emailLoginButton = byTestIdKey(page, TEST_ID_KEYS.emailButton)
    await expect(emailLoginButton).toBeVisible()
    await emailLoginButton.click()

    const emailField = byTestIdKey(page, TEST_ID_KEYS.magicLinkEmailField)
      .locator('input')
      .first()

    await expect(emailField).toBeVisible()
    await emailField.fill('playwright.magic-link@example.com')

    const submitButton = byTestIdKey(page, TEST_ID_KEYS.magicLinkSubmit)
    await expect(submitButton).toBeVisible()
    await submitButton.click()

    await expect(page.getByTestId(TEST_IDS.magicLinkCheckEmail)).toBeVisible()

    const manualEntryButton = byTestIdKey(
      page,
      TEST_ID_KEYS.magicLinkManualEntryButton
    )
    await expect(manualEntryButton).toBeVisible()
    await manualEntryButton.click()

    await fillMagicLinkCode(page, '555555')

    await expect(page).toHaveURL(/\/login\?error=email_invalid_code/)
    await expect.poll(() => getDisableAutoLoginValue(page)).toBe('true')
  })

  test('Internal login supports validation, access denied, and successful login', async ({
    page,
    request
  }) => {
    await switchScenario(request, SCENARIOS.manualMethods)

    let internalLoginRequestCount = 0
    const internalLoginStatuses: number[] = []
    page.on('response', response => {
      if (!response.url().includes('/api/internal/auth/login')) {
        return
      }

      internalLoginRequestCount += 1
      internalLoginStatuses.push(response.status())
    })

    await page.goto('/login')
    await waitForLoginDialog(page)

    const internalLoginButton = byTestIdKey(page, TEST_ID_KEYS.internalButton)
    await expect(internalLoginButton).toBeVisible()
    await internalLoginButton.click()

    await expect(page).toHaveURL(/\/internal-login/)

    const emailInput = page.getByRole('textbox').first()
    const submitButton = page.locator('form button[type="submit"]').first()

    await expect(emailInput).toBeVisible()
    await expect(submitButton).toBeVisible()

    await emailInput.fill('invalid-email')
    await submitButton.click()
    expect(internalLoginRequestCount).toBe(0)
    await expect(page).toHaveURL(/\/internal-login/)

    await emailInput.fill('internal-denied@example.com')
    await submitButton.click()

    await expect.poll(() => internalLoginRequestCount).toBe(1)
    expect(internalLoginStatuses[0]).toBeGreaterThanOrEqual(400)
    await expect(page).toHaveURL(/\/internal-login/)

    await emailInput.fill('internal-user@example.com')
    await submitButton.click()

    await expect.poll(() => internalLoginRequestCount).toBe(2)
    expect(internalLoginStatuses[1]).toBe(200)

    await expect(page).not.toHaveURL(/\/internal-login/, {
      timeout: 10_000
    })

    await expect.poll(() => getDisableAutoLoginValue(page)).toBeNull()
  })
})
