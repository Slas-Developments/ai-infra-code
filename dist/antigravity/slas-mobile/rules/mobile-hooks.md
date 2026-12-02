---
trigger: glob
description: "Regla SLAS: Hooks (móvil). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "hooks/**"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-mobile:mobile-hooks.md — no editar -->

Regla SLAS: Hooks (móvil). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Hooks (móvil)

- Un hook de feature (`use{Feature}`) posee datos, `loading`, `refreshing`, `error`, filtros y handlers.
- Expone su contrato con un tipo nombrado (`{Feature}Api`).
- Consume services; nunca importa el cliente HTTP directamente. Sin JSX.
- Mapeo wire ↔ form con una función pura junto a los tipos; nunca en el service.
- Errores 422 como mapa por campo con un accesor `getErrorMessage(field)`; no se lanzan a la pantalla.
- Efectos con red o listeners con cleanup (`mountedRef`, `AbortController`, `remove()`).
- Guarda contra doble envío: `if (saving) return` antes de mutar.
- Estado dependiente se resetea en el mismo setter; estado derivado se calcula, no se duplica.
- Mutación que otras pantallas leen → `triggerRefresh()` (o el mecanismo del proyecto).
- Listados: sin doble carga en `onEndReached`, `page` a 1 al filtrar, total desde `meta`.
- `onEndReached` no reintenta con un error visible en el pie; el reintento es explícito.
- Filtros de texto con debounce; query estable como dependencia de efectos.
- Reutiliza los hooks genéricos del proyecto (listado, envío, borrado) antes de reimplementarlos.
