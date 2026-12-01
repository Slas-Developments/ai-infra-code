from collections.abc import AsyncIterator, Awaitable, Callable
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.products import ProductRepository
from app.services.products import ProductService


@dataclass(frozen=True, slots=True)
class Principal:
    user_id: int
    permissions: frozenset[str]


ResolveToken = Callable[[str], Awaitable[Principal | None]]
bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> Principal:
    if credentials is not None:
        resolve_token: ResolveToken = request.app.state.resolve_token
        principal = await resolve_token(credentials.credentials)
        if principal is not None:
            return principal
    raise HTTPException(401, "Authentication required", headers={"WWW-Authenticate": "Bearer"})


def require_permission(permission: str) -> Callable[..., Principal]:
    def check(principal: Annotated[Principal, Depends(get_current_user)]) -> Principal:
        if permission not in principal.permissions:
            raise HTTPException(403, "Insufficient permissions")
        return principal

    return check


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    async with request.app.state.sessions() as session:
        yield session


def get_product_service(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProductService:
    return ProductService(ProductRepository(session), session.begin)
