# !/usr/bin/python3
"""
Helper methods to generate a date string.
"""
import datetime


def generate_date_string() -> str:
    """ Generate date string.
    :return: Date string.
    """
    unique_datetime = datetime.datetime.now()
    return unique_datetime.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3]
