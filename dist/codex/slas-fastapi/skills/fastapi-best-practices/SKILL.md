---
name: fastapi-best-practices
description: "Aplica las convenciones Python de SLAS a APIs FastAPI. Úsala al definir contratos HTTP, errores, configuración, consultas async o migraciones Alembic."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-fastapi:fastapi-best-practices — no editar -->

# Convenciones Python y FastAPI

- Sigue las versiones y herramientas del perfil. Usa módulos y funciones `snake_case` y tipos en las fronteras. Aplica los nombres REST de `fastapi-service-repository`. Reutiliza configuración, paginación y manejo de errores existentes.
- Conserva método, ruta, tipos, campos, status, formato de errores y paginación en las versiones publicadas. Verifica el contrato OpenAPI. Para cambios incompatibles, planifica otra versión. En un PATCH distingue campos omitidos de un `null` explícito.
- Declara los schemas HTTP con Pydantic y la salida con anotación de retorno o `response_model`. Proyecta campos sensibles fuera del contrato. Usa handlers centralizados para traducir excepciones de negocio y registrar fallas inesperadas sin exponer datos internos.
- Declara permisos en dependencias HTTP cuando el alcance es general. Aplica también autorización por recurso y aislamiento por usuario o tenant al resolver objetos.
- Usa I/O compatible con el modelo de concurrencia del proyecto. En `async def`, usa clientes async o saca el trabajo bloqueante del event loop. Carga relaciones necesarias antes de serializar y evita N+1. Acota tamaño de páginas, tiempos de espera y pool de conexiones.
- Usa Alembic para cambios de esquema. Revisa revisiones autogeneradas, prueba el upgrade con datos existentes y usa cambios compatibles por etapas para despliegues graduales. Ejecuta las migraciones en un paso dedicado del despliegue.
- Usa configuración tipada y secretos externos al repositorio. Registra información operativa sin incluir tokens ni payloads sensibles.

[Modelos de respuesta](https://fastapi.tiangolo.com/tutorial/response-model/) · [Alembic](https://alembic.sqlalchemy.org/en/latest/tutorial.html)
