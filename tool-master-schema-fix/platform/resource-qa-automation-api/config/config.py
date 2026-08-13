# !/usr/bin/python3
"""
Configurations
"""
import logging
import sys


def get_environment_config(app_url, api_suffix) -> dict:
    """
    Get Environment configuration based on environment type supplied.
    :param app_url: App URL for the environment.
    :param api_suffix: Postfix to be added in the base url to access the middleware APIs.
    :return: Dict containing configuration of the environment based on environment type provided.
    """
    env_config = {"app_url": app_url, "base_url": app_url + "/" + api_suffix}
    return env_config


def configure_logger():
    """ Logger configurations """
    logger = logging.getLogger()
    log_formatter = logging.Formatter("%(asctime)s.%(msecs)03d [%(levelname)s] %(message)s")
    logger.setLevel(logging.INFO)
    console_handler = logging.StreamHandler(stream=sys.stdout)
    console_handler.setLevel(logging.INFO)
    console_handler.setFormatter(log_formatter)
    logger.addHandler(console_handler)
