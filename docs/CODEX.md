# Marketplace privado de Codex

El catálogo de SLAS vive en `.agents/plugins/marketplace.json`. Los paquetes se generan en `dist/codex/` desde `plugins/`, que conserva el catálogo y los archivos de Claude Code. Para instalar y ejecutar en local necesitas Codex CLI o Codex de escritorio, Node ≥ 18, Git y acceso al repositorio privado. Para las operaciones de PR de LUPA necesitas también `gh` autenticado en el repositorio del proyecto.

## 1. Registrar el catálogo e instalar el núcleo

Registra el catálogo con una identidad de Git que tenga acceso.

```bash
codex plugin marketplace add Slas-Developments/ai-infra-code --ref main
codex plugin add slas-core@slas-ai-infra-code
codex plugin list --marketplace slas-ai-infra-code --json --available
```

Codex descarga y mantiene la copia del catálogo. `slas-core` incluye la skill `$init`, que prepara el proyecto y los subagentes personales.

## 2. Elegir el stack en el proyecto

Abre una sesión nueva de Codex desde la raíz del proyecto. Envía este mensaje dentro de Codex, usando el prefijo real:

```text
$init FB
```

La skill te pide elegir el stack si falta. Si ya está guardado en `.claude/ai-infra.json`, lo reutiliza. También instala los subagentes en el perfil personal. Si existe un agente propio con el mismo nombre, el CLI lo conserva y avisa.

## 3. Selección de plugins por stack

`$init` actualiza el marketplace, conserva los plugins ya instalados e instala los que falten para el stack. En `.codex/config.toml` habilita los plugins SLAS del stack y deshabilita los demás solo para ese proyecto. Codex aplica este archivo en proyectos de confianza.

| Stack | ID | Plugins, incluido el núcleo | Desarrollo |
|---|---|---|---|
| Monolito Laravel + Inertia + React | `monolith-inertia` | `slas-core`, `slas-laravel`, `slas-react`, `slas-inertia` | NEXO |
| API Laravel | `laravel-api` | `slas-core`, `slas-laravel` | ATLAS |
| Frontend React SPA | `react-spa` | `slas-core`, `slas-react`, `slas-spa` | IRIS |
| Móvil React Native + Expo | `react-native` | `slas-core`, `slas-mobile` | NOVA |
| API FastAPI | `fastapi-api` | `slas-core`, `slas-fastapi` | PYRA |

Si ya instalaste `slas-laravel` antes de llegar aquí, puedes conservarlo para cualquiera de los dos stacks Laravel. Completa el paso 2 para guardar el stack. LUPA, THOT y HERMES vienen de `slas-core` y aplican a todos los stacks. SPA y móvil incluyen la misma skill `api-consumer`. Si tienes ambos paquetes, usa la del stack del proyecto.

Para FastAPI, elige `fastapi-api` y pide «Usa PYRA para implementar el endpoint con tests». LUPA carga `lupa-fastapi` al revisar ese stack.

## 4. Verificar en Codex CLI

Completa `.claude/skills/project-profile/SKILL.md` y ejecuta `node .ai-infra/bin/ai-infra.cjs sync-project`. El CLI del proyecto localiza el catálogo registrado. El pre-commit verifica el contexto generado con su lock local.

`init --codex` prepara un `AGENTS.md` compacto, un solo conjunto de reglas compartidas, el perfil y los git hooks. Las skills y hooks de Codex vienen del catálogo y sus subagentes se instalan en el perfil personal. Puedes declarar el catálogo de Claude Code en el mismo proyecto con `init --claude --codex`.

Al migrar un proyecto, revisa el diff. El CLI retira las salidas obsoletas que constan en el lock y conservan su contenido generado. Preserva los archivos locales o modificados. Los mirrors restantes corresponden a otros entornos. Codex usa el marketplace nativo incluso si una configuración antigua todavía enumera `codex` en `mirror.targets`.

