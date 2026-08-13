"""Setup for feature flag service package."""

from setuptools import setup, find_packages

setup(
    name="library-ai-feature-flags",
    version="0.1.0",
    packages=find_packages(),
    install_requires=[
        "launchdarkly-server-sdk",
        "library-ai-logging",  
    ],
    description="Feature flag service for LaunchDarkly integration",
    author="Ankit Patel",
    author_email="ankit.patel@aileavte.com",
    python_requires=">=3.8",
)