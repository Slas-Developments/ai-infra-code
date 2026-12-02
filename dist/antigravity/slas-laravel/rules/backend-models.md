---
trigger: glob
description: "Regla SLAS: Models. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "app/Models/**/*.php"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-laravel:backend-models.md — no editar -->

Regla SLAS: Models. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Models

Detalle: `service-repository` → "Model".

- Solo atributos de Eloquent, `casts()`, relaciones y traits (`SoftDeletes`, `HasFactory`).
- Cero lógica de negocio: sin scopes de dominio, queries ni accessors con reglas (salvo excepciones del `project-profile`).
- Lista blanca explícita de asignación masiva; prohibido `$guarded = []` y `#[Guarded([])]`.
- Si la versión de Laravel tiene atributos de Eloquent (`#[Fillable]`, `#[Hidden]`…), los modelos nuevos los usan.
- Al tocar un modelo existente, sigue la forma que indique el perfil.
- `casts()` como método, nunca `protected $casts`; castea cada columna (IDs, fechas, decimales, booleanos, enums, `hashed`).
- Columna nueva: en la lista blanca, en `casts()` y en el docblock `@property` (si el proyecto usa PHPStan).
- Secretos ocultos (`password`, tokens, códigos) y lo que exija el perfil.
- Relaciones con tipo de retorno explícito (`BelongsTo`, `HasMany`…).
- Orden: traits → `casts()` → relaciones.
- Enums de PHP para valores de dominio; nunca comparar estados con strings.
- Con `SoftDeletes`, el `cascade` de la BD no se dispara: la limpieza va explícita en el Service.