1. Ejecuta `codex plugin list --marketplace slas-ai-infra-code --json` para consultar los plugins instalados y revisa la selección del proyecto en `.codex/config.toml`.
2. Abre una sesión nueva con `codex` desde la raíz. Usa `/plugins` para revisar los plugins habilitados, el selector de skills para comprobar `$review` y `/hooks` para revisar y confiar en los hooks de `slas-core`. Si tu perfil ya tiene plugins SLAS para otros proyectos, comprueba cuáles están habilitados en esta sesión.
3. Ejecuta `sync-project --check` y `git status --short --untracked-files=all`. En modo nativo, el CLI prepara el contexto y los hooks de Git. Las salidas heredadas como `.codex/agents/`, `.codex/hooks.json` y `.agents/skills/` no se generan.

## Alternativa al paso 2 desde PowerShell

Tras registrar el catálogo, estos comandos ejecutan la preparación directamente desde la raíz del proyecto:

```powershell
$slasCatalog = (codex plugin marketplace list --json | ConvertFrom-Json).marketplaces |
  Where-Object { $_.name -eq 'slas-ai-infra-code' } |
  Select-Object -First 1
if (-not $slasCatalog) { throw 'Registra el marketplace de SLAS primero.' }
$slasCli = Join-Path $slasCatalog.root 'plugins/slas-core/bin/ai-infra.cjs'
node "$slasCli" init --codex --update-plugins --prefix FB
node "$slasCli" install-codex-agents
```

El CLI muestra el menú en una terminal interactiva si falta el stack. En CI o sin terminal, indica `--stack <stack>`. Usa `init --codex` para aplicar la selección local cuando ya tienes los plugins que necesitas y quieres omitir la actualización del marketplace.

## Revisar un PR abierto

En el repo consumidor, comprueba el acceso con `gh auth status` y `gh pr view 42 --json number,state,baseRefName`, cambiando `42` por el número real. Ya dentro de la sesión de Codex, envía `$pr-review #42`. Con `$pr-review` sin número, LUPA busca el PR de la rama actual. La skill consulta GitHub, aplica los packs del stack y devuelve el reporte en el chat. Las ramas de integración se omiten según el flujo de SLAS.

Para revisión automática instala [la plantilla de GitHub Actions](../templates/github/lupa-pr-review.yml) en el repo consumidor. Configura `OPENAI_API_KEY` para ejecutar Codex y conserva `AI_INFRA_TOKEN` para obtener las reglas desde el catálogo privado. Los permisos de publicación del comentario pertenecen al job `publish`. [Acción oficial de Codex](https://learn.chatgpt.com/docs/github-action)

## Hooks y límites

Revisa y confía en los hooks de `slas-core` mediante `/hooks` en la CLI o la configuración del cliente de escritorio. Revisa otra vez los hooks cuando Codex lo solicite tras una actualización.

- `SessionStart` aporta contexto del proyecto y sincroniza al encontrar el marketplace fuente.
- `PreToolUse` aplica las guardias del CLI a Bash y a las rutas de `apply_patch`. Codex no interpreta la solicitud de confirmación de Claude Code, así que esas operaciones se bloquean en el agente y quedan como acciones manuales.
- `PostToolUse` aplica las verificaciones y el formato tras `apply_patch`, según las herramientas del proyecto.
- `SubagentStop` ejecuta la barrera de calidad para NEXO, ATLAS, IRIS y NOVA con sus TOML instalados en el perfil personal.
- Los hooks de Git mantienen la misma activación que en Claude Code, una vez que `.githooks/` está en `origin/main`.

LUPA y THOT llevan instrucciones de solo lectura. HERMES limita sus escrituras a las operaciones de ramas que define el flujo Git. Codex hereda el sandbox del agente principal. Los TOML no reproducen las listas de herramientas ni la memoria de proyecto de Claude Code.

## Actualizar el catálogo

```bash
codex plugin marketplace upgrade slas-ai-infra-code
```

Abre una sesión nueva desde la raíz del proyecto y ejecuta `$init`. La skill usa el CLI del catálogo actualizado y reutiliza el prefijo y stack guardados.

Inicia una sesión nueva tras actualizar. Para mantener el catálogo, edita los archivos fuente de `plugins/` y genera Codex con `node plugins/slas-core/bin/ai-infra.cjs build-codex`. El mismo comando con `--check` verifica los stacks, el catálogo fuente de Claude Code y los artefactos de Codex.

[Documentación oficial de plugins](https://developers.openai.com/codex/plugins/build) · [Agentes personalizados](https://developers.openai.com/codex/subagents) · [Hooks](https://learn.chatgpt.com/docs/hooks)
