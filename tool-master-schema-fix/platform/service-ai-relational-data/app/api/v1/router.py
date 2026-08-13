"""API v1 router."""

import logging

from fastapi import APIRouter

from app.api.v1.endpoints import data, product_setup, status, transactions

logger = logging.getLogger(__name__)

api_router = APIRouter()

api_router.include_router(status.router, tags=["status"])
api_router.include_router(product_setup.router)
api_router.include_router(data.router)
api_router.include_router(transactions.router)
