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
    && pip install --no-cache-dir poetry==2.2.1
 
# Copy Poetry config files for dependency installation
COPY ./service-ai-executor /app/service-ai-executor
COPY ./library-python-common /app/library-python-common 
COPY ./library-schemas-common /app/library-schemas-common


WORKDIR /app/service-ai-executor
 
# Configure Poetry to install packages into the global environment
# (instead of creating a virtualenv in the container).
RUN poetry config virtualenvs.create false
 
# Install Python dependencies using Poetry
RUN PIP_USE_PEP517=0 poetry install --no-interaction --no-ansi

# Generate Pydantic models from JSON schemas
RUN poetry run generate-pydantic-models
 
ENV PYTHONPATH="/app"
 


# Set environment variables
ENV PYTHONUNBUFFERED=1

EXPOSE 8000
 
# Default service entrypoint for the FastAPI deployment.
CMD ["poetry", "run", "python", "-m", "uvicorn", "app.main_api:app", "--host", "0.0.0.0", "--port", "8000"]
