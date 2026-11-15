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

## Adoptarlo en un proyecto

Requisitos: Claude Code ≥ 2.1.325, Node ≥ 18, acceso de lectura a este repo y credenciales de git (`gh auth login` y `gh auth setup-git`).

1. Rama de mantenimiento de IA **desde `main`** (vuelve a `main`; solo archivos de IA, nunca código de la app). Ver PROPUESTA §5.6.
2. En Claude Code, dentro del proyecto: `/slas-core:init <PREFIJO>` (p. ej. `TQ`). Detecta el stack y la rama de integración (`develop` o `dev`).
   Sin el plugin instalado todavía, desde un clon de este repo:

   ```bash
   AI_INFRA_ROOT=<ruta-al-clon> node <ruta-al-clon>/plugins/slas-core/bin/ai-infra.cjs init --prefix TQ
   ```

3. Completa `.claude/skills/project-profile/SKILL.md` y mueve las reglas propias a `.claude/rules/business/`.
4. Borra los agentes y skills locales que ahora vienen de los plugins.
5. `ai-infra mirror --check` en verde, commit y PR manual a `main`.

Cada persona, al abrir el proyecto en Claude Code y confiar en la carpeta, acepta el marketplace `slas-ai-infra-code` que declara `.claude/settings.json`.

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
