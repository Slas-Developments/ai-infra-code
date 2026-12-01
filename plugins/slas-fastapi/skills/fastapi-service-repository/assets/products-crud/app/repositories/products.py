from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.product import Product


class ProductRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def find_by_id(self, owner_id: int, product_id: int) -> Product | None:
        statement = select(Product).where(
            Product.owner_id == owner_id,
            Product.id == product_id,
        )
        return await self.session.scalar(statement)

    async def search(self, owner_id: int, limit: int, offset: int) -> list[Product]:
        statement = (
            select(Product)
            .where(Product.owner_id == owner_id)
            .order_by(Product.id)
            .limit(limit)
            .offset(offset)
        )
        return list(await self.session.scalars(statement))

    async def create(self, owner_id: int, name: str) -> Product:
        product = Product(owner_id=owner_id, name=name)
        self.session.add(product)
        await self.session.flush()
        return product

    def update(self, product: Product, name: str) -> None:
        product.name = name

    async def delete(self, product: Product) -> None:
        await self.session.delete(product)
