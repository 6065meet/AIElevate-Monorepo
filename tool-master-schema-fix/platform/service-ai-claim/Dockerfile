# Use official Python image as the base image
FROM python:3.14-slim-bookworm
 
# Set the working directory in the container
WORKDIR /app
 
# Install system dependencies and Microsoft ODBC Driver 18
RUN apt-get update && apt-get install -y \
    gcc \
    curl gnupg apt-transport-https \
    unixodbc unixodbc-dev \
    && curl -fsSL https://packages.microsoft.com/keys/microsoft.asc \
        | gpg --dearmor -o /usr/share/keyrings/microsoft.gpg \
    && echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/microsoft.gpg] https://packages.microsoft.com/debian/12/prod bookworm main" \
        > /etc/apt/sources.list.d/mssql-release.list \
    && apt-get update && ACCEPT_EULA=Y apt-get install -y msodbcsql18 \
    && rm -rf /var/lib/apt/lists/*


# Install Poetry with specific version and pre-install compatible virtualenv
RUN pip install --no-cache-dir virtualenv==20.34.0 \
    && pip install --no-cache-dir poetry==2.2.1

# Copy Poetry config files for dependency installation
COPY ./service-ai-claim /app/service-ai-claim
COPY ./library-python-common /app/library-python-common
COPY ./library-schemas-common /app/library-schemas-common

WORKDIR /app/service-ai-claim

# Configure Poetry to install packages into the global environment
# (instead of creating a virtualenv in the container).
RUN poetry config virtualenvs.create false

# Install Python dependencies using Poetry
RUN PIP_USE_PEP517=0 poetry install --no-interaction --no-ansi

# Generate Pydantic models from JSON schemas
RUN poetry run generate-pydantic-models

ENV PYTHONPATH="/app"
 
# Expose the port that FastAPI will run on
EXPOSE 8000
 
# Set environment variables
ENV PYTHONUNBUFFERED=1
 
# Command to run the FastAPI app (using Poetry's environment)
CMD ["poetry", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--timeout-graceful-shutdown", "20"]
 
