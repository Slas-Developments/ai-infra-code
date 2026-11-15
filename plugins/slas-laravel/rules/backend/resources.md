---
paths:
  - "app/Http/Resources/**/*.php"
---
<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-core:sync -->
# API Resources (contrato público)

Detalle: `slas-laravel:api-contract`.

- El Resource **es** el contrato con los clientes en producción: cambiarlo puede romperlos.
- En una versión publicada nunca renombres, elimines ni cambies el tipo o la forma de un campo: abre versión nueva.
- Añadir un campo es seguro; quitar o renombrar no.
- Vive en la carpeta de su versión (`Resources/V{n}/`); nunca sin versión.
- Lista explícita de campos; nunca `parent::toArray()` ni `$this->resource->toArray()`.
- Sin secretos ni columnas internas (passwords, tokens, auditoría sensible, IDs innecesarios).
- Relaciones con `whenLoaded()`; condicionales con `when()` / `whenNotNull()`.
- Tipos estables: IDs siempre del mismo tipo, booleanos `true`/`false`, fechas ISO 8601, montos sin `float`.
- Enums como su `value` estable, no como etiqueta traducida.
- Claves en `snake_case` en toda la API.
- La Collection da forma al payload completo; el Controller no usa `->additional([...])`.
- No crees un Resource que expone los mismos campos que otro existente del mismo modelo: reutilízalo.
- Todo cambio en un Resource se refleja en el `assertJsonStructure` de sus tests.
