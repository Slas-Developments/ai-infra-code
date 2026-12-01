# CRUD async de productos

Ejemplo ejecutable del patrón Service–Repository de SLAS. El router registra el CRUD bajo `/api/v1/products` y aplica permisos de lectura o escritura con dependencias. El Repository acota cada consulta al propietario y el Service delimita las transacciones. La API valida y filtra los datos con Pydantic. SQLAlchemy mantiene el estado persistente.

| Abre | Para ver |
|---|---|
| [app/main.py](app/main.py) | Registro del middleware HTTP y del router de versión |
| [app/api/v1/products.py](app/api/v1/products.py) | Cinco operaciones y dependencias de permisos |
| [app/api/dependencies.py](app/api/dependencies.py) | Resolución de identidad y una AsyncSession por petición |
| [app/services/products.py](app/services/products.py) | Transacciones y resultados independientes de la sesión |
| [app/repositories/products.py](app/repositories/products.py) | Consultas por propietario y escrituras async |
| [tests/test_products.py](tests/test_products.py) | CRUD, 401, 403, acceso ajeno, validación, middleware y rollback |

El middleware genera un identificador nuevo por petición y lo incluye en las respuestas normales y en los errores HTTP manejados. En FastAPI, `app.middleware("http")` se registra en la aplicación. Los permisos específicos del recurso se expresan con `Depends` en las rutas de productos.

El router usa los nombres de acciones de Laravel SLAS. `index` llama a `get_paginated`, `show` a `find_by_id`, `store` a `create`, `update` a `update` y `destroy` a `delete`. Las rutas se nombran como `v1.products.index`. Las clases `ProductStoreRequest`, `ProductUpdateRequest` y `ProductResource` son schemas Pydantic.

El [handler tipado](app/api/exception_handlers.py) convierte `ProductNotFoundException` en 404. El handler general devuelve 500 y registra el tipo de error junto al identificador de la petición. El Service revierte las escrituras fallidas con el gestor de transacción.

Desde esta carpeta, con Python 3.11+ y uv:

```sh
uv run --isolated --no-project --with-requirements requirements.txt python -B -m pytest -p no:cacheprovider
```

La suite arranca la aplicación ASGI en proceso y usa una base SQLite temporal por prueba. Los tokens de prueba solo existen en la fixture. En un proyecto real, conecta el verificador de credenciales del proyecto en `create_app()`, gestiona el esquema con Alembic y prueba la persistencia contra el mismo motor que producción. SQLite demuestra el flujo del ejemplo. Las pruebas de PostgreSQL deben cubrir sus constraints, bloqueos y concurrencia reales.

Ejecuta este ejemplo con `TEST_DATABASE_URL` sin definir. Al arrancar, pytest rechaza cualquier URL explícita antes de ejecutar fixtures. El motor se construye siempre con la URL SQLite temporal generada para la prueba. Una prueba relanza pytest con la URL de trabajo como destino de test y verifica que sale con error sin crear el archivo de trabajo.

[Middleware de FastAPI](https://fastapi.tiangolo.com/tutorial/middleware/) · [Pruebas async en FastAPI](https://fastapi.tiangolo.com/advanced/async-tests/) · [SQLAlchemy asyncio](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html)
