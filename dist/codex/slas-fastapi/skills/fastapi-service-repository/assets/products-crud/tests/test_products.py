import os
import subprocess
import sys
from pathlib import Path
from uuid import UUID

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event, select
from sqlalchemy.engine import URL
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.orm import Session

from app.api.dependencies import Principal
from app.db import Base
from app.main import create_app
from app.models.product import Product

PRODUCTS = "/api/v1/products"
READ = "products:read"
WRITE = "products:write"

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
async def database(tmp_path):
    url = URL.create("sqlite+aiosqlite", database=str(tmp_path / "products.db"))
    engine = create_async_engine(url)

    class ExampleSession(Session):
        pass

    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        yield async_sessionmaker(engine, sync_session_class=ExampleSession), ExampleSession
    finally:
        await engine.dispose()


@pytest.fixture
async def client(database):
    sessions, _ = database
    principals = {
        "owner": Principal(1, frozenset({READ, WRITE})),
        "other": Principal(2, frozenset({READ, WRITE})),
        "reader": Principal(1, frozenset({READ})),
        "writer": Principal(1, frozenset({WRITE})),
    }

    async def resolve_token(token: str) -> Principal | None:
        return principals.get(token)

    app = create_app(sessions, resolve_token)
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client


async def create_product(client, name="Monitor", token="owner"):
    response = await client.post(PRODUCTS, json={"name": name}, headers=auth(token))
    assert response.status_code == 201, response.text
    return response.json()


def test_pytest_stops_before_connecting_to_work_database(tmp_path):
    work_database = tmp_path / "work.db"
    work_url = URL.create("sqlite+aiosqlite", database=str(work_database)).render_as_string()
    result = subprocess.run(
        [
            sys.executable, "-B", "-m", "pytest", "-p", "no:cacheprovider",
            "tests/test_products.py::test_owner_can_create_list_read_replace_and_delete",
        ],
        cwd=Path(__file__).resolve().parents[1],
        env={**os.environ, "DATABASE_URL": work_url, "TEST_DATABASE_URL": work_url},
        capture_output=True,
        text=True,
        timeout=30,
    )

    assert result.returncode == pytest.ExitCode.USAGE_ERROR, result.stdout + result.stderr
    assert "TEST_DATABASE_URL no está permitida" in (
        result.stdout + result.stderr
    )
    assert not work_database.exists()


async def test_owner_can_create_list_read_replace_and_delete(client):
    product = await create_product(client)
    url = f"{PRODUCTS}/{product['id']}"
    assert product == {"id": product["id"], "name": "Monitor"}

    response = await client.get(PRODUCTS, headers=auth("owner"))
    assert response.status_code == 200
    assert response.json() == [product]
    UUID(response.headers["X-Request-ID"])

    response = await client.get(url, headers=auth("owner"))
    assert response.status_code == 200
    assert response.json() == product

    response = await client.put(url, json={"name": "Pantalla"}, headers=auth("owner"))
    assert response.status_code == 200
    assert response.json() == {"id": product["id"], "name": "Pantalla"}
    assert (await client.get(url, headers=auth("owner"))).json()["name"] == "Pantalla"

    response = await client.delete(url, headers=auth("owner"))
    assert response.status_code == 204
    assert response.content == b""
    assert (await client.get(url, headers=auth("owner"))).status_code == 404


@pytest.mark.parametrize("headers", [{}, auth("invalid")])
async def test_missing_or_invalid_identity_returns_401_with_request_id(client, headers):
    response = await client.get(PRODUCTS, headers=headers)
    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"
    UUID(response.headers["X-Request-ID"])


@pytest.mark.parametrize(
    ("method", "suffix", "token"),
    [
        ("GET", "", "writer"),
        ("GET", "/1", "writer"),
        ("POST", "", "reader"),
        ("PUT", "/1", "reader"),
        ("DELETE", "/1", "reader"),
    ],
)
async def test_each_operation_requires_its_permission(client, method, suffix, token):
    payload = {"json": {"name": "Monitor"}} if method in {"POST", "PUT"} else {}
    response = await client.request(
        method, PRODUCTS + suffix, headers=auth(token), **payload,
    )
    assert response.status_code == 403, response.text


