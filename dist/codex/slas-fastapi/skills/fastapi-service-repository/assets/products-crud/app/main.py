from fastapi import FastAPI
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.api.dependencies import ResolveToken
from app.api.exception_handlers import internal_server_error, product_not_found
from app.api.middleware import add_request_id
from app.api.v1.router import router
from app.services.products import ProductNotFoundException


def create_app(
    sessions: async_sessionmaker[AsyncSession],
    resolve_token: ResolveToken,
) -> FastAPI:
    app = FastAPI()
    app.state.sessions = sessions
    app.state.resolve_token = resolve_token
    app.middleware("http")(add_request_id)
    app.add_exception_handler(ProductNotFoundException, product_not_found)
    app.add_exception_handler(Exception, internal_server_error)
    app.include_router(router)
    return app
