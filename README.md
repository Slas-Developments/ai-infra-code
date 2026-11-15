# ai-infra-code

Infraestructura de IA para el desarrollo de código de **SLAS**.

Es un **marketplace privado de plugins de Claude Code** con los agentes, skills, rules y hooks que usa el equipo en todos sus proyectos. Incluye un **espejo automático** para otros entornos de IA (Codex, Kiro, Grok, Cursor, Copilot, Factory, Gemini y Amp).

> Versión 0.1.0. Diseño y decisiones en [docs/PROPUESTA.md](docs/PROPUESTA.md); estado y hallazgos en su §13. Convenciones para escribir skills, agentes y rules en [docs/CONVENTIONS.md](docs/CONVENTIONS.md).

## Agentes

| Agente | Significado | Rol |
|---|---|---|
| **NEXO** | Núcleo EXperto Orquestador | Monolitos Laravel + Inertia + React |
| **ATLAS** | Arquitecto Técnico de Laravel API Services | APIs Laravel |
| **IRIS** | Interfaces React con Integración de Servicios | Frontends React + TS (SPA) |
| **NOVA** | Navegación, Orquestación y Vistas para Apps | Apps React Native + Expo |
| **LUPA** | Lector Unificado de Pull requests y Arquitectura | Code review según el stack (solo lectura) |
| **THOT** | Textos de Historial, Objetivos y Trazabilidad | Commits bilingües y comments de PR |
| **HERMES** | Herramienta de Estructura de Ramas, Merges y Estrategia de Sprints | Creación de ramas |

## Plugins y stacks

| Plugin | Contenido |
|---|---|
| `slas-core` | LUPA, THOT, HERMES, flujo git, review, hooks de seguridad, CLI `ai-infra` y espejo |
| `slas-laravel` | ATLAS, Service-Repository, contrato de API, review backend, rules `backend/*` |
| `slas-react` | Composición, buenas prácticas, UX/UI web, review React, rules `react/*` |
| `slas-inertia` | NEXO, arquitectura frontend Inertia, contrato props ↔ tipos, review Inertia |
| `slas-spa` | IRIS, arquitectura SPA, consumo de API, SEO, review SPA |
| `slas-mobile` | NOVA, arquitectura React Native, composición, UX/UI móvil, review RN |

| Stack (`--stack`) | Plugins que activa `init` |
|---|---|
| `monolith-inertia` | core, laravel, react, inertia |
| `laravel-api` | core, laravel |
| `react-spa` | core, react, spa |
| `react-native` | core, mobile |

## Instalación paso a paso

Hay dos instalaciones distintas:

- **En tu máquina**, una vez por persona: Claude Code y el marketplace.
- **En cada proyecto**, una sola vez: lo hace una persona en una rama de mantenimiento de IA y llega a todos con el merge.

### Requisitos

- Claude Code ≥ 2.1.325 (`claude --version`; actualiza con `claude update`).
- Node ≥ 18 y git.
- Acceso de lectura a `Slas-Developments/ai-infra-code` y credenciales de git que lo puedan clonar:

  ```bash
  gh auth login
  ```

  ```bash
  gh auth setup-git
  ```

### A. En tu máquina (una vez)

1. Agrega el marketplace:

   ```bash
   claude plugin marketplace add Slas-Developments/ai-infra-code
   ```

2. Comprueba que aparece `slas-ai-infra-code`:

   ```bash
   claude plugin marketplace list
   ```

No hace falta instalar los plugins a mano: cada proyecto declara cuáles usa en su `.claude/settings.json` y Claude Code los ofrece al confiar en la carpeta.

### B. En un proyecto (una vez, en una rama de IA)

La adopción es **mantenimiento del entorno de IA**: la rama **nace de `main`** y el PR **vuelve a `main`**, sin pasar por `qa`. Solo se tocan archivos de IA, **nunca código de la aplicación** (PROPUESTA §5.6).

1. **Rama desde `main`.** Sin upstream, para que un `git push` sin argumentos nunca apunte a `main`:

   ```bash
   git fetch origin
   ```

   ```bash
   git switch --no-track -c chore/ai-infra-code origin/main
   ```

2. **Laravel Boost (solo proyectos Laravel que no lo tengan).** Sin `-W`, para que no se actualice ningún otro paquete:

   ```bash
   composer require laravel/boost --dev
   ```

   ```bash
   php artisan boost:install
   ```

   En el instalador elige las IAs del equipo (Claude Code, Codex, Kiro, Grok, Factory, Amp) y las skills que proponga. Revisa que el diff de `composer.lock` solo agregue `laravel/boost` y sus dependencias (`laravel/mcp`, `laravel/roster`, …).

