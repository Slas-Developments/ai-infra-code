---
paths:
  - "app/Http/Requests/**/*.php"
---
<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-core:sync -->
# Form Requests

Detalle: `slas-laravel:service-repository` → "Validaciones de negocio".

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
