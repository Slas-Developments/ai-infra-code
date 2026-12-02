---
trigger: glob
description: "Regla SLAS: Controllers. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "app/Http/Controllers/**/*.php"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-laravel:backend-controllers.md — no editar -->

Regla SLAS: Controllers. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Controllers

Detalle: `service-repository` (y su referencia del stack).

- Delgado: autoriza, construye el DTO o el QueryFilter, llama al Service y responde. Cero lógica de negocio.
- Nunca Eloquent (`Model::where()`, `::find()`) ni un Repository inyectado: solo Services.
- Nunca `$request->validate()`: siempre un Form Request.
- Nunca pasa el `Request` al Service: DTOs, filtros tipados, primitivos o `$request->user()`.
- Autorización en cada acción: `abort_if(! $request->user()->can('...'), 403)`, Policy, o `authorize()` del Form Request (sin repetirla).
- La autorización va fuera del `try`: un 403 nunca es un 500 ni un toast.
- `try/catch (Exception $exception)` en todas las acciones, lecturas incluidas, con `use Exception;`.
- El `catch` genérico loguea dos líneas (`getMessage()` y `getTraceAsString()`) y responde con mensaje traducido.
- Excepciones de dominio (`{Module}NotFoundException`, base de la API) en un `catch` tipado **antes** del genérico.
- Monolito: GET → `Inertia::render()`; mutaciones → redirect con flash `__('messages.*')`. Nunca `response()->json()`.
- API: Resource/Collection de su versión o el trait de respuestas; nunca modelos crudos ni `response()->json([...])`.
- API: `store` responde `201` explícito; códigos con `Response::HTTP_*`, nunca números mágicos.
- Dependencias por constructor `private readonly`; tipo de retorno en cada acción.
- `$request->user()` en vez de `Auth::user()`, salvo que el `project-profile` fije otro estilo.
- Acción única fuera del CRUD → controller invocable (`__invoke`).
- La única clase que se instancia con `new` aquí es el QueryFilter.
