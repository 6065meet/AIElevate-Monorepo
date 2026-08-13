from setuptools import setup, find_packages

setup(
    name="library-ai-auth",
    version="0.1.0",
    packages=find_packages(),
    install_requires=[
        "python-jose",
        "cachetools",
        "cryptography"
        ],
)
