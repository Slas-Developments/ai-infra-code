---
trigger: glob
description: "Regla SLAS: Tests de FastAPI. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "tests/**/*.py"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-fastapi:fastapi-testing.md — no editar -->

Regla SLAS: Tests de FastAPI. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Tests de FastAPI

Detalle en `fastapi-testing`.

- Cubre status y contrato, validación, autenticación y autorización según el endpoint. Verifica en BD los efectos de las escrituras.
- Prueba reglas del Service con fakes y persistencia con el motor de producción en una base aislada.
- Restaura los overrides, aísla datos y sustituye llamadas a servicios externos.
