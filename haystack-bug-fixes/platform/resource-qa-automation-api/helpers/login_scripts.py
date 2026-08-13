# !/usr/bin/python3
"""
Playwright scripts for login
"""
import logging
import time

from playwright.async_api import async_playwright, TimeoutError as PWTimeout
from playwright.sync_api import sync_playwright

from constants import APIRetry

page_timeout = 90_000
locator_timeout = 10_000
microsoft_online_url = "**://login.microsoftonline.com/**"
locators = {
    "next_button": ['button:has-text("Next")', 'input[type="submit"]', 'button:has-text("Continue")'],
    "password_field": 'input[type="password"]',
    "sign_in_button": ['button:has-text("Sign in")', 'input[type="submit"]'],
    "access_restricted_alert_message":
        'div[data-testid="login-route-alert"] > div[role="alert"] > p[data-testid="login-route-alert-title"]'
}


async def login_and_get_sid(behave_context, email_address, password):
    """ Login Revenue Recovery application using playwright, return value of connect.sid. """
    async with async_playwright() as pw:
        for _ in range(APIRetry.MAX_RETRIES):
            browser = await pw.chromium.launch(headless=behave_context.headless)
            context = await browser.new_context(ignore_https_errors=behave_context.ignore_tls)
            page = await context.new_page()
            try:
                app_url = "{0}{1}".format(behave_context.app_url.rstrip("/"), behave_context.login_start)
                await page.goto(app_url, wait_until="domcontentloaded", timeout=page_timeout)
                await page.wait_for_url(microsoft_online_url, timeout=page_timeout)

                # Email Address field
                await page.get_by_role("textbox").fill(email_address, timeout=page_timeout)
                for next_button_locator in locators["next_button"]:
                    try:
                        if await page.locator(next_button_locator).first.is_visible(timeout=locator_timeout):
                            await page.locator(next_button_locator).first.click()
                            break
                    except PWTimeout:
                        logging.warning("Timeout occurred while waiting for Next/Submit button after supplying value "
                                        "to the email address field.")
                else:
                    logging.warning("Couldn't find Next/Submit button after supplying value to the email address field.")

                # Password field
                try:
                    if await page.get_by_role("textbox", name="Enter password").is_visible(timeout=locator_timeout):
                        await page.get_by_role("textbox", name="Enter password").fill(password, timeout=locator_timeout)
                    else:
                        await page.locator(locators["password_field"]).fill(password, timeout=page_timeout)
                except PWTimeout:
                    logging.warning("Couldn't find password related textbox after supplying value to the email "
                                    "address field.")

                # Submit field
                for sign_in_button_locator in locators["sign_in_button"]:
                    try:
                        if await page.locator(sign_in_button_locator).first.is_visible(timeout=locator_timeout):
                            await page.locator(sign_in_button_locator).first.click()
                            break
                    except PWTimeout:
                        logging.warning("Timeout occurred while waiting for Sign in button after supplying value to "
                                        "the password field.")
                else:
                    logging.warning("Couldn't find 'Sign in' button after supplying value to the password field.")

                # Stay signed in? field (optional)
                try:
                    await page.get_by_role("button", name="Yes").click(timeout=locator_timeout)
                except PWTimeout:
                    try:
                        await page.get_by_role("button", name="No").click(timeout=locator_timeout)
                    except PWTimeout:
                        logging.warning("Couldn't find 'Stay signed in?' button.")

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
                    logging.warning("connect.sid is not found after logining-in the application.")
                else:
                    return sid_value
            except Exception as login_error:
                logging.warning("Error on login {} \nRetrying...".format(login_error))
                time.sleep(APIRetry.LONG_RETRY_DELAY)
            finally:
                await browser.close()
        else:
            raise RuntimeError("Exceeded maximum retries to login and get connect.sid.")


def login_and_validate_domain_restriction(behave_context, email_address, password):
    """ Login Revenue Recovery application using playwright, return true if domain restriction alert found. """
    with sync_playwright() as p:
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
            for next_button_locator in locators["next_button"]:
                try:
                    if page.locator(next_button_locator).first.is_visible(timeout=locator_timeout):
                        page.locator(next_button_locator).first.click()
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
                    page.locator(locators["password_field"]).fill(password, timeout=page_timeout)
            except PWTimeout:
                raise RuntimeError("Couldn't find password related textbox after supplying value to the email "
                                   "address field.")

            # Submit field
            for sign_in_button_locator in locators["sign_in_button"]:
                try:
                    if page.locator(sign_in_button_locator).first.is_visible(timeout=locator_timeout):
                        page.locator(sign_in_button_locator).first.click()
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
                page.locator(locators["access_restricted_alert_message"]).is_visible(
                    timeout=locator_timeout)
                if "access restricted" in page.locator(
                        locators["access_restricted_alert_message"]).inner_text().lower():
                    alert_found = True
            except PWTimeout:
                alert_found = False
        finally:
            browser.close()
    return alert_found