3. **Inicializar.** Dentro del proyecto, en Claude Code:

   ```text
   /slas-core:init <PREFIJO>
   ```

   O desde la terminal con un clon de este repo, si el plugin aún no está disponible:

   ```bash
   AI_INFRA_ROOT=<ruta-al-clon> node <ruta-al-clon>/plugins/slas-core/bin/ai-infra.cjs init --prefix <PREFIJO>
   ```

   - `<PREFIJO>` es el código de tarea del proyecto: `TQ` (todoqueso), `FB` (focusbusiness), `EV` (evalia).
   - Detecta el stack (`--stack` para forzarlo) y la rama de integración (`develop`, o `dev` si `develop` no existe; `--release` para forzarla).
   - Crea `.claude/ai-infra.json`, activa los plugins en `.claude/settings.json`, copia las rules de trabajo a `.claude/rules/rules-infra/`, crea `.claude/skills/project-profile/` y `.claude/rules/business/`, y genera el espejo multi-IA y `.githooks/`.

4. **Borrar las redundancias.** Lo que ahora viene de los plugins:

   | Local en el proyecto | Lo reemplaza |
   |---|---|
   | Agente `code-review` | LUPA |
   | Agente `git-agent`, skills `git-commits` y `git-comments` | THOT y HERMES |
   | Agente fullstack / `laravel-api` / `react-frontend-agent` / `react-native-agent` | NEXO / ATLAS / IRIS / NOVA |
   | Skills de arquitectura, composición, buenas prácticas, UX/UI y `code-review-*` | Skills de `slas-laravel`, `slas-react`, `slas-inertia`, `slas-spa`, `slas-mobile` |
   | Copias a mano de skills de Boost (`laravel-best-practices`, `pest-testing`) | Laravel Boost |
   | Espejo hecho a mano (`.agents/agents`, `.codex/agents`) | El espejo generado |

   Lo propio del proyecto (skills de dominio, agentes sin reemplazo, skills de Boost) se queda.

5. **Completar el perfil** en `.claude/skills/project-profile/SKILL.md`: stack y versiones, estructura real, módulos de referencia, desviaciones y comandos de verificación.

6. **Regenerar y verificar el espejo:**

   ```bash
   node .ai-infra/bin/ai-infra.cjs mirror
   ```

   ```bash
   node .ai-infra/bin/ai-infra.cjs mirror --check
   ```

   Si avisa que `AGENTS.md` supera 32 KiB (límite de Codex), pasa secciones de `CLAUDE.md` que solo aplican a ciertas rutas a `.claude/rules/business/<tema>.md` con `paths:`.

7. **Comprobar que el diff solo tiene archivos de IA:**

   ```bash
   git status --short
   ```

   Solo deben aparecer `.claude/`, `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.ai-infra/`, `.githooks/`, `.agents/`, `.codex/`, `.kiro/`, `.grok/`, `.factory/`, `.cursor/`, `.gemini/`, `.github/agents|instructions` y, si instalaste Boost, `boost.json`, `composer.json` y `composer.lock`.

8. **Commit, push de la rama y PR manual a `main`.** Redacta el texto con `/slas-core:commit` y `/slas-core:comment`.

### C. Después del merge a `main`

1. Sincroniza a mano `main` → `develop` (o `dev`), `qa` y las ramas abiertas.
2. Cada persona abre el proyecto en Claude Code, **confía en la carpeta** y acepta el marketplace y los plugins. Compruébalo con `/plugin`.
3. La primera sesión activa los git hooks (`core.hooksPath=.githooks`); antes del merge no se activan, para no dejar sin hooks las ramas que aún no tienen `.githooks/`.
4. Los hooks locales de cada máquina (p. ej. graphify) se siguen ejecutando: `.githooks/` los encadena.

### Actualizar un proyecto a una versión nueva de ai-infra-code

```text
/slas-core:sync
```

Actualiza `.claude/rules/rules-infra/` y el espejo. Es un cambio de IA: rama desde `main` y PR a `main`.

## Comandos

| En Claude Code | Qué hace |
|---|---|
| `/slas-core:branch <CODIGO> [tipo]` | HERMES crea la rama desde la base correcta |
| `/slas-core:review` | LUPA revisa el diff contra los packs del stack |
| `/slas-core:commit` | THOT redacta el commit (inglés + español) |
| `/slas-core:comment` | THOT redacta el comment del PR (Objetivo · Solución · Cómo probar · Cómo desplegar) |
| `/slas-core:sync` | Sincroniza `.claude/rules/rules-infra/` con la versión de los plugins |
| `/slas-core:mirror [--check]` | Regenera o verifica el espejo multi-IA |

Los PR y los merges los hace siempre una persona: los hooks bloquean `gh pr create/merge`, el push a ramas protegidas y el `--force`.

## Mantener este repo

- Trabajo en `develop`; `main` es lo que consumen los proyectos. Merges siempre manuales.
- Antes de subir: `claude plugin validate .` (marketplace) y `claude plugin validate plugins/<plugin>`.
- Al cambiar rules, sube la versión del plugin en su `plugin.json` y en la cabecera `rules-infra vX.Y.Z` de cada rule; los proyectos la reciben con `/slas-core:sync`.
- Cambios en el CLI: `node --check plugins/slas-core/bin/ai-infra.cjs` y un smoke test en un repo temporal (init, dos `mirror`, `mirror --check`, commit).
- Registra los cambios en [CHANGELOG.md](CHANGELOG.md).
