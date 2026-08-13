# Use official Python image as the base image
FROM python:3.14-slim-bookworm
 
# Set the working directory in the container
WORKDIR /app

# Install system deps + Microsoft repo + ODBC 18
RUN apt-get update \
    && apt-get install -y curl gnupg ca-certificates \
    && curl -sSL "https://packages.microsoft.com/config/debian/12/packages-microsoft-prod.deb" -o /tmp/packages-microsoft-prod.deb \
    && dpkg -i /tmp/packages-microsoft-prod.deb \
    && rm /tmp/packages-microsoft-prod.deb \
    && apt-get update \
    && ACCEPT_EULA=Y apt-get install -y \
    gcc \
    msodbcsql18 \
    unixodbc \
    unixodbc-dev \
    && rm -rf /var/lib/apt/lists/*

 
# Install Poetry with specific version and pre-install compatible virtualenv
RUN pip install --no-cache-dir virtualenv==20.34.0 \
    && pip install --no-cache-dir poetry==2.2.1

# Copy Poetry config files for dependency installation
COPY ./service-ai-data /app/service-ai-data
COPY ./library-python-common /app/library-python-common
COPY ./library-schemas-common /app/library-schemas-common

WORKDIR /app/service-ai-data

# Configure Poetry to install packages into the global environment
# (instead of creating a virtualenv in the container).
RUN poetry config virtualenvs.create false

# Install Python dependencies using Poetry
RUN poetry install --no-interaction --no-ansi

# Generate Elasticsearch mappings from schemas using the library CLI
RUN poetry run generate-mappings

ENV PYTHONPATH="/app"
 
# Expose the port that FastAPI will run on
EXPOSE 8000
 
# Set environment variables
ENV PYTHONUNBUFFERED=1
 
# Command to run the FastAPI app (using Poetry's environment)
CMD ["poetry", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--lifespan", "on"]
 