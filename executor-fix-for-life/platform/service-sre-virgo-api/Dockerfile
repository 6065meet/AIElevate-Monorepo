# Use official Python image as the base image
FROM python:3.14-slim

# Set the working directory in the container
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Poetry with specific version
RUN pip install --no-cache-dir virtualenv==20.34.0 \
    && pip install --no-cache-dir poetry==1.7.1

# Copy Poetry config files and libraries for dependency installation
COPY ./service-sre-virgo-api /app/service-sre-virgo-api
COPY ./library-python-common /app/library-python-common
COPY ./library-schemas-common /app/library-schemas-common

WORKDIR /app/service-sre-virgo-api

# Configure Poetry to install packages into the global environment
RUN poetry config virtualenvs.create false

# Install Python dependencies using Poetry (without dev dependencies)
RUN poetry install --no-interaction --no-ansi --without dev

# Generate Pydantic models from JSON schemas
RUN poetry run generate-pydantic-models

# Create sessions directory
RUN mkdir -p /app/sessions

# Set Python path to include the app directory
ENV PYTHONPATH="/app"

# Expose the port that FastAPI will run on
EXPOSE 8080

# Set environment variables
ENV PYTHONUNBUFFERED=1

# Command to run the FastAPI app
CMD ["poetry", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "4"]
