---
trigger: glob
description: "Regla SLAS: Form Requests. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "app/Http/Requests/**/*.php"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-laravel:backend-requests.md — no editar -->

Regla SLAS: Form Requests. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Form Requests

Detalle: `service-repository` → "Validaciones de negocio".

- `rules()` valida tipo, formato y existencia de cada campo por separado.
- Validaciones que combinan campos o consultan estado → `withValidator()`, nunca en `rules()`.
- Una regla de negocio por método privado `validate{Aspecto}(Validator $validator): void`.
- El closure de `after()` solo llama a esos métodos; nada de lógica inline.
- Cada método hace `return` temprano si su campo falta o ya tiene error (`$validator->errors()->has()`).
- Puede leer estado con `app(RepoInterface::class)`; nunca escribe ni muta nada.
- `authorize()` devuelve `true` si el Controller autoriza, o verifica el permiso/Policy (y el Controller no lo repite).
- Reglas compartidas entre Store y Update en un Concern del módulo; nunca copiadas.
- Mensajes traducidos con `__()`, en el idioma del proyecto; nunca strings hardcodeados.
- Valores de enums con `Rule::enum()`, coherentes con el enum de PHP.
- Endpoint ya publicado: un campo nuevo entra como opcional; volverlo `required` rompe a los clientes.
- API: el Form Request vive en la carpeta de su versión (`Requests/V{n}/`).
- Sin `try/catch` ni `Log::`.
