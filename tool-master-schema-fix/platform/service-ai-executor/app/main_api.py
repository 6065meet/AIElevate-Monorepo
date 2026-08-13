"""FastAPI entrypoint for executor service APIs."""

from fastapi import FastAPI
from fastapi.concurrency import asynccontextmanager

from app.api.v1.endpoints import executions, executor, metrics
from app.runtime.app_runtime import close_app_runtime, init_app_runtime


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize and close queue-service runtime resources."""
    await init_app_runtime()
    try:
        yield
    finally:
        await close_app_runtime()


app = FastAPI(title="Executor Service", version="1.0.0", lifespan=lifespan)
app.include_router(executions.router)
app.include_router(executor.router)
app.include_router(metrics.router)
