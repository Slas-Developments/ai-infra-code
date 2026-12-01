import logging

from fastapi import Request, status
from fastapi.responses import JSONResponse

from app.services.products import ProductNotFoundException

logger = logging.getLogger(__name__)


async def product_not_found(
    _request: Request, _exception: ProductNotFoundException,
) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content={"detail": "Product not found"},
    )


async def internal_server_error(request: Request, exception: Exception) -> JSONResponse:
    request_id = getattr(request.state, "request_id", None)
    logger.error(
        "Unhandled API error: type=%s request_id=%s",
        type(exception).__name__,
        request_id,
    )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal Server Error"},
        headers={"X-Request-ID": request_id} if request_id else None,
    )
