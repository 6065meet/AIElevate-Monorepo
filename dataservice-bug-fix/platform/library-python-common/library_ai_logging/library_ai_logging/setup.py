"""Setup configuration for library-ai-logging package."""

from setuptools import find_packages, setup

setup(
    name='library-ai-logging',  # Unique package name
    version='0.1.0',
    packages=find_packages(),  # Auto-discovers "core.library_ai_logging"
    install_requires=[
        'structlog',
    ],
)
