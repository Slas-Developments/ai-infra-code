---
paths:
  - "app/**/*.py"
  - "src/app/**/*.py"
---
<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-core:sync -->
# Arquitectura FastAPI

Detalle en `slas-fastapi:fastapi-service-repository`.

- Un APIRouter por recurso. Regístralo en su versión y declara schemas de entrada y salida.
- Router delgado y sin SQLAlchemy. Service con reglas y transacciones, sin dependencias HTTP. Repository como frontera de consultas y sin commit propio.
- Materializa resultados antes de salir de persistencia. Acota los listados y carga explícitamente las relaciones necesarias.
- Usa la misma sesión para los repositorios de una transacción y una AsyncSession distinta por tarea concurrente.
