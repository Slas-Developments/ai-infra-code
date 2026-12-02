---
trigger: glob
description: "Regla SLAS: Arquitectura FastAPI. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "app/**/*.py, src/app/**/*.py"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-fastapi:fastapi-architecture.md — no editar -->

Regla SLAS: Arquitectura FastAPI. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Arquitectura FastAPI

Detalle en `fastapi-service-repository`.

- Un APIRouter por recurso. Regístralo en su versión y declara schemas de entrada y salida.
- Router delgado y sin SQLAlchemy. Service con reglas y transacciones, sin dependencias HTTP. Repository como frontera de consultas y sin commit propio.
- Materializa resultados antes de salir de persistencia. Acota los listados y carga explícitamente las relaciones necesarias.
- Usa la misma sesión para los repositorios de una transacción y una AsyncSession distinta por tarea concurrente.
