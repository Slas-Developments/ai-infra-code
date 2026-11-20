# Changelog

## Sin publicar

- **templates · lupa-pr-review.yml**: autentica con la sesión de Claude (`claude_code_oauth_token` ← secret `CLAUDE_CODE_OAUTH_TOKEN`, generado con `claude setup-token`) en vez de `ANTHROPIC_API_KEY`. El review consume los límites del plan Pro/Max, no créditos de API (con el saldo de API agotado, las corridas fallaban con «Credit balance is too low»).

- **slas-core · pr-review**: la plantilla de la parte (§7) usa un bloque de cuatro backticks para que el snippet anidado no la corte, y `argument-hint` muestra los modos por área.

- **slas-core · pr-review**: PR grandes sin tope. Pasados 40 archivos o 1.500 líneas, LUPA lee el diff por lotes (~400 líneas, ordenados por despliegue → backend de riesgo → resto), cierra §0 y §3 solo con todos los lotes leídos y declara la cobertura en el reporte. La lista de archivos sale de `git diff --numstat`, no de `gh pr view --json files` (corta en 100) ni de `gh pr diff` (GitHub lo rechaza pasados 300 archivos o 20.000 líneas). El reporte se limita a 60.000 caracteres para no superar el máximo de un comentario de GitHub.
- **slas-core · pr-review**: revisión por áreas. Nuevos modos `#n <área> archivos=<lista>` (área única), `#n parte <área> archivos=<lista>` (devuelve una parte con §0, hallazgos, despliegue y contratos expuestos/consumidos) y `#n consolidar partes=<dir>` (une las partes sin releer el código, hace comment de orientación, contexto, reportes anteriores y coherencia backend ↔ frontend, y entrega un solo reporte).
- **templates · lupa-pr-review.yml**: cuatro jobs. `plan` clasifica los archivos en backend y frontend según el `stack` de `.claude/ai-infra.json`. `review` corre una vez por área, en paralelo: con un área publica el reporte completo; con dos, cada una entrega su parte como artifact y `consolidate` publica el reporte conjunto. Las corridas de una parte no tienen permiso para comentar. Si algo falla, deja el motivo en el resumen del job, sube el log de ejecución como artifact privado (7 días) y avisa en el PR con un comentario `slas-lupa-pr-error`.

## 0.1.2 — 2026-11-17

- **slas-core**: skill `pr-review` (LUPA en modo PR). Usa el comment de orientación del PR como contexto, contrasta Objetivo, alcance, despliegue y flujo contra el diff, aplica el §0 completo y del resto solo los 🔴, y compara con su reporte anterior para no repetir hallazgos ni reabrir descartes. `review-report` suma la sección `Contexto del PR` y el marcador del modo PR.
- **slas-core · flujo git**: `qa` (`testBranch`) deja de ser rama protegida, aunque figure en `git.protected` del proyecto: acepta commit, merge y push desde local para resolver ahí los conflictos de un PR a `qa`, sin ensuciar la rama de trabajo. `main` y `develop` siguen protegidas y `--force` sigue prohibido en todas. `git-flow` aclara que `qa` nunca se mergea a `develop` ni a `main`: avanza la rama de trabajo.
- **templates**: workflow `github/lupa-pr-review.yml` para correr el modo PR en GitHub Actions con `anthropics/claude-code-action`. Solo se dispara en PR contra ramas de trabajo (`branches-ignore`: `main`, `develop`, `dev`, `qa`); `pr-review` además se detiene si recibe un PR de integración.
- **README**: sección «Cómo usar cada agente» con las tres formas de llamarlos (por nombre, `@agent-<plugin>:<agente>` y `claude --agent`), qué pedirle a cada uno, los comandos de LUPA, THOT y HERMES y el flujo típico de una tarea.

## 0.1.1 — 2026-11-14

- **README**: guía de instalación paso a paso (máquina, proyecto, después del merge y actualización).
- **slas-core**: `init` y `session-start` solo activan `core.hooksPath` cuando `.githooks/` ya está en `origin/main`. Antes se activaba en la rama de adopción y dejaba sin hooks (también los locales, como graphify) a las ramas que aún no tienen `.githooks/`.

## 0.1.0 — 2026-11-14

Primera versión.

### Plugins

- **slas-core**: agentes LUPA, THOT y HERMES; skills `review`, `review-report`, `commit`, `comment`, `branch`, `git-flow`, `init`, `sync`, `mirror`; rules `git/flow` y `code/comments`; hooks de Claude Code.
- **slas-laravel**: agente ATLAS; skills `service-repository` (referencias Inertia y API), `api-contract`, `lupa-laravel`; rules `backend/*`.
- **slas-react**: skills `react-composition`, `react-best-practices`, `ux-ui-web`, `lupa-react`; rules `react/*`.
- **slas-inertia**: agente NEXO; skills `frontend-architecture`, `inertia-contract`, `lupa-inertia`; rules `inertia/*`.
- **slas-spa**: agente IRIS; skills `spa-architecture`, `api-consumer`, `seo-react-spa`, `lupa-spa`; rules `spa/*`.
- **slas-mobile**: agente NOVA; skills `rn-architecture`, `rn-best-practices`, `rn-composition`, `ux-ui-mobile`, `api-consumer`, `lupa-rn`; rules `mobile/*`.

### CLI `ai-infra` (`plugins/slas-core/bin/ai-infra.cjs`)

- `init`, `sync`, `mirror [--check]`, `guard`, `session-start`, `post-edit`, `quality-gate`, `pre-commit`, `pre-push`.
- Espejo para Codex, Kiro, Grok, Cursor, Copilot, Factory, Gemini y Amp, idempotente y estable con `core.autocrlf`.
- Git hooks universales que encadenan los hooks locales de cada máquina.

### Flujo git

- Ramas de mantenimiento del entorno de IA: nacen de `main` y vuelven a `main`, sin código de la aplicación.
