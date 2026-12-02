---
trigger: glob
description: "Regla SLAS: Tests. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "tests/**/*.php"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-laravel:backend-tests.md — no editar -->

Regla SLAS: Tests. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Tests

Detalle: `pest-testing` o `testing-best-practices` (según la versión de Boost) (sintaxis de la versión instalada) y `lupa-laravel` → `references/tests.md`.

- Estructura del perfil; estándar: `tests/Feature/[V{n}/]{Module}/actions/{Module}{Action}Test.php`.
- Cada test con `->group('{module}', '{module}:{action}')` para correrlo aislado.
- Por acción: happy path + validación (422 o errores de sesión) + sin autenticar (401 o redirect) + sin permiso (403).
- Recursos de usuario: caso de recurso ajeno → 403.
- Un caso por cada regla de negocio de `withValidator()` o del Service.
- Escrituras: verifica también el estado en BD, no solo el status.
- API: `assertJsonStructure` en todo endpoint nuevo o modificado. Monolito: `assertInertia` y redirects con flash.
- Servicios externos: `Http::fake()` + `Http::preventStrayRequests()`. Nunca red real.
- Datos con factories y sus estados; crea la factory si el modelo no la tiene.
- `Event::fake()` después de crear con factory, no antes.
- Respeta la estrategia de BD global de `tests/Pest.php`; no la cambies por archivo.
- Nunca `require`/`include` de otro archivo de test: agrupa con grupos.
- Fechas: congela el tiempo (`travelTo()`) cuando la lógica depende de `now()`.
- **Nunca debilites un test para que pase**: sin relajar aserciones, `skip()`, `todo()` ni comentarlo.
- Corre lo mínimo (`--filter` o `--group`) e itera hasta verde antes de entregar.
