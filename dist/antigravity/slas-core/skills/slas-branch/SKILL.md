---
name: slas-branch
description: "Crea la rama de trabajo de una tarea con el formato {tipo}/{PREFIJO-número} desde la base correcta del catálogo git de SLAS (o sugiere el tipo a partir de una descripción), guarda su base para el diff y muestra el recorrido esperado del PR. Con \"behind\" reporta qué ramas están detrás de main. Lanza a HERMES; nunca abre PR ni hace merge."
---

<!-- generado por ai-infra-code v0.3.0 desde slas-core:branch — no editar -->

Delega la tarea al agente hermes con el alcance y los argumentos de esta skill. Conserva sus permisos y el formato de salida.

# Crear rama con HERMES

Argumentos: <argumentos>

## Interpretación

- **`behind`** (o "atrasadas", "detrás de main") → modo reporte: lista cuántos commits detrás de `origin/main` están `develop`, `qa` y las ramas de sprint. Solo reporta.
- **`<CODIGO> [tipo] [base]`** → p. ej. `FB-35 feature`, `FB-37 hotfix`, `FB-40 task sprint`.
  - Sin tipo: pregunta, o sugiérelo si hay descripción.
  - Sin base: la primera permitida para el tipo en el catálogo de `slas-git-flow` (con `overrides`).
- **Descripción en lenguaje natural** (p. ej. "FB-37 arreglar el cálculo de comisiones en producción") → extrae el código, **sugiere** el tipo con el catálogo y pide confirmación antes de crear.
- Sin código de tarea → pídelo. Nunca lo inventes.

## Pasos

1. Lee `.claude/ai-infra.json` (`taskPrefix`, `git.*`). Si falta, pregunta el prefijo y sugiere `/slas-init`.
2. Valida tipo (catálogo) y código (`^{taskPrefix}-\d+$`). `bug` → `fix`.
3. Resuelve la base; si es `sprint`, lista `feature/sprint-*` y pregunta cuál.
4. Comprobaciones: árbol limpio, `git fetch origin --prune`, la base existe en el remoto, la rama no existe local ni remota.
5. `git switch --no-track -c <tipo>/<codigo> origin/<base>` (sin upstream: un `git push` sin argumentos nunca apunta a la base) y `git config branch.<tipo>/<codigo>.slas-base <base>`.
6. Sin push salvo que se pida en los argumentos ("y súbela", "push").
7. Informa: rama, base, recorrido esperado (p. ej. `qa → develop`) y recordatorios del tipo.

**Nunca** abras PR, hagas merge, rebase sobre ramas protegidas ni push con `--force`.
