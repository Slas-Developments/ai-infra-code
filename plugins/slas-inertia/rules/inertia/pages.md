---
paths:
  - "resources/js/pages/**"
---
<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-core:sync -->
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
- Detalle: `slas-inertia:inertia-contract` y `slas-inertia:frontend-architecture`.
