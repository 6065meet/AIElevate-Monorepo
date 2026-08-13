# Use official Python image as the base image
FROM python:3.14-slim
 
# Set the working directory in the container
WORKDIR /app
 
# Install system dependencies (including unixodbc for aioodbc/pyodbc)
RUN apt-get update && apt-get install -y \
    gcc \
    unixodbc \
    unixodbc-dev \
    && rm -rf /var/lib/apt/lists/*
 
# Install Poetry with specific version and pre-install compatible virtualenv
RUN pip install --no-cache-dir virtualenv==20.34.0 \
    && pip install --no-cache-dir poetry==1.7.1

# Copy Poetry config files for dependency installation
COPY ./service-ai-mcp-tools-manager /app/service-ai-mcp-tools-manager
COPY ./library-python-common /app/library-python-common

WORKDIR /app/service-ai-mcp-tools-manager

# Configure Poetry to install packages into the global environment
# (instead of creating a virtualenv in the container).
RUN poetry config virtualenvs.create false

# Install Python dependencies using Poetry
RUN PIP_USE_PEP517=0 poetry install --no-interaction --no-ansi

ENV PYTHONPATH="/app"
 
# Expose the port that FastAPI will run on
EXPOSE 8000
 
# Set environment variables
ENV PYTHONUNBUFFERED=1
 
# Command to run the FastAPI app (using Poetry's environment)
CMD ["poetry", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4"]
 