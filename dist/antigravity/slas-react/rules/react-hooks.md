---
trigger: glob
description: "Regla SLAS: Hooks. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "**/hooks/**, **/use-*.ts, **/use-*.tsx"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-react:react-hooks.md — no editar -->

Regla SLAS: Hooks. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Hooks

- Empiezan por `use`, no devuelven JSX y retornan solo lo que el consumidor necesita.
- Más de dos valores: retorna un objeto con nombre; tupla `as const` solo para pares tipo `useState`.
- El hook CRUD del módulo posee `loading`, `error`, datos, filtros, paginación, modal y handlers.
- Retorno tipado explícitamente o inferido de tipos con nombre; cero `any`.
- Reglas de hooks: nunca dentro de condicionales, loops ni callbacks.
- `useEffect` solo para sincronizar con lo externo; no para derivar estado ni reaccionar a eventos.
- Dependencias completas y estables; no silencies `react-hooks/exhaustive-deps`.
- Cleanup obligatorio con suscripciones, listeners, timers o peticiones (`AbortController`).
- Objetos de query o filtros usados como dependencia: estables (memoizados o primitivos).
- Filtros que disparan peticiones con debounce; al cambiar un filtro, la página vuelve a 1.
- Errores del servidor expuestos tal cual al componente; sin mensajes inventados ni reglas duplicadas.
- Memoización solo justificada; ninguna por defecto si el proyecto usa React Compiler.
- Antes de crear un hook, busca si ya existe uno con el mismo propósito.
