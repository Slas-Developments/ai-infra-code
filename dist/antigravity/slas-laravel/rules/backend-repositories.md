---
trigger: glob
description: "Regla SLAS: Repositories. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "app/Repositories/**/*.php"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-laravel:backend-repositories.md — no editar -->

Regla SLAS: Repositories. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Repositories

Detalle: `service-repository` → "Repository".

- Única capa que toca Eloquent o el Query Builder: `with()`, `where()`, `orderBy()` y `paginate()` viven aquí.
- Cada Repository implementa su `{Module}RepositoryInterface`.
- Binding con `#[Bind(Implementacion::class)]` en la interfaz; nunca registrado a mano en un ServiceProvider.
- Los `with()` comunes en un `baseQuery(): Builder` privado; nada de copiarlos método a método.
- Eager loading con columnas concretas (`'state:id,name'`) y solo de lo que la respuesta usa.
- El listado (`search(array $filters)`) devuelve un `Builder` sin paginar; el Service lo pagina.
- Cada filtro con su guarda (`if (! empty($filters['x']))`).
- Sin N+1, sin `->get()` seguido de filtrado en PHP, sin cargar todo cuando basta `count()`/`exists()`.
- Datasets grandes con `chunkById()` o `lazyById()`.
- Firmas con tipos precisos en parámetros y retorno.
- Antes de crear un método, busca si ya existe uno con la misma consulta; extiéndelo con un parámetro opcional.
- SQL crudo solo con bindings; nunca interpolando entrada del usuario.
- Nunca `try/catch` ni `Log::`: deja propagar al Service.
