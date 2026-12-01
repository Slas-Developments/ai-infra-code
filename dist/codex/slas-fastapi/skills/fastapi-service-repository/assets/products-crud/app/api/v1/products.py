from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, status

from app.api.dependencies import Principal, get_product_service, require_permission
from app.api.v1.schemas.products import ProductResource, ProductStoreRequest, ProductUpdateRequest
from app.services.products import ProductResult, ProductService

router = APIRouter(prefix="/products", tags=["products"])
Reader = Annotated[Principal, Depends(require_permission("products:read"))]
Writer = Annotated[Principal, Depends(require_permission("products:write"))]
Service = Annotated[ProductService, Depends(get_product_service)]
ProductId = Annotated[int, Path(gt=0)]


@router.get("", name="v1.products.index", response_model=list[ProductResource])
async def index(
    actor: Reader,
    service: Service,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[ProductResult]:
    return await service.get_paginated(actor.user_id, limit, offset)


@router.post(
    "", name="v1.products.store", response_model=ProductResource, status_code=status.HTTP_201_CREATED,
)
async def store(payload: ProductStoreRequest, actor: Writer, service: Service) -> ProductResult:
    return await service.create(actor.user_id, payload.name)


@router.get("/{product_id}", name="v1.products.show", response_model=ProductResource)
async def show(product_id: ProductId, actor: Reader, service: Service) -> ProductResult:
    return await service.find_by_id(actor.user_id, product_id)


@router.put("/{product_id}", name="v1.products.update", response_model=ProductResource)
async def update(
    product_id: ProductId, payload: ProductUpdateRequest, actor: Writer, service: Service,
) -> ProductResult:
    return await service.update(actor.user_id, product_id, payload.name)


@router.delete(
    "/{product_id}", name="v1.products.destroy", status_code=status.HTTP_204_NO_CONTENT,
)
async def destroy(product_id: ProductId, actor: Writer, service: Service) -> None:
    await service.delete(actor.user_id, product_id)
