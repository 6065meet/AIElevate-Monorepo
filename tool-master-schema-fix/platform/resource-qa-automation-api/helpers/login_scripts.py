"""
Playwright scripts for login
"""
import logging
import time

from playwright.async_api import TimeoutError as PWTimeout
from playwright.sync_api import sync_playwright

from constants import APIRetry

page_timeout = 90_000
locator_timeout = 10_000
microsoft_online_url = "**://login.microsoftonline.com/**"
locators = {
    "access_restricted_alert_message":
        'div[data-testid="login-route-alert"] > div[role="alert"] div[data-testid="login-route-alert-title"]',
    "internal_login_email_field": 'input[data-testid-key="Email"]',
    "internal_login_continue_with_email_button": ['button:has-text("Continue with Email")', 'input[type="submit"]'],
}


def internal_login_and_get_sid(behave_context, email_address):
    """ Login Revenue Recovery application using playwright with an internal User Account, 
        return value of connect.sid. """
    with sync_playwright() as p:
        for _ in range(APIRetry.MAX_RETRIES):
            browser = p.chromium.launch(headless=behave_context.headless)
            context = browser.new_context(ignore_https_errors=behave_context.ignore_tls)
            page = context.new_page()
            try:
                app_url = "{0}{1}".format(behave_context.app_url.rstrip("/"), behave_context.internal_login_start)
                page.goto(app_url, wait_until="domcontentloaded", timeout=page_timeout)
                page.wait_for_url(app_url, timeout=page_timeout)

                # Enter email address and click Continue with Email button
                page.locator(locators["internal_login_email_field"]).fill(email_address, timeout=page_timeout)
                for continue_with_email_locator in locators["internal_login_continue_with_email_button"]:
                    try:
                        if page.locator(continue_with_email_locator).first.is_visible(timeout=locator_timeout):
                            page.locator(continue_with_email_locator).first.click()
                            break
                    except PWTimeout:
                        logging.warning("Timeout occurred while waiting for Continue with Email button after "
                                        "supplying value to the email address field.")
                else:
                    logging.warning("Couldn't find Internal Login button after supplying value to the email "
                                    "address field.")

                # Wait till application is loaded
                page.wait_for_url("{}**".format(behave_context.app_url), timeout=page_timeout)

                # Get storage state (in memory)
                state = context.storage_state()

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
                browser.close()
        else:
            raise RuntimeError("Exceeded maximum retries to login and get connect.sid.")


def internal_login_and_validate_domain_restriction(behave_context, email_address):
    """ Login Revenue Recovery application using playwright with an internal User Account,
        return true if domain restriction alert found. """
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=behave_context.headless)
        context = browser.new_context(ignore_https_errors=behave_context.ignore_tls)
        page = context.new_page()
        alert_found = False

        try:
            app_url = "{0}{1}".format(behave_context.app_url.rstrip("/"), behave_context.internal_login_start)
            page.goto(app_url, wait_until="domcontentloaded", timeout=page_timeout)
            page.wait_for_url(app_url, timeout=page_timeout)

            # Enter email address and click Continue with Email button
            page.locator(locators["internal_login_email_field"]).fill(email_address, timeout=page_timeout)
            for continue_with_email_locator in locators["internal_login_continue_with_email_button"]:
                try:
                    if page.locator(continue_with_email_locator).first.is_visible(timeout=locator_timeout):
                        page.locator(continue_with_email_locator).first.click()
                        break
                except PWTimeout:
                    logging.warning("Timeout occurred while waiting for Continue with Email button after "
                                    "supplying value to the email address field.")
            else:
                logging.warning("Couldn't find Internal Login button after supplying value to the email "
                                "address field.")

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
