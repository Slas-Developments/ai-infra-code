---
paths:
  - "tests/**/*.py"
---
<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-core:sync -->
# Tests de FastAPI

Detalle en `slas-fastapi:fastapi-testing`.

- Cubre status y contrato, validación, autenticación y autorización según el endpoint. Verifica en BD los efectos de las escrituras.
- Prueba reglas del Service con fakes y persistencia con el motor de producción en una base aislada.
- Restaura los overrides, aísla datos y sustituye llamadas a servicios externos.
