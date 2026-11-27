# Marketplace privado de Codex

El catálogo de SLAS vive en `.agents/plugins/marketplace.json`. Los seis paquetes se generan en `dist/codex/` desde `plugins/`, que conserva el catálogo y los archivos de Claude Code. Para instalar y ejecutar en local necesitas Codex CLI o Codex de escritorio, Node ≥ 18, Git y acceso al repositorio privado. Para las operaciones de PR de LUPA necesitas también `gh` autenticado en el repositorio del proyecto.

## Instalar

Registra el catálogo con una identidad de Git que tenga acceso.

```bash
codex plugin marketplace add Slas-Developments/ai-infra-code --ref main
codex plugin add slas-core@slas-ai-infra-code
codex plugin list --marketplace slas-ai-infra-code --available
```

Codex descarga y mantiene la copia del catálogo. La instalación de plugins es personal. Primero prepara el proyecto según la sección siguiente y después instala los plugins complementarios de su stack. Para API Laravel, por ejemplo:

```bash
codex plugin add slas-laravel@slas-ai-infra-code
```

La skill `$init` también instala los siete subagentes en el perfil personal. Si existe un agente personal con el mismo nombre, el CLI lo conserva y avisa.

| Stack | ID | Plugins a instalar | Desarrollo |
|---|---|---|---|
| Monolito Laravel + Inertia + React | `monolith-inertia` | `slas-core`, `slas-laravel`, `slas-react`, `slas-inertia` | NEXO |
| API Laravel | `laravel-api` | `slas-core`, `slas-laravel` | ATLAS |
| Frontend React SPA | `react-spa` | `slas-core`, `slas-react`, `slas-spa` | IRIS |
| Móvil React Native + Expo | `react-native` | `slas-core`, `slas-mobile` | NOVA |

LUPA, THOT y HERMES vienen de `slas-core` y aplican a los cuatro stacks. Puedes instalar los seis paquetes desde el mismo catálogo. SPA y móvil tienen una skill `api-consumer` idéntica en origen. Si instalas ambos paquetes, elige la del stack correspondiente.

## Preparar cada proyecto

Abre una sesión nueva de Codex desde la raíz del proyecto y envía `$init FB`, usando el prefijo real del proyecto. La skill usa el CLI de la copia administrada por Codex y te pide elegir el stack si falta. Si el stack ya existe en `.claude/ai-infra.json`, lo reutiliza.

Si prefieres ejecutar los comandos directamente, este ejemplo de PowerShell localiza la misma copia:

```powershell
$slasCatalog = (codex plugin marketplace list --json | ConvertFrom-Json).marketplaces |
  Where-Object { $_.name -eq 'slas-ai-infra-code' } |
  Select-Object -First 1
if (-not $slasCatalog) { throw 'Registra el marketplace de SLAS primero.' }
$slasCli = Join-Path $slasCatalog.root 'plugins/slas-core/bin/ai-infra.cjs'
node "$slasCli" init --codex --prefix FB
node "$slasCli" install-codex-agents
```

El CLI muestra el menú en terminal interactiva si falta el stack. Las dependencias solo sugieren una opción. En CI o sin terminal, indica `--stack <stack>`.

Completa `.claude/skills/project-profile/SKILL.md` y ejecuta `node .ai-infra/bin/ai-infra.cjs sync-project`. El CLI del proyecto localiza el catálogo registrado. El pre-commit verifica el contexto generado con su lock local.

`init --codex` prepara un `AGENTS.md` compacto, un solo conjunto de reglas compartidas, el perfil y los git hooks. Las skills y hooks de Codex vienen del catálogo y sus subagentes se instalan en el perfil personal. Puedes declarar el catálogo de Claude Code en el mismo proyecto con `init --claude --codex`.

Al migrar un proyecto, revisa el diff. El CLI retira las salidas obsoletas que constan en el lock y conservan su contenido generado. Preserva los archivos locales o modificados. Los mirrors restantes corresponden a otros entornos. Codex usa el marketplace nativo incluso si una configuración antigua todavía enumera `codex` en `mirror.targets`.

## Verificar en Codex CLI

1. Ejecuta `codex plugin list --marketplace slas-ai-infra-code` y compara los instalados con el stack indicado en `AGENTS.md`.
2. Abre una sesión nueva con `codex` desde la raíz. Usa `/plugins` para revisar los plugins habilitados, el selector de skills para comprobar `$review` y `/hooks` para revisar y confiar en los hooks de `slas-core`. Si tu perfil ya tiene plugins SLAS para otros proyectos, comprueba cuáles están habilitados en esta sesión.
3. Ejecuta `sync-project --check` y `git status --short --untracked-files=all`. En modo nativo, el CLI prepara el contexto y los hooks de Git. Las salidas heredadas como `.codex/agents/`, `.codex/hooks.json` y `.agents/skills/` no se generan.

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
node .ai-infra/bin/ai-infra.cjs sync-project
node .ai-infra/bin/ai-infra.cjs install-codex-agents
```

Inicia una sesión nueva tras actualizar. Para mantener el catálogo, edita los archivos fuente de `plugins/` y genera Codex con `node plugins/slas-core/bin/ai-infra.cjs build-codex`. El mismo comando con `--check` verifica los stacks, el catálogo fuente de Claude Code y los artefactos de Codex.

[Documentación oficial de plugins](https://developers.openai.com/codex/plugins/build) · [Agentes personalizados](https://developers.openai.com/codex/subagents) · [Hooks](https://learn.chatgpt.com/docs/hooks)
