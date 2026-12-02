from collections.abc import Callable
from contextlib import AbstractAsyncContextManager
from dataclasses import dataclass

from app.models.product import Product
from app.repositories.products import ProductRepository


class ProductNotFoundException(Exception):
    pass


@dataclass(frozen=True, slots=True)
class ProductResult:
    id: int
    name: str

    @classmethod
    def from_product(cls, product: Product) -> "ProductResult":
        return cls(id=product.id, name=product.name)


class ProductService:
    def __init__(
        self,
        products: ProductRepository,
        transaction: Callable[[], AbstractAsyncContextManager[object]],
    ) -> None:
        self.products = products
        self.transaction = transaction

    async def find_by_id(self, owner_id: int, product_id: int) -> ProductResult:
        return ProductResult.from_product(await self._find_product(owner_id, product_id))

    async def get_paginated(self, owner_id: int, limit: int, offset: int) -> list[ProductResult]:
        products = await self.products.search(owner_id, limit, offset)
        return [ProductResult.from_product(product) for product in products]

    async def create(self, owner_id: int, name: str) -> ProductResult:
        async with self.transaction():
            product = await self.products.create(owner_id, name)
            return ProductResult.from_product(product)

    async def update(self, owner_id: int, product_id: int, name: str) -> ProductResult:
        async with self.transaction():
            product = await self._find_product(owner_id, product_id)
            self.products.update(product, name)
            return ProductResult.from_product(product)

    async def delete(self, owner_id: int, product_id: int) -> None:
        async with self.transaction():
            product = await self._find_product(owner_id, product_id)
            await self.products.delete(product)

    async def _find_product(self, owner_id: int, product_id: int) -> Product:
        product = await self.products.find_by_id(owner_id, product_id)
        if product is None:
            raise ProductNotFoundException
        return product
