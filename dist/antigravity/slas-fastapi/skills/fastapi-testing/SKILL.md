---
name: fastapi-testing
description: "Diseña y ejecuta pruebas pytest para APIs FastAPI de SLAS. Cubre contrato HTTP, autenticación, permisos, reglas de negocio, persistencia, rollback y migraciones."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-fastapi:fastapi-testing — no editar -->

# Testing de FastAPI con pytest

Sigue los comandos del perfil y el módulo canónico. Si el proyecto está empezando, organiza por `tests/unit/`, `tests/integration/` y `tests/feature/v1/`. Usa archivos `test_*.py`, fixtures para ciclo de vida y factories o builders para datos de negocio.

Para ver un caso ejecutable, consulta las [pruebas async del CRUD de productos](../fastapi-service-repository/assets/products-crud/tests/test_products.py).

| Nivel | Qué verificar |
|---|---|
| Feature | Monta la aplicación real. Asegura status y forma del JSON, validación, caso sin autenticación y caso sin permiso cuando corresponda. Cubre acceso a recursos ajenos y verifica el estado persistido en escrituras. |
| Unit | Prueba reglas del Service con fakes de persistencia. Afirma resultados, errores y efectos observables. |
| Integración | Prueba SQL, constraints, rollback y concurrencia relevante contra el mismo motor que producción, en una base aislada. Verifica el upgrade de Alembic en cambios de esquema. |

- Usa `TestClient` como context manager para tests síncronos. Si el test necesita esperar I/O async, usa `httpx.AsyncClient` con `ASGITransport` y el runner async del proyecto (AnyIO o pytest-asyncio). Si la app depende de lifespan, arráncalo explícitamente en la fixture async porque `ASGITransport` no lo ejecuta.
- Usa `app.dependency_overrides` para acoplar la app a recursos aislados o sustituir integraciones. Restaura los overrides al salir de la fixture. Mantén autenticación y autorización reales en los casos que verifican esos mecanismos.
- Simula servicios externos y controla reloj, aleatoriedad y cuentas de prueba cuando afecten el resultado. Ejecuta primero el archivo o nodo pytest afectado y después el conjunto correspondiente al cambio.
- Para capacidad, prueba en un entorno autorizado con tráfico representativo, tasa de solicitudes, p95/p99, errores y saturación. Una prueba HTTP funcional no acredita concurrencia de producción.

## Base de datos exclusiva de pruebas

- Usa una base dedicada o efímera de test, igual que Pest y PHPUnit en Laravel SLAS. Configura una URL de pruebas explícita (por ejemplo, `TEST_DATABASE_URL`), credenciales limitadas a esa base y datos creados por fixtures o factories. Apunta las sesiones de la aplicación, las fixtures y las migraciones de test a ese destino.
- Antes de conectar o ejecutar migraciones, fixtures o limpieza, comprueba el destino efectivo de pytest. Si falta la configuración de test o no puedes confirmar el aislamiento, detén la ejecución. La suite jamás debe recurrir a la base de trabajo, QA o producción.
- Aísla los datos por prueba mediante transacciones o reinicio controlado de la base de test. Para comprobar commits y rollbacks reales, usa una estrategia que permita consultar el estado persistido desde una sesión independiente de la petición.

## Rollback obligatorio en store, update y destroy

Cada acción de escritura debe tener una prueba que fuerce un fallo inesperado después de que la escritura llegue a la base, por ejemplo después del `flush()` y antes del `commit`.

1. Ejecuta la petición real y comprueba que devuelve `500` con un error genérico.
2. Abre una sesión nueva después de la respuesta y consulta directamente la base de test.
3. En `store`, verifica que el registro no existe. En `update`, verifica que se conservan los valores originales. En `destroy`, verifica que el registro sigue existiendo con sus datos originales. Si la operación toca varias tablas, verifica también que no quedaron escrituras parciales.

[Pruebas async](https://fastapi.tiangolo.com/advanced/async-tests/) · [Overrides de dependencias](https://fastapi.tiangolo.com/advanced/testing-dependencies/)
