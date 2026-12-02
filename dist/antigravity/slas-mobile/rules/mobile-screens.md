---
trigger: glob
description: "Regla SLAS: Pantallas y layouts (expo-router). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "app/**"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-mobile:mobile-screens.md — no editar -->

Regla SLAS: Pantallas y layouts (expo-router). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Pantallas y layouts (expo-router)

- `app/` contiene solo rutas y layouts; componentes a `components/{Feature}/`, helpers a `utils/`.
- Pantalla = orquestador puro: obtiene la API del hook y compone componentes, con `export default`.
- Sin `useState` de datos, sin imports de services ni del cliente HTTP, sin sub-componentes inline.
- Cada route group re-verifica sesión y rol en su `_layout.tsx`; `isAuthReady === false` → `null`.
- Un grupo nuevo replica ese guard: la redirección de `app/index.tsx` no protege nada.
- Navegación con expo-router y rutas tipadas (helpers de rutas); nunca strings sueltos.
- `router.replace` tras login y logout; params de `useLocalSearchParams` convertidos y validados.
- Pantallas que no deben salir en la barra: stack hermano o el mecanismo de ocultación del proyecto.
- Reutiliza el envoltorio de pantalla del proyecto (safe areas, teclado, footer).
- Cerrar un `Modal` y navegar se hace en dos pasos (helper tipo `afterModalClose`).
- Hooks que piden un recurso protegido por permiso o plan se montan dentro de su gate.
