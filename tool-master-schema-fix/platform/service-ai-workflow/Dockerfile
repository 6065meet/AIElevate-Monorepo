# Use official Python image as the base image
FROM python:3.14-slim
 
# Set the working directory in the container
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends gcc \
    && rm -rf /var/lib/apt/lists/*


# Install Poetry with specific version and pre-install compatible virtualenv
RUN pip install --no-cache-dir virtualenv==20.38.0 \
    && pip install --no-cache-dir poetry==2.2.1

# Copy Poetry config files for dependency installation
COPY ./service-ai-workflow /app/service-ai-workflow
COPY ./library-python-common /app/library-python-common
COPY ./library-schemas-common /app/library-schemas-common


WORKDIR /app/service-ai-workflow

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
# Force all Python allocations through glibc malloc so that malloc_trim(0)
# can return freed pages to the OS. Without this, pymalloc arenas are never
# reclaimed and RSS grows monotonically under load.
ENV PYTHONMALLOC=malloc
 
# Command to run the FastAPI app (using Poetry's environment)
CMD ["poetry", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--timeout-graceful-shutdown", "30"]
