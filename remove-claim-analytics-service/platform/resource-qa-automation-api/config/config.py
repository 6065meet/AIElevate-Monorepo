# !/usr/bin/python3
"""
Configurations
"""
import logging
import sys

from constants import Configuration


def get_environment_config(environment, api_suffix) -> dict:
    """
    Get Environment configuration based on environment type supplied.
    :param environment: Environment type. Possible values are test or staging or dev
    :param api_suffix: Postfix to be added in the base url to access the middleware APIs.
    :return: Dict containing configuration of the environment based on environment type provided.
    """
    environment = environment.lower()
    app_url = Configuration.REVENUE_RECOVERY_COMMON_URL.format(environment) \
        if environment in ["dev", "test", "staging"] else environment
    env_config = {"app_url": app_url, "base_url": app_url + api_suffix}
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
