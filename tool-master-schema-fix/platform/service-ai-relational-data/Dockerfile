# Use official Python image as the base image
FROM python:3.14-slim

# Set the working directory in the container
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    postgresql-client \
    gcc \
    python3-dev \
    && rm -rf /var/lib/apt/lists/*

# Install Poetry with specific version
RUN pip install --no-cache-dir virtualenv==20.34.0 \
    && pip install --no-cache-dir poetry==1.7.1

# Copy Poetry config files and libraries for dependency installation
COPY ./service-ai-relational-data /app/service-ai-relational-data
COPY ./library-python-common /app/library-python-common
COPY ./library-schemas-common /app/library-schemas-common

WORKDIR /app/service-ai-relational-data

# Configure Poetry to install packages into the global environment
RUN poetry config virtualenvs.create false

# Install Python dependencies using Poetry (without dev dependencies)
RUN poetry install --no-interaction --no-ansi --without dev


# Set Python path to include the app directory
ENV PYTHONPATH="/app"

# Expose the port that FastAPI will run on
EXPOSE 8000

# Set environment variables
ENV PYTHONUNBUFFERED=1

# Command to run the FastAPI app
CMD ["poetry", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
