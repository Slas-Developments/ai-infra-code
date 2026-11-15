---
paths:
  - "resources/js/components/**"
---
<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-core:sync -->
# Componentes del monolito

- Capas: `components/ui/` → `components/` → `components/modules/` → `modules/{module}/components/`.
- Un nivel nunca importa de uno más específico (ni de `pages/` ni de `modules/`).
- `components/ui/`: primitivos sin dominio. Sin `router`, `usePage()`, `useForm` ni tipos de dominio.
- `components/modules/`: solo lo que usan dos o más módulos; lo de un módulo va en `modules/{module}/`.
- Antes de crear un componente, búscalo en `components/ui/` y `components/modules/`; no dupliques.
- Construye sobre los primitivos de la librería de UI del proyecto; no los reimplementes.
- Archivos en la convención de nombres del proyecto (kebab-case por defecto).
- No reorganices componentes del starter kit salvo que la tarea lo pida.
- Sin URLs a mano: los componentes que navegan reciben el helper de Wayfinder o la URL por props.
- Colores solo con tokens del tema; sin hex ni `.css` nuevo.
- Detalle: `slas-inertia:frontend-architecture` y `slas-react:react-composition`.
