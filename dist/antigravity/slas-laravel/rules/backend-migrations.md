---
trigger: glob
description: "Regla SLAS: Migraciones. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "database/migrations/**/*.php"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-laravel:backend-migrations.md — no editar -->

Regla SLAS: Migraciones. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Migraciones

Detalle: `lupa-laravel` → `references/migrations.md`.

- **Solo aditivas.** Nunca edites una migración ya mergeada o ejecutada en QA/producción: crea una nueva.
- Nunca una columna `NOT NULL` sin `default()` en una tabla que ya tiene datos: `nullable()` o `default()`.
- Nunca renombres una columna o tabla en un paso: añadir → migrar datos → actualizar código → eliminar después.
- Nunca elimines una columna que el código (o un Resource publicado) todavía usa.
- Antes de un `unique` sobre una tabla con datos, contempla duplicados y `null`.
- Nada de cambios de tipo que puedan truncar o perder datos.
- `down()` siempre presente y revirtiendo de verdad lo que hace `up()`.
- Sin modelos Eloquent ni lógica de negocio: para mover datos, Query Builder.
- FKs con `onDelete` explícito; índices en FKs y en columnas que se filtran u ordenan.
- Tablas en plural `snake_case`; columnas `snake_case`; FKs `{singular}_id`; booleanos `is_`/`has_`; fechas `_at`.
- Nombre del archivo: `{timestamp}_{verbo}_{objeto}_table.php`, describiendo la operación.
- **Nunca ejecutes** `migrate`, `migrate:fresh`, `migrate:rollback` ni `db:seed`: escribe el archivo y pide a la persona que lo corra.
