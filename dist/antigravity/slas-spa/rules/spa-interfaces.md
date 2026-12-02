---
trigger: glob
description: "Regla SLAS: Interfaces y tipos (SPA). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "src/Interfaces/**, src/types/**"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-spa:spa-interfaces.md — no editar -->

Regla SLAS: Interfaces y tipos (SPA). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Interfaces y tipos (SPA)

Detalle: `slas-spa-api-consumer` §3, §5 y §6.

- Reflejan el API Resource real del backend, no lo que la UI quisiera recibir.
- Convención: `I{Entidad}.ts` (dominio, payload, uniones) e `I{Entidad}Response.ts` (envolturas).
- El sobre genérico de la versión vigente, `ApiError` y los tipos de paginación se declaran una vez.
- Cero `any`. Lo desconocido es `unknown`.
- Nombres de campo tal cual llegan del backend (salvo conversión centralizada declarada en el profile).
- Nullable u opcional donde el backend puede omitir o enviar `null` (relaciones condicionales).
- Decimales y fechas como `string` en el wire.
- Estados y enums como unión literal, no `string`.
- Payload de escritura tipado aparte (`I{Entidad}Payload`) con solo los campos que acepta el backend.
- Tipo de formulario separado del wire type cuando difieren.
- Listados paginados con `meta` (`total`, `current_page`, `last_page`, `per_page`).
- Reutiliza o deriva (`Pick`, `Omit`) antes de duplicar una interfaz del mismo endpoint.
- No unifiques formas parecidas de endpoints distintos que evolucionan por separado.
- Interfaces de versiones distintas no se mezclan en un mismo archivo.
