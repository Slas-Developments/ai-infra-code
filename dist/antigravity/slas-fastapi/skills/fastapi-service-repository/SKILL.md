---
name: fastapi-service-repository
description: "Organiza módulos API de SLAS con APIRouter por recurso, schemas Pydantic, Service, Repository y modelos SQLAlchemy. Úsala al crear o cambiar endpoints, reglas de negocio, consultas o transacciones en FastAPI."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-fastapi:fastapi-service-repository — no editar -->

# Service–Repository en FastAPI

Lee primero el perfil y el módulo de referencia. Este es el equivalente de Laravel SLAS para APIs Python.

Si necesitas un módulo canónico para implementar un CRUD async, consulta el [ejemplo de productos](assets/products-crud/README.md). Incluye APIRouter, dependencias de permisos, middleware y pruebas de rollback.

| Laravel SLAS | FastAPI SLAS |
|---|---|
| Grupo de rutas y acción de Controller | APIRouter y función decorada |
| Form Request y API Resource | Schemas de entrada y salida de Pydantic |
| DTO y QueryFilter | Tipos internos y filtros tipados cuando hacen falta |
| Service y DB::transaction | Service y gestor de transacción |
| Repository y Eloquent Model | Repository y modelo SQLAlchemy |

```text
app/
├── main.py
├── api/
│   ├── dependencies.py
│   └── v1/
│       ├── router.py
│       ├── orders.py
│       └── schemas/orders.py
├── services/orders.py
├── repositories/orders.py
├── models/order.py
└── db.py
migrations/versions/
tests/
```

Usa la raíz existente del proyecto (por ejemplo, `app/` o `src/app/`). Mantén HTTP y schemas versionados. Comparte Service, Repository y ORM entre versiones. Crea archivos y paquetes a medida que tengan responsabilidades reales.

## Nombres de un recurso

| Acción en el router | Método del Service | Método del Repository |
|---|---|---|
| `index` | `get_paginated` | `search` |
| `show` | `find_by_id` | `find_by_id` |
| `store` | `create` | `create` |
| `update` | `update` | `update` |
| `destroy` | `delete` | `delete` |

El router equivale al Controller de Laravel y usa funciones decoradas en el módulo del recurso. Nombra las rutas `v{n}.{recurso}.{accion}`, por ejemplo `v1.products.index`. Usa `snake_case` en funciones y `PascalCase` en clases singulares como `ProductService`, `ProductRepository`, `ProductStoreRequest`, `ProductUpdateRequest`, `ProductResource` y `ProductNotFoundException`. Usa verbos de negocio para acciones fuera del CRUD, como `approve_order`. Los nombres de permisos siguen el perfil del proyecto.

## Límites

- **Router.** Usa un `APIRouter` por recurso, con su prefijo y etiqueta, por ejemplo `/orders`. El router de versión reúne los routers con `include_router()`. Registra el prefijo `/api/v1` una sola vez. Las funciones validan HTTP, obtienen identidad y permisos con dependencias, delegan al Service y devuelven un schema explícito.
- **Schemas.** Valida tipos, formatos y coherencia entre campos sin I/O. Convierte a parámetros tipados o DTO interno inmutable cuando el caso de uso tenga una forma distinta del contrato HTTP. El Service recibe datos validados y el actor que requiere la operación. Autoriza el acceso a cada recurso donde esté disponible el contexto necesario.
- **Service.** Define reglas de negocio, coordina repositorios y delimita cada escritura atómica. Se comunica con errores de negocio y tipos Python, sin depender de FastAPI. Coordina efectos externos tras confirmar la escritura o persiste un outbox en la misma transacción si la entrega debe ser durable.
- **Repository.** Ejecuta filtros, orden estable, paginación y consultas SQLAlchemy. Devuelve resultados materializados o una página tipada. Mantén `Select`, sesiones y carga de relaciones dentro de persistencia. Puede hacer `flush()` si necesita un ID o validar restricciones. El commit queda bajo el gestor de transacciones, no en repositorios individuales. Usa `Protocol` cuando aporte un contrato útil para sustituir implementaciones o probar con un fake.
- **Modelo.** Declara columnas, constraints y relaciones. Define nombres en `snake_case` para tablas y columnas, y clases en `PascalCase`. El schema de salida expone los campos públicos.
- **Composición.** `Depends` conecta Service, repositorios y sesión en la frontera HTTP. Una operación atómica comparte la sesión entre sus repositorios. Si es async, cada tarea concurrente usa su propia `AsyncSession`. Confirma la escritura antes de responder con éxito. Cierra los recursos aunque falle la operación.

## Manejo de excepciones

- Aplica autenticación y permisos en dependencias antes de ejecutar la acción. El Service lanza una excepción de dominio si corresponde. Un handler tipado traduce esa excepción al status definido en el contrato.
- El Service usa `async with` para confirmar la transacción o revertirla al fallar. Usa `try/except` cuando haya recuperación o traducción concreta. Captura el tipo específico como `exception` y usa `raise` para propagar o `raise ... from exception` para traducir.
- El handler general de HTTP cumple el papel del `catch (Exception $exception)` del Controller. Devuelve un 500 genérico y registra contexto seguro. Conserva los 401, 403 y 404 de sus respectivos handlers. Deja que el Repository propague errores al Service.

## Checklist

- [ ] Contrato y permisos definidos. Router versionado y registrado.
- [ ] Acciones REST y nombres de rutas coherentes. Excepciones de dominio con handler tipado.
- [ ] Negocio y transacción en Service. SQL en Repository. Respuesta con schema explícito.
- [ ] Tests de la operación y, si aplica, revisión Alembic compatible con el despliegue.

[APIRouter](https://fastapi.tiangolo.com/tutorial/bigger-applications/) · [Dependencias](https://fastapi.tiangolo.com/tutorial/dependencies/) · [SQLAlchemy asyncio](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html)
