# Plugins privados de SLAS para Antigravity

Los siete plugins de `dist/antigravity/` se generan desde la misma fuente que usa Claude Code. El stack del proyecto sigue en `.claude/ai-infra.json`. Los agentes vienen en el plugin y leen el perfil y las reglas de negocio del proyecto mediante el índice `AGENTS.md`.

## Instalar y preparar el proyecto

1. Instala [Antigravity CLI](https://antigravity.google/docs/getting-started?tab=cli) y ten disponible Node ≥ 18. Clona `Slas-Developments/ai-infra-code` con tus credenciales de Git. Desde ese clon, ejecuta:

   ```powershell
   $env:AI_INFRA_ROOT = (Get-Location).Path
   agy plugin install ./dist/antigravity/slas-core
   ```

2. Abre `agy` desde el proyecto consumidor en esa misma terminal. Ejecuta `/slas-init FB` con el prefijo real. Un proyecto ya inicializado conserva su stack. Como alternativa directa, ejecuta desde el proyecto:

   ```powershell
   node "$env:AI_INFRA_ROOT/plugins/slas-core/bin/ai-infra.cjs" init --antigravity --prefix FB --stack laravel-api
   ```

3. Instala los paquetes indicados por el stack. Este ejemplo corresponde a Laravel API:

   ```powershell
   agy plugin install "$env:AI_INFRA_ROOT/dist/antigravity/slas-laravel"
   agy plugin list --json
   node .ai-infra/bin/ai-infra.cjs sync-project --check
   ```

4. Abre una conversación nueva. En la CLI usa `/plugin`, `/agents` y `/hooks` para comprobar componentes y configuración. En la App, revisa **Customizations → Installed**. El IDE independiente también admite cargar los paquetes completos desde `.agents/plugins/<plugin>/` para limitar su activación al workspace. Usa un solo mecanismo de instalación por paquete.

Los comandos del núcleo son `/slas-branch`, `/slas-review`, `/slas-pr-review`, `/slas-commit`, `/slas-comment` y `/slas-sync`. El prefijo evita colisiones con comandos de Antigravity. Los agentes conservan sus nombres: HERMES, LUPA, THOT y el agente de desarrollo que corresponda al stack.

## Migrar un proyecto existente

Desde el proyecto, ejecuta `init --antigravity` con el CLI del clon actualizado. La sincronización retira las copias intactas de `GEMINI.md` y `.gemini/agents/` identificadas por `.ai-infra/mirror.lock.json`. Las copias modificadas o ajenas al lock se conservan. Las skills compartidas se retiran solo si ningún mirror restante las necesita. Revisa el diff antes de confirmarlo. `~/.gemini/config/` es una ruta interna de Antigravity.

## Hooks y mantenimiento

- `slas-core` aporta contexto al iniciar, aplica la guardia de edición y comandos, y reutiliza las verificaciones de formato después de editar. Los hooks se limitan a proyectos SLAS con un stack reconocido.
- LUPA y THOT carecen de herramientas de escritura directa. Los comandos de terminal para consultar Git quedan sujetos a revisión y a las instrucciones de solo lectura del agente. Los tests de desarrollo se ejecutan como parte de la tarea, dado que Antigravity no expone un evento equivalente a `SubagentStop`.
- Para actualizar, sincroniza el clon a la revisión aprobada, actualiza los plugins desde sus carpetas y ejecuta `sync-project` con `AI_INFRA_ROOT` definido si abriste una terminal nueva.
- Para desarrollar la distribución, ejecuta `build-antigravity` y `build-antigravity --check` con el CLI fuente. Valida el paquete con `agy plugin validate --strict dist/antigravity/slas-core` y repite para los plugins del stack.

Referencias oficiales: [plugins](https://antigravity.google/docs/build-plugins/), [instalación](https://antigravity.google/docs/plugins), [agentes](https://antigravity.google/docs/subagents) y [hooks](https://antigravity.google/docs/hooks).
