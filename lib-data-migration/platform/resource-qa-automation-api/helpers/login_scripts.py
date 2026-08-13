# !/usr/bin/python3
"""
Playwright scripts for login
"""
from playwright.async_api import async_playwright, TimeoutError as PWTimeout
from playwright.sync_api import sync_playwright

page_timeout = 90_000
locator_timeout = 10_000
microsoft_online_url = "**://login.microsoftonline.com/**"


async def login_and_get_sid(behave_context, email_address, password):
    """ Login Revenue Recovery application using playwright, return value of connect.sid. """
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=behave_context.headless)
        context = await browser.new_context(ignore_https_errors=behave_context.ignore_tls)
        page = await context.new_page()

        try:
            app_url = "{0}{1}".format(behave_context.app_url.rstrip("/"), behave_context.login_start)
            await page.goto(app_url, wait_until="domcontentloaded", timeout=page_timeout)
            await page.wait_for_url(microsoft_online_url, timeout=page_timeout)

            # Email Address field
            await page.get_by_role("textbox").fill(email_address, timeout=page_timeout)
            for locators in ['button:has-text("Next")', 'input[type="submit"]', 'button:has-text("Continue")']:
                try:
                    if await page.locator(locators).first.is_visible(timeout=locator_timeout):
                        await page.locator(locators).first.click()
                        break
                except PWTimeout:
                    raise RuntimeError("Timeout occurred while waiting for Next/Submit button after supplying value "
                                       "to the email address field.")
            else:
                raise RuntimeError("Couldn't find Next/Submit button after supplying value to the email address field.")

            # Password field
            try:
                if await page.get_by_role("textbox", name="Enter password").is_visible(timeout=locator_timeout):
                    await page.get_by_role("textbox", name="Enter password").fill(password, timeout=locator_timeout)
                else:
                    await page.locator('input[type="password"]').fill(password, timeout=page_timeout)
            except PWTimeout:
                raise RuntimeError("Couldn't find password related textbox after supplying value to the email "
                                   "address field.")

            # Submit field
            for locators in ['button:has-text("Sign in")', 'input[type="submit"]']:
                try:
                    if await page.locator(locators).first.is_visible(timeout=locator_timeout):
                        await page.locator(locators).first.click()
                        break
                except PWTimeout:
                    raise RuntimeError("Timeout occurred while waiting for Sign in button after supplying value to "
                                       "the password field.")
            else:
                raise RuntimeError("Couldn't find 'Sign in' button after supplying value to the password field.")

            # Stay signed in? field (optional)
            try:
                await page.get_by_role("button", name="Yes").click(timeout=locator_timeout)
            except PWTimeout:
                try:
                    await page.get_by_role("button", name="No").click(timeout=locator_timeout)
                except PWTimeout:
                    raise RuntimeError("Couldn't find 'Stay signed in?' button.")

            # Wait till application is loaded
            await page.wait_for_url("{}**".format(behave_context.app_url), timeout=page_timeout)

            # Get storage state (in memory)
            state = await context.storage_state()

            # Extract connect.sid from state['cookies']
            sid_value = ""
            for cookies_param in state.get("cookies", []):
                if cookies_param.get("name") == "connect.sid":
                    sid_value = cookies_param.get("value", "")
                    break
            if not sid_value:
                raise RuntimeError("connect.sid is not found after logining-in the application.")
            return sid_value

        finally:
            await browser.close()


def login_and_validate_domain_restriction(behave_context, email_address, password):
    """ Login Revenue Recovery application using playwright, return true if domain restriction alert found. """
    with sync_playwright() as p:
        # 1. Launch browser (headless=False for visibility, set to True in production)
        browser = p.chromium.launch(headless=behave_context.headless)
        context = browser.new_context(ignore_https_errors=behave_context.ignore_tls)
        page = context.new_page()
        alert_found = False

        try:
            app_url = "{0}{1}".format(behave_context.app_url.rstrip("/"), behave_context.login_start)
            page.goto(app_url, wait_until="domcontentloaded", timeout=page_timeout)
            page.wait_for_url(microsoft_online_url, timeout=page_timeout)

            # Email Address field
            page.get_by_role("textbox").fill(email_address, timeout=page_timeout)
            for locators in ['button:has-text("Next")', 'input[type="submit"]', 'button:has-text("Continue")']:
                try:
                    if page.locator(locators).first.is_visible(timeout=locator_timeout):
                        page.locator(locators).first.click()
                        break
                except PWTimeout:
                    raise RuntimeError("Timeout occurred while waiting for Next/Submit button after supplying value "
                                       "to the email address field.")
            else:
                raise RuntimeError("Couldn't find Next/Submit button after supplying value to the email address field.")

            # Password field
            try:
                if page.get_by_role("textbox", name="Enter password").is_visible(timeout=locator_timeout):
                    page.get_by_role("textbox", name="Enter password").fill(password, timeout=locator_timeout)
                else:
                    page.locator('input[type="password"]').fill(password, timeout=page_timeout)
            except PWTimeout:
                raise RuntimeError("Couldn't find password related textbox after supplying value to the email "
                                   "address field.")

            # Submit field
            for locators in ['button:has-text("Sign in")', 'input[type="submit"]']:
                try:
                    if page.locator(locators).first.is_visible(timeout=locator_timeout):
                        page.locator(locators).first.click()
                        break
                except PWTimeout:
                    raise RuntimeError("Timeout occurred while waiting for Sign in button after supplying value to "
                                       "the password field.")
            else:
                raise RuntimeError("Couldn't find 'Sign in' button after supplying value to the password field.")

            # Stay signed in? field (optional)
            try:
                page.get_by_role("button", name="Yes").click(timeout=locator_timeout)
            except PWTimeout:
                try:
                    page.get_by_role("button", name="No").click(timeout=locator_timeout)
                except PWTimeout:
                    raise RuntimeError("Couldn't find 'Stay signed in?' button.")

            try:
                page.locator(
                    'div[data-testid="login-route-alert"] > div[role="alert"] > p[data-testid="login-route-alert-title"]').is_visible(
                    timeout=locator_timeout)
                print(page.locator(
                    'div[data-testid="login-route-alert"] > div[role="alert"] > p[data-testid="login-route-alert-title"]').inner_text())
                if "access restricted" in page.locator(
                        'div[data-testid="login-route-alert"] > div[role="alert"] > p[data-testid="login-route-alert-title"]').inner_text().lower():
                    alert_found = True
            except PWTimeout:
                alert_found = False
        finally:
            browser.close()
    return alert_found
