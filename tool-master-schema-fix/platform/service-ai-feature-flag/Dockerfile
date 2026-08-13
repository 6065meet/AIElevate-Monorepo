FROM python:3.14-slim-bookworm

WORKDIR /app

RUN apt-get update \
    && apt-get install -y gcc \
    && rm -rf /var/lib/apt/lists/*

RUN pip install --no-cache-dir virtualenv==20.34.0 \
    && pip install --no-cache-dir poetry==2.2.1

COPY ./service-ai-feature-flag /app
COPY ./library-python-common /library-python-common

RUN poetry config virtualenvs.create false
RUN poetry install --no-interaction --no-ansi

EXPOSE 8000

ENV PYTHONUNBUFFERED=1

CMD ["poetry", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--timeout-graceful-shutdown", "45"]
