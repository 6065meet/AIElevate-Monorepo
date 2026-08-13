# !/usr/bin/python3
"""
Helper methods to generate valid email addresses
"""
from helpers.random_string import generate_random_string


def generate_unique_random_email_address(existing_emails):
    new_email_address = generate_random_email_address()
    return new_email_address if new_email_address not in existing_emails \
        else generate_unique_random_email_address(existing_emails)


def generate_random_email_address():
    random_string = generate_random_string(length=10).lower()
    return "api_automation_{}@ailevatetest.onmicrosoft.com".format(random_string)
