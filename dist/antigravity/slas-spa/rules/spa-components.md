---
trigger: glob
description: "Regla SLAS: Componentes y páginas (SPA). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "src/**/*.tsx"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-spa:spa-components.md — no editar -->

Regla SLAS: Componentes y páginas (SPA). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Componentes y páginas (SPA)

Detalle: `spa-architecture` §2, §5 y §8; composición en `react-composition`.

- Nunca importan el cliente HTTP ni un service: consumen el hook del módulo.
- Cero `any`. Props con `interface` nombrada; tipos de dominio importados de la carpeta de interfaces.
- La página orquesta: llama al hook y compone. No define componentes dentro de otro componente.
- Toda vista con datos cubre los tres estados: cargando, error (con reintento) y vacío.
- Errores de validación junto a su campo; botón de guardar deshabilitado mientras `isSaving`.
- Primitivos de UI sin datos, sin services, sin hooks ni contextos de dominio: todo por props.
- Busca el primitivo existente antes de crear uno; si no encaja, se extiende por props.
- Componente usado por dos módulos sube a la carpeta compartida.
- Navegación con el router (`Link`, `useNavigate`); nunca `window.location` ni `<a href>` interno.
- El usuario y los permisos se leen del contexto de auth, nunca del almacenamiento.
- Gating de acciones sensibles con el helper del proyecto (el backend autoriza igual).
- Sin `dangerouslySetInnerHTML` con HTML no sanitizado.
- Página pública: componente de meta con title, description y canonical (`seo-react-spa`).
- Comentarios mínimos, máximo 100 caracteres.
