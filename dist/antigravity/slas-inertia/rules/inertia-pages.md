---
trigger: glob
description: "Regla SLAS: Páginas Inertia. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "resources/js/pages/**"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-inertia:inertia-pages.md — no editar -->

Regla SLAS: Páginas Inertia. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Páginas Inertia

- Cada página declara un `PageProps` con nombre que coincide con lo que envía `Inertia::render`.
- Prop enviada = prop declarada. Si cambias una, cambia el Controller en el mismo cambio.
- Cero `any`; nunca `Record<string, unknown>` como tipo de props.
- Listados paginados con el genérico de paginador del proyecto, nunca `T[]`.
- Nullables `T | null`; decimales y montos como `string`; estados como unión del enum PHP.
- Props diferidas u opcionales tipadas con `?` y con skeleton o estado vacío.
- La página solo orquesta: importa y compone; la lógica vive en `modules/{module}/hooks/`.
- Sin sub-componentes definidos en la página; los propios van en su carpeta `components/`.
- Configuración (filtros, columnas) fuera del componente o memoizada.
- Rutas solo con helpers de Wayfinder (`@/actions`, `@/routes`); nunca URLs a mano ni `route()`.
- El frontend no envía `per_page`; al filtrar, la página vuelve a 1.
- Shared props leídas con `usePage` tipado y declaradas en el tipo compartido.
- Formularios con la API de Inertia de la versión instalada: `processing` y `errors` por campo.
- En Inertia v3: sin `axios`, sin `router.cancel()`, sin eventos `invalid`/`exception`.
- Estados `loading`, `error` y `empty` cubiertos.
- Detalle: `inertia-contract` y `frontend-architecture`.
