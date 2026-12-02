---
trigger: model_decision
description: "Regla SLAS: Flujo git. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
---

<!-- generado por ai-infra-code v0.3.0 desde slas-core:git-flow.md — no editar -->

Regla SLAS: Flujo git. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.3.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Flujo git

Detalle completo en la skill `slas-git-flow`. Configuración del proyecto en `.claude/ai-infra.json`.

## Ramas

- Nombre: `{tipo}/{PREFIJO-número}` en minúsculas salvo el código (`feature/FB-35`). El prefijo es `taskPrefix`.
- El código de tarea es obligatorio: si falta, se pide; nunca se inventa.
- Tipos: `feature`, `fix` (alias `bug`), `hotfix`, `task`, `refactor`, `perf`, `chore`, `docs`, `test`,
  `style`, `ci`, `build`, `release`, `spike`, `revert`.
- `hotfix` nace de `main`; `feature`, `task` y `refactor` de `develop` o del sprint activo; el resto de `develop`.
- **Mantenimiento del entorno de IA** (`chore/…` que solo toca `.claude/`, `CLAUDE.md`, `AGENTS.md`, el espejo, `boost.json`, `config/boost.php` y `.ai-infra/`): nace de `main` y vuelve a `main`, sin pasar por `qa`. Nunca mezcla código de la aplicación; si lo necesita, es otra rama con su flujo normal.
- Crea ramas con `/slas-branch` (HERMES): guarda la base en `git config branch.<rama>.slas-base`.

## Recorrido

- Toda rama pasa primero por `qa`. Solo `docs`, `test` y `style` pueden ir directo a `develop` si la persona lo decide.
- Tras QA avanza la **rama de trabajo**, nunca `qa`: `feature` y el resto → `develop`; `fix` → `main` o `develop`; `hotfix` y `release` → `main`.
- `qa` nunca se mergea a `develop` ni a `main`.
- Conflictos en el PR a `qa`: se resuelven en `qa` local (`git merge <rama>` en `qa`) y se hace push de `qa`. Nunca se trae `qa` a la rama de trabajo.
- `spike` no se mergea.
- Tras un `fix`/`hotfix` o un mantenimiento de IA en `main`: merge manual `main` → `develop`, `main` → `qa` y ramas de sprint abiertas.

## PR y merges

- Los PR y los merges los hace siempre una persona. Ningún agente ejecuta `gh pr create` ni `gh pr merge`.
- `main` y `develop` (y `releaseFrom`) son protegidas: sin commit ni push directo; los agentes no hacen `git merge`/`git rebase` sobre ellas.
- `qa` (`testBranch`) no es protegida: acepta merge y push desde local.
- `git push --force` prohibido en cualquier rama.
- Push de la rama propia solo si la persona lo pide.

## Commits y comments

- Commit: `/slas-commit` redacta `tipo(CODIGO): asunto` + viñetas, en inglés y español. No ejecuta `git commit`.
- Comment del PR: `/slas-comment` (Objetivo · Solución · Cómo probar · Cómo desplegar).
- El diff de una rama se calcula contra su `slas-base`, nunca contra `qa`.
- La carpeta `specs/` no es entregable: no se describe en commits.