async def test_other_owner_cannot_list_read_replace_or_delete_product(client):
    owned = await create_product(client)
    own = await create_product(client, name="Teclado", token="other")
    url = f"{PRODUCTS}/{owned['id']}"
    headers = auth("other")

    listing = await client.get(PRODUCTS, headers=headers)
    assert listing.status_code == 200
    assert listing.json() == [own]

    missing = await client.get(f"{PRODUCTS}/9999", headers=headers)
    assert missing.status_code == 404
    for method in ("GET", "PUT", "DELETE"):
        data = {"json": {"name": "Cambio"}} if method == "PUT" else {}
        response = await client.request(method, url, headers=headers, **data)
        assert response.status_code == 404
        assert response.json() == missing.json()

    original = await client.get(url, headers=auth("owner"))
    assert original.status_code == 200
    assert original.json() == owned


@pytest.mark.parametrize("body", [{"name": " "}, {"name": "Monitor", "owner_id": 2}])
async def test_invalid_or_unwritable_fields_return_422(client, body):
    response = await client.post(PRODUCTS, json=body, headers=auth("owner"))
    assert response.status_code == 422


async def test_store_failure_after_flush_returns_generic_500_and_rolls_back(client, database, caplog):
    sessions, sync_session_class = database
    original = await create_product(client, name="Original")
    seen_before_commit = []

    @event.listens_for(sync_session_class, "before_commit", once=True)
    def fail_before_commit(session):
        query = select(Product.name).where(Product.name == "Revertir")
        seen_before_commit.extend(session.connection().scalars(query))
        raise RuntimeError("Controlled commit failure")

    response = await client.post(
        PRODUCTS, json={"name": "Revertir"}, headers=auth("owner"),
    )

    assert response.status_code == 500
    assert response.json() == {"detail": "Internal Server Error"}
    request_id = response.headers["X-Request-ID"]
    UUID(request_id)
    assert f"type=RuntimeError request_id={request_id}" in caplog.text
    assert "Controlled commit failure" not in caplog.text
    assert seen_before_commit == ["Revertir"]
    async with sessions() as session:
        products = await session.scalars(select(Product.name))
        assert list(products) == [original["name"]]


async def test_update_failure_after_flush_returns_500_and_preserves_original_name(client, database):
    sessions, sync_session_class = database
    original = await create_product(client, name="Original")
    product_id = original["id"]
    query = select(Product.name).where(Product.id == product_id)
    names_after_flush = []

    @event.listens_for(sync_session_class, "after_flush", once=True)
    def fail_after_flush(session, _flush_context):
        names_after_flush.append(session.connection().scalar(query))
        raise RuntimeError("Controlled update failure after flush")

    response = await client.put(
        f"{PRODUCTS}/{product_id}", json={"name": "Revertir"}, headers=auth("owner"),
    )

    assert response.status_code == 500
    assert response.json() == {"detail": "Internal Server Error"}
    assert names_after_flush == ["Revertir"]
    async with sessions() as session:
        assert await session.scalar(query) == original["name"]


async def test_destroy_failure_after_flush_returns_500_and_preserves_product(client, database):
    sessions, sync_session_class = database
    original = await create_product(client, name="Original")
    product_id = original["id"]
    query = select(Product.name).where(Product.id == product_id)
    names_after_flush = []

    @event.listens_for(sync_session_class, "after_flush", once=True)
    def fail_after_flush(session, _flush_context):
        names_after_flush.append(session.connection().scalar(query))
        raise RuntimeError("Controlled destroy failure after flush")

    response = await client.delete(f"{PRODUCTS}/{product_id}", headers=auth("owner"))

    assert response.status_code == 500
    assert response.json() == {"detail": "Internal Server Error"}
    assert names_after_flush == [None]
    async with sessions() as session:
        assert await session.scalar(query) == original["name"]
