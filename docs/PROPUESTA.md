# ai-infra-code — Propuesta de arquitectura de agentes, skills, rules y hooks

> Documento histórico. Para la distribución vigente de Antigravity y el retiro del espejo de Gemini CLI, consulta [la guía de Antigravity](ANTIGRAVITY.md).

> Estado: v0.7 · 2026-11-14 · **Implementado como v0.1.0** (marketplace, 6 plugins, CLI `ai-infra`, hooks y espejo). Ningún proyecto migrado todavía. Estado real y hallazgos en §13.
> Alcance: estandarizar la forma de trabajo con IA de SLAS para todos los proyectos y el equipo. **Base: Claude Code**, con espejo automático para otros entornos de IA (§11).

### Ubicación

```
Documentos/ia-labs/                 ← entornos de trabajo de IA de cualquier empresa
├── slas/                           ← cliente
│   └── ai-infra-code/              ← este proyecto (repo privado del cliente)
└── <otro-cliente>/
    └── ai-infra-code/              ← cada cliente tiene su propia infraestructura
```

`ai-infra-code` = infraestructura de IA para el **trabajo de código** de un cliente. Si más adelante hay otros ámbitos (por ejemplo, contenido o soporte), cada uno tendría su propio `ai-infra-*`.

---

## 0. Resumen ejecutivo

- Un **repo privado `ai-infra-code`** funciona como **marketplace de plugins** de Claude Code. Es la única fuente de verdad de agentes, skills, hooks y rules de trabajo.
- Cada proyecto **declara** qué plugins usa en su `.claude/settings.json` (versionado en git) y conserva en su `.claude/` solo lo propio: perfil, reglas de negocio, skills de Laravel Boost y memoria.
- **Rules de trabajo precargadas** (cómo trabajamos) se sincronizan desde el repo a `.claude/rules/rules-infra/` de cada proyecto y no se editan a mano. **Rules de negocio** (por proyecto) viven en `.claude/rules/business/` y las mantiene el equipo.
- **Laravel Boost** se encarga de las skills oficiales del framework (dependen de la versión). Nuestros plugins se encargan de **nuestra** arquitectura, review, git y flujo.
- **Espejo multi-IA:** todo lo que se construye para Claude Code se convierte automáticamente, en cada proyecto, a los formatos de Codex, Kiro, Grok, Cursor, Copilot, Factory, Gemini y Amp (`AGENTS.md`, `.agents/skills`, etc.). La base siempre es Claude Code y el espejo es de una sola dirección (§11).
- Agentes con acrónimo:

| Agente | Significado | Rol |
|---|---|---|
| **NEXO** | Núcleo EXperto Orquestador | Desarrollo en monolitos Laravel + Inertia + React |
| **ATLAS** | Arquitecto Técnico de Laravel API Services | Desarrollo de APIs Laravel |
| **LUPA** | Lector Unificado de Pull requests y Arquitectura | Code review con reglas según el stack |
| **THOT** | Textos de Historial, Objetivos y Trazabilidad | Redacta commits (historial) y comments de PR (objetivo, solución, prueba, despliegue), siempre ligados al código de tarea; solo lectura (Thot: dios egipcio de la escritura y los escribas) |
| **HERMES** | Herramienta de Estructura de Ramas, Merges y Estrategia de Sprints | Crea ramas según el flujo git del proyecto (Hermes: dios de los caminos y las encrucijadas) |
| **IRIS** | Interfaces React con Integración de Servicios | Desarrollo de frontends React + TS (SPA con Vite) que consumen una API REST (Iris: mensajera de los dioses, el arcoíris; une interfaz y servicios) |
| **NOVA** | Navegación, Orquestación y Vistas para Apps | Desarrollo de apps móviles React Native + Expo que consumen una API REST |

---

## 1. Diagnóstico de partida (resumen)

| Problema | Evidencia | Consecuencia |
|---|---|---|
| Copiar y pegar que se va desviando | `code-review` difiere 266 líneas entre todoqueso y focusbusiness. `code-review-backend` difiere 585 frente a evalia_api. `git-comments` difiere 198 | Las mejoras no llegan a todos los proyectos |
| Datos del proyecto dentro del agente | Versiones, "Estado del proyecto", "no hay `app/Jobs/`" | El agente no se puede reutilizar en monolitos similares |
| Bloque de memoria pegado (~130 líneas por agente) | `memory: project` ya lo inyecta solo | Cerca del 40 % del prompt es desperdicio |
| Skills "pedidas" en vez de precargadas | "Carga la skill X" en el cuerpo | Carga poco fiable |
| Solo lectura "por prompt" | `code-review` y `git-agent` tienen Write/Edit | Riesgo de cambios no deseados |
| Ningún agente fija el modelo | Todos `inherit`, salvo dos agentes de evalia-frontend (opus y sonnet) | Review sin el modelo adecuado, git caro |
| Skills de review gigantes | 37–45 KB | Mucho contexto por diff pequeño |
| `settings.json` con permisos de un solo uso subidos a git | Decenas de `sed`/`rm` con rutas temporales | Ruido y posibles riesgos |
| Copias a mano de skills de Boost | focusbusiness y evalia_api sin Boost | Skills desactualizadas respecto a la versión instalada |

---

## 2. Arquitectura de distribución

### 2.1 Qué vive dónde

| Lugar | Contenido | Quién lo mantiene |
|---|---|---|
| **Repo `ai-infra-code`** | Agentes, skills, hooks, rules de trabajo (fuente), plantillas | Equipo SLAS (PRs al repo) |
| **`.claude/settings.json`** del proyecto | Marketplace + plugins activos + permisos curados | Proyecto |
| **`.claude/ai-infra.json`** del proyecto | Configuración del flujo git y del stack (ver §5.1) | Proyecto |
| **`.claude/rules/rules-infra/`** | Rules de trabajo **sincronizadas** desde el plugin. No se editan | Generado (`/slas-core:sync`) |
| **`.claude/rules/business/`** | Reglas de negocio del proyecto | Equipo del proyecto |
| **`.claude/skills/project-profile/`** | Stack, versiones, módulos de referencia, desviaciones | Proyecto |
| **`.claude/skills/<boost>`** | Skills oficiales generadas por Laravel Boost. No se editan | `php artisan boost:update` |
| **`.claude/agent-memory/`** | Memoria de cada agente en el proyecto | Agentes |
| **`.claude/settings.local.json`** | Permisos personales y temporales (fuera de git) | Cada desarrollador |

### 2.2 Estructura del repo

```
ai-infra-code/
├── .claude-plugin/
│   └── marketplace.json
├── plugins/
│   ├── slas-core/                 # transversal a todos los stacks
│   │   ├── .claude-plugin/plugin.json
│   │   ├── agents/
│   │   │   ├── lupa.md
│   │   │   ├── thot.md
│   │   │   └── hermes.md
│   │   ├── skills/
│   │   │   ├── commit/            # /slas-core:commit
│   │   │   ├── comment/           # /slas-core:comment
│   │   │   ├── branch/            # /slas-core:branch
│   │   │   ├── review/            # /slas-core:review  → lanza LUPA
│   │   │   ├── review-report/     # formato único del reporte de LUPA
│   │   │   ├── git-flow/          # reglas del flujo de ramas y PR
│   │   │   ├── init/              # /slas-core:init   → prepara un proyecto
│   │   │   ├── sync/              # /slas-core:sync   → sincroniza rules de trabajo
│   │   │   └── mirror/            # /slas-core:mirror → regenera el espejo multi-IA (§11)
│   │   ├── bin/ai-infra           # generador del espejo (Node)
│   │   ├── githooks/              # pre-push / pre-commit universales (§11.6)
│   │   ├── rules/                 # fuente de las rules de trabajo (se copian a cada proyecto)
│   │   │   └── git/…
│   │   ├── hooks/hooks.json
│   │   └── scripts/               # hooks en Node (multiplataforma, Windows incluido)
│   ├── slas-laravel/              # backend Laravel, compartido por NEXO y ATLAS
│   │   ├── agents/atlas.md
│   │   ├── skills/
│   │   │   ├── service-repository/   (núcleo + references/inertia.md + references/api.md)
│   │   │   ├── api-contract/         (versionado V1/V2, Resources, Sanctum)
│   │   │   └── lupa-laravel/         (§0 + references/)
│   │   └── rules/backend/…
│   ├── slas-react/                # React web compartido por NEXO e IRIS (sin agente)
│   │   ├── skills/
│   │   │   ├── react-composition/    (Custom Hooks, Container/Presenter, controlados, Control/Render Props, Compound)
│   │   │   ├── react-best-practices/ (TS estricto, estado, formularios, renderizado y rendimiento)
│   │   │   ├── ux-ui-web/            (principios; los tokens de cada proyecto van en su project-profile)
│   │   │   └── lupa-react/           (base del review web: composición, renderizado, tipado)
│   │   └── rules/react/…
│   ├── slas-inertia/              # monolito Laravel + Inertia + React
│   │   ├── agents/nexo.md
│   │   ├── skills/
│   │   │   ├── frontend-architecture/  (páginas, módulos, hooks CRUD bajo resources/js)
│   │   │   ├── inertia-contract/       (props ↔ tipos TS, Wayfinder)
│   │   │   └── lupa-inertia/
│   │   └── rules/inertia/…
│   ├── slas-spa/                  # frontend React + TS puro (SPA con Vite)
│   │   ├── agents/iris.md
│   │   ├── skills/
│   │   │   ├── spa-architecture/     (Service → Hook → Component, módulos, Axios, auth, alertas)
│   │   │   ├── api-consumer/         (contrato con API versionada v1 legacy / v2, tipado de respuestas, errores)
│   │   │   ├── seo-react-spa/        (react-helmet-async, JSON-LD, sitemap, OG para crawlers)
│   │   │   └── lupa-spa/
│   │   └── rules/spa/…
│   └── slas-mobile/               # React Native + Expo
│       ├── agents/nova.md
│       ├── skills/
│       │   ├── rn-architecture/      (api → service → hook → screen, expo-router, route groups por rol, contextos)
│       │   ├── rn-best-practices/    (StyleSheet por tema, listas y rendimiento móvil, teclado, safe areas, permisos, plataformas)
│       │   ├── rn-composition/       (patrones de React + Slots y variantes de estilo)
│       │   ├── ux-ui-mobile/         (principios móviles; tokens del proyecto en su project-profile)
│       │   ├── api-consumer/         (mismo contrato que slas-spa)
│       │   └── lupa-rn/
│       └── rules/mobile/…
├── templates/
│   ├── settings.json
│   ├── ai-infra.json
│   ├── project-profile/SKILL.md
│   └── rules/business/README.md
├── CHANGELOG.md
└── README.md
```

**Combinaciones por tipo de proyecto:**

| Tipo | Plugins |
|---|---|
| Monolito (todoqueso, focusbusiness) | `slas-core` + `slas-laravel` + `slas-react` + `slas-inertia` |
| API (evalia_api) | `slas-core` + `slas-laravel` |
| Frontend React (evalia-frontend) | `slas-core` + `slas-react` + `slas-spa` |
| Mobile (EvalIA-App) | `slas-core` + `slas-mobile` |

> - **`slas-react`** reúne lo que comparten el monolito y la SPA (composición, buenas prácticas y renderizado, UX/UI web). Se mantiene una sola vez.
> - **`api-consumer`** es la misma skill en `slas-spa` y `slas-mobile` (las dos consumen la misma API v1/v2). Se escribe una vez en el repo y el build del plugin la copia a ambos, para no depender de que un plugin requiera otro.
> - **Nombres genéricos vs. de cliente:** las carpetas y archivos que viven dentro de cada proyecto son genéricos (`rules-infra/`, `business/`, `ai-infra.json`). Los plugins sí llevan el prefijo del cliente (`slas-core`) porque su nombre se convierte en el comando (`/slas-core:commit`): si dos clientes usaran `core`, sus comandos chocarían en la máquina de quien trabaja para ambos.

### 2.3 Instalación para el equipo

- **Nombre del marketplace único por cliente:** el repo se llama `ai-infra-code` en la organización de cada cliente, pero el `name` del `marketplace.json` lleva el prefijo del cliente (`slas-ai-infra-code`). Así un desarrollador que trabaja para varios clientes puede tener varios marketplaces instalados sin choques.
- **La cuenta u organización de GitHub es configurable por proyecto.** El repo del marketplace (`owner/ai-infra-code`) y el repo del propio proyecto se declaran en `.claude/ai-infra.json` (ver §5.1). `/slas-core:init` usa esos valores para generar el `settings.json`.
- Cada proyecto incluye en `.claude/settings.json` el marketplace (`extraKnownMarketplaces`) y los plugins (`enabledPlugins`). Quien clona el repo recibe la invitación a instalarlos.
- El acceso al repo privado usa las credenciales git de cada máquina (`gh auth login` + `gh auth setup-git`). No hay tokens en el repo.
- Versionado: `version` semver en cada `plugin.json`, más tags (`v1.0.0`). La actualización se hace con `claude plugin update <plugin>@slas-ai-infra-code` o con auto-update por usuario.

---

## 3. Laravel Boost: convivencia

| Se encarga Boost (no se edita) | Se encarga ai-infra-code |
|---|---|
| `laravel-best-practices`, `pest-testing`, `inertia-react-development`, `fortify-development`, `wayfinder-development`, `tailwindcss-development`, `infer-conventions` | Arquitectura Service-Repository, contrato Inertia↔TS, composición, review, git, flujo de ramas |

- Boost genera esas skills **según la versión instalada** de cada paquete. Por eso rindió tan bien en todoqueso.
- **Acción:** instalar Boost 2.x en focusbusiness y evalia_api y borrar las copias a mano de `laravel-best-practices` y `pest-testing`.
- NEXO y ATLAS **precargan** con `skills:` tanto las de Boost como las del plugin.
- Un hook impide editar las skills listadas en `boost.json` (se perderían con `boost:update`).

---

## 4. Rules: de trabajo (precargadas) y de negocio (por proyecto)

### 4.1 Dos niveles

| Nivel | Carpeta | Origen | ¿Se edita? |
|---|---|---|---|
| **Trabajo** (cómo trabajamos en SLAS) | `.claude/rules/rules-infra/` | Se sincroniza desde los plugins | No. Un hook lo bloquea, y los cambios van por PR a `ai-infra-code` |
| **Negocio** (reglas de cada proyecto) | `.claude/rules/business/` | El equipo del proyecto | Sí |

### 4.2 Por qué se sincronizan (y no se leen directo del plugin)

- Los plugins de Claude Code **no pueden distribuir rules**: no hay carpeta `rules/` en el formato de plugin.
- Copiarlas al repo de cada proyecto hace que estén disponibles para **todo el equipo, CI y sesiones en la nube**, aunque alguien no tenga el plugin instalado.
- Para que no se desvíen como pasó con los agentes:
  - Cada archivo lleva cabecera `<!-- ai-infra-code: generado vX.Y.Z — no editar -->`.
  - Un hook **PreToolUse** bloquea las ediciones en `.claude/rules/rules-infra/**`.
  - Un hook **SessionStart** compara la versión de las rules con la del plugin y avisa (o ejecuta `/slas-core:sync`).

### 4.3 Formato (nativo de Claude Code, se cargan según la ruta)

```markdown
---
paths:
  - "app/Http/Controllers/**/*.php"
---
<!-- ai-infra-code: generado v1.0.0 — no editar -->
# Controllers
- Delgados: validan con FormRequest, autorizan y delegan al Service.
- …
```

### 4.4 Rules de trabajo iniciales

| Archivo | `paths` | Contenido |
|---|---|---|
| `rules-infra/git/flow.md` | (siempre) | Tipos de rama, bases, recorrido por QA, PR y merges siempre manuales |
| `rules-infra/backend/controllers.md` | `app/Http/Controllers/**` | Delgado, FormRequest, autorización, sin queries |
| `rules-infra/backend/services.md` | `app/Services/**` | Transacción con rollback, reglas de negocio, sin queries directas |
| `rules-infra/backend/repositories.md` | `app/Repositories/**` | Único lugar de queries, sin N+1, `#[Bind]` |
| `rules-infra/backend/migrations.md` | `database/migrations/**` | Solo aditivas, sin NOT NULL sin default, sin editar migraciones mergeadas |
| `rules-infra/backend/tests.md` | `tests/**` | Sin auth + 403 + validación + `Http::fake()` |
| `rules-infra/frontend/pages.md` | `resources/js/pages/**` | Wayfinder, props tipadas, cero `any` |
| `rules-infra/frontend/components.md` | `resources/js/components/**` | Capas, composición, sin `.css` nuevo |
| `rules-infra/code/comments.md` | (siempre) | Comentarios mínimos, máximo 100 caracteres |
| `rules-infra/spa/services.md` | `src/Services/**` | Un service por recurso, solo llamadas HTTP tipadas, sin estado ni UI |
| `rules-infra/spa/hooks.md` | `src/hooks/**` | Hooks CRUD: estado de carga y error, sin JSX, consumen services |
| `rules-infra/spa/components.md` | `src/**/*.tsx` | Composición, sin llamadas HTTP directas, cero `any` |
| `rules-infra/mobile/services.md` | `services/**` | Usan el cliente de `api/api.ts`; no crean otro Axios |
| `rules-infra/mobile/screens.md` | `app/**` | Pantallas delgadas: orquestan hooks, navegación con expo-router |
| `rules-infra/mobile/components.md` | `components/**` | `StyleSheet` por tema, listas virtualizadas, safe areas |

> Los `paths` de SPA y mobile parten de la estructura actual de evalia-frontend y EvalIA-App. Si otro proyecto usa otra estructura, ajusta los globs en su `ai-infra.json` (`rulesPaths`), sin editar las rules.

### 4.5 `.ai/rules` de todoqueso

Hoy existen en `.ai/rules` (generadas con `record-rule` de Boost; ya traen frontmatter `paths:`). Se migran a `.claude/rules/business/` con `git mv` y se borra `index.md`. Así se cargan solas cuando se toca la ruta, sin depender de que el agente lea el índice.

Boost tiene la ruta `.ai/rules` fija en código: para que no siga grabando ahí ni publique su guía, el proyecto agrega `config/boost.php` con `'rules' => ['enabled' => false]` (Laravel fusiona la clave con su configuración por defecto) y ejecuta `php artisan boost:update`.

---

## 5. Git: ramas, commits y PR (rediseño)

### 5.1 Configuración del flujo por proyecto — `.claude/ai-infra.json`

```json
{
  "stack": "monolith-inertia",
  "github": {
    "owner": "mi-organizacion",
    "repo": "focusbusiness",
    "marketplace": "mi-organizacion/ai-infra-code"
  },
  "taskPrefix": "FB",
  "git": {
    "branchPattern": "{tipo}/{codigo}",
    "sprintBranchPattern": "feature/sprint-*",
    "testBranch": "qa",
    "releaseFrom": "develop",
    "protected": ["main", "develop"],
    "mergePolicy": "manual",
    "overrides": {}
  }
}
```

> - `github`: cuenta u organización personalizable por proyecto.
> - `taskPrefix`: **un prefijo distinto por proyecto** (`TQ` en todoqueso, `FB` en focusbusiness…). El código de tarea siempre tiene la forma `PREFIJO-número` (`TQ-12`, `FB-35`).
> - Los tipos de rama, sus bases y su recorrido por defecto vienen del **catálogo** (abajo), que vive en la skill `git-flow` del plugin. El proyecto solo declara `overrides` si se aparta del estándar.
> - `mergePolicy: manual`: **los PR y los merges siempre los hace una persona.** Los agentes crean ramas, redactan commits y redactan el comment del PR, pero nunca abren un PR ni hacen merge.

#### Flujo hacia producción

```
feature/FB-35 ──PR──▶ qa ──(aprobado)──PR──▶ develop ──PR──▶ main   (producción vía develop)
fix/FB-36     ──PR──▶ qa ──(aprobado)──PR──▶ main  o  develop       (según dónde está el error)
hotfix/FB-37  ──PR──▶ qa ──(aprobado)──PR──▶ main
```

- **Toda rama pasa primero por `qa`** para ser probada. Única excepción: `docs`, `test` y `style` **pueden** ir directo a `develop` cuando la persona lo decida (depende del caso).
- Tras la aprobación en QA:
  - `feature` (y el resto de tipos) va a `develop`, y el código llega a producción cuando `develop` se promueve a `main`.
  - `fix` y `hotfix` pueden ir **directo a `main`**, solo si pasaron QA.
- Todos los PR y merges de cada tramo son **manuales**.

#### Sincronización después de un merge a `main`

Cuando un `fix` o `hotfix` entra directo a `main`, la corrección debe llegar al resto para no perderse:

```
main ──merge manual──▶ develop
main ──merge manual──▶ qa
main ──merge manual──▶ ramas de sprint / ramas abiertas que lo necesiten
```

- Objetivo: que **todas las ramas queden siempre alineadas con `main`**.
- Lo hace una persona. HERMES puede **detectar y avisar** qué ramas están detrás de `main` (`git rev-list --count <rama>..origin/main`), pero no hace el merge.
- `/slas-core:comment` agrega este recordatorio al final del comment cuando la rama es `fix` o `hotfix` (ver §5.4).

#### Catálogo de tipos de rama (skill `git-flow`)

HERMES usa las descripciones para **sugerir el tipo** cuando el usuario describe la tarea sin decirlo ("hay que arreglar el cálculo en producción" → `hotfix`). Si dos tipos encajan, pregunta.

| Tipo | Cuándo usarlo | Nace de | 1.er PR | Tras aprobar QA | Commit |
|---|---|---|---|---|---|
| `feature` | Funcionalidad nueva que viene de una HU o un análisis técnico | develop / sprint | **qa** | develop | `feat` |
| `fix` (alias `bug`) | Corrección de un error detectado en develop, QA o producción, sin urgencia | develop (o main si el error está en producción) | **qa** | main o develop | `fix` |
| `hotfix` | Error **en producción** que no puede esperar al ciclo normal | **main** | **qa** | **main** | `fix` |
| `task` | Trabajo técnico de una HU que no es funcionalidad visible: ajustes, configuración, datos | develop / sprint | qa | develop | según el diff |
| `refactor` | Reestructurar código **sin cambiar comportamiento** | develop / sprint | qa | develop | `refactor` |
| `perf` | Mejora de rendimiento (queries, N+1, caché, bundle) sin cambio funcional | develop | qa | develop | `perf` |
| `chore` | Mantenimiento: actualizar dependencias, limpieza, configuración menor | develop | qa | develop | `chore` |
| `docs` | Solo documentación (README, guías, comentarios de API) | develop | qa **o** develop (según el caso) | develop | `docs` |
| `test` | Solo agregar o corregir tests, sin tocar código de producción | develop | qa **o** develop (según el caso) | develop | `test` |
| `style` | Formato o estilo del código sin cambiar lógica (Pint, Prettier) | develop | qa **o** develop (según el caso) | develop | `style` |
| `ci` | Pipelines, GitHub Actions, scripts de despliegue | develop | qa | develop | `ci` |
| `build` | Sistema de build y entorno: Docker, Vite, composer/npm scripts | develop | qa | develop | `build` |
| `release` | Preparar la promoción de `develop` a producción: changelog, bump de versión | develop | qa | main | `chore(release)` |
| `spike` | Investigación o prueba de concepto; **no se mergea** (PR en borrador como mucho) | develop | — | — | — |
| `revert` | Deshacer un cambio ya mergeado | rama donde está el cambio | qa | esa misma rama | `revert` |

> Para `docs`, `test` y `style`, HERMES y `comment` muestran las dos opciones y la persona elige.

Reglas del catálogo:
- **El código de tarea es obligatorio** (`feature/FB-35`). Si no hay código, HERMES lo pide; no inventa uno.
- El nombre siempre en minúsculas: `{tipo}/{PREFIJO-número}`.
- `sprint` significa la rama del sprint activo (`feature/sprint-*`); si hay varias, HERMES pregunta cuál.

### 5.2 Agente **HERMES** + skill `/slas-core:branch`

**Entrada:** código de tarea (`FB-35`) + tipo del catálogo **o** una descripción de la tarea + base opcional.

**Flujo:**
1. Lee `.claude/ai-infra.json` y el catálogo de `git-flow`. Si `ai-infra.json` no existe, pregunta y propone crearlo.
2. Si no recibió el tipo, lo **sugiere** a partir de la descripción usando el catálogo y pide confirmación.
3. Valida el tipo y el código (`{taskPrefix}-\d+`).
4. Resuelve la base: la indicada o, si no, la primera permitida para ese tipo (catálogo + `overrides`). Si es `sprint`, lista las ramas `feature/sprint-*` y pregunta cuál.
5. Comprobaciones previas:
   - árbol de trabajo limpio (si no, avisa: stash o commit primero),
   - `git fetch`,
   - la base está al día con el remoto,
   - la rama no existe ni local ni remotamente.
6. Crea la rama: `git switch -c {tipo}/{codigo} origin/{base}`.
7. **No hace push** salvo que se le pida.
8. Informa: rama creada, base y **recorrido esperado** (p. ej. `qa → develop`). Guarda la base en `git config branch.<rama>.slas-base` para que `comment` calcule el diff correcto.
9. **Nunca abre PR ni hace merge**: eso lo hace siempre una persona.

**Configuración:** `model: haiku` · `tools: Bash, Read` · `maxTurns: 10`.

### 5.3 Skill `/slas-core:commit` (antes `git-commits`)

**Mantiene:** dos versiones (inglés y español), listas para copiar. **Solo redacta**, no ejecuta `git commit`.

**Nuevo:**
1. Lee la rama actual (`git branch --show-current`) y la interpreta con `branchPattern`:
   - `feature/FB-35` → tipo `feature`, código `FB-35`.
   - Si no cumple el patrón: avisa y pide el código.
2. Mapea el tipo de rama al tipo de commit con la columna **Commit** del catálogo (§5.1). Por ejemplo: `feature` → `feat`, `fix` y `hotfix` → `fix`, `refactor` → `refactor`. Para `task` decide según el diff (`refactor`, `chore`, `test`, `docs`).

3. Analiza `git diff --staged` (o el árbol de trabajo si no hay nada en stage).
4. Formato:

```
feat(FB-35): add cash flow summary by currency

- Add CashFlowSummaryService with per-currency aggregation
- Expose summary prop in CashFlowController
- Cover authorization and validation in Pest
```

```
feat(FB-35): agrega resumen de flujo de caja por moneda

- Agrega CashFlowSummaryService con agregación por moneda
- Expone la prop summary en CashFlowController
- Cubre autorización y validación en Pest
```

**Configuración:** skill con `context: fork` y `agent: thot`. THOT usa `model: haiku` y `disallowedTools: Write, Edit`.

### 5.4 Skill `/slas-core:comment` (antes `git-comments`) — rediseño completo

**Objetivo:** un comentario **corto y concreto** que un programador u otro agente pueda leer para entender la tarea, evaluarla, probarla y desplegarla.

**Plantilla fija (4 secciones, nada más):**

```markdown
## FB-35 · <título corto>
`feature/FB-35` → `qa` → `develop`

### 🎯 Objetivo
<1–3 líneas: qué pedía el requerimiento de la tarea.>

### 🧩 Solución
<3–6 viñetas: qué contexto se usó y qué se hizo para resolverlo. Archivos o módulos clave.>

### 🧪 Cómo probar
1. <paso concreto o ruta en la app>
2. `php artisan test --filter=CashFlowSummary`

### 🚀 Cómo desplegar
- **Migraciones:** `php artisan migrate` (2026_11_10_add_currency_to_cash_flows)
- **Seeders:** `php artisan db:seed --class=PermissionsSeeder`
- **Comandos:** `php artisan wayfinder:generate` · `php artisan queue:restart`
- **SQL manual:** ```sql UPDATE … ```
- **Variables de entorno:** `TRON_API_KEY=` (nueva, requerida)
- **Dependencias:** `composer install` · `npm ci && npm run build`
- **Configuración:** <cambios en servicios externos, cron, colas>
```

**Reglas:**
- Cada sección de despliegue que **no aplique se omite**. Si nada aplica: `Sin pasos de despliegue adicionales.`
- Máximo aproximado: **40 líneas**. Sin tablas de archivos ni resumen del diff línea por línea.
- **Objetivo:** lo escribe la persona a partir del **análisis técnico o la HU** de la tarea. Si no lo da, la skill lo pide; nunca lo inventa a partir del diff. (Más adelante habrá agentes que generen análisis técnicos e HU y alimenten este campo.)
- **Recorrido del PR:** se toma del catálogo según el tipo de rama (p. ej. `hotfix` → `qa` → `main`) y se muestra en la cabecera. Si alguien pide preparar el PR de un `feature`, `fix` o `hotfix` directo a `main` o `develop` sin pasar por `qa`, la skill lo advierte.
- **El diff se calcula contra la rama de origen** (`merge-base` con `branch.<rama>.slas-base`), no contra `qa`, que puede contener trabajo de otras ramas.
- La skill **solo redacta** el texto. El PR lo abre una persona.
- **Para `fix` y `hotfix`** agrega al final:

  ```markdown
  ### 🔁 Después del merge a main
  Sincronizar manualmente `main` → `develop` y `main` → `qa` (y ramas de sprint abiertas) para que la corrección no se pierda.
  ```

**Detección automática para "Cómo desplegar":**

| Si el diff contiene… | Agrega |
|---|---|
| `database/migrations/*` nuevos | `php artisan migrate` + nombres |
| `database/seeders/*` nuevos o modificados | `db:seed --class=…` |
| `app/Console/Commands/*` nuevos | Comando a ejecutar o programar |
| Claves nuevas en `.env.example` o `config/*` con `env()` | Variables de entorno |
| `composer.json` / `package.json` | `composer install` / `npm ci && npm run build` |
| `routes/*` (monolito) | `php artisan wayfinder:generate` |
| `app/Jobs/*` o cambios en colas | `php artisan queue:restart` |
| `routes/console.php` / schedule | Verificar cron / scheduler |
| `config/*` | `php artisan config:cache` |

### 5.5 PR y merges: siempre manuales (aplicado por hook)

- Un hook **PreToolUse** sobre `Bash` bloquea a cualquier agente:
  - `gh pr create` y `gh pr merge` (los PR los abre y mergea una persona),
  - `git merge` y `git rebase` sobre `main`, `develop` o `qa`,
  - `git push` a `main`, `develop` o `qa`,
  - `git push --force` a cualquier rama.
- Mensaje: "Los PR y merges son manuales en SLAS. Usa /slas-core:comment para preparar el texto del PR."

### 5.6 Mantenimiento del entorno de IA: de `main` a `main`

La adopción de ai-infra-code en un proyecto (y cualquier cambio posterior que solo toque la configuración de IA) es **mantenimiento**, no una feature:

- Rama `chore/…` que **nace de `main`** y su PR **vuelve a `main`**, sin pasar por `qa`.
- El diff solo puede tocar `.claude/`, `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.ai-infra/`, el espejo (`.agents/`, `.codex/`, `.kiro/`, `.grok/`, `.factory/`, `.cursor/`, `.gemini/`, `.github/agents|instructions`, `.githooks/`), `boost.json` y `config/boost.php`. **Nunca código de la aplicación**; si hace falta, va en otra rama con su flujo normal.
- Instalar Laravel Boost toca `composer.json`/`composer.lock`: se hace con `composer require laravel/boost --dev` **sin `-W`**, para que no se actualice ningún otro paquete, y se revisa el diff del lock.
- Tras el merge manual a `main`, sincronización manual `main` → `develop`, `qa` y ramas abiertas.
- Está en la rule `git/flow.md` y en el catálogo de `git-flow` como `chore` (IA), commit `chore(ai)`.

---

## 6. Agentes: formato actualizado

### 6.1 Reglas comunes

- Sin bloque de memoria pegado (`memory: project` lo inyecta).
- `description` corta (sirve para decidir cuándo delegar), sin ejemplos largos.
- Sin datos del proyecto: esos viven en `project-profile`, `ai-infra.json` y las rules.
- `skills:` para precargar. **Por verificar:** si acepta nombres de skills de plugin.
- `model` y `effort` explícitos.
- Solo lectura real con `disallowedTools`.

### 6.2 Tabla

| Agente | Plugin | `model` | `effort` | Herramientas | `skills:` precargadas |
|---|---|---|---|---|---|
| NEXO | slas-inertia | inherit (opus recomendado) | high | todas | project-profile, service-repository, frontend-architecture, react-composition, react-best-practices, inertia-contract + Boost (laravel-best-practices, pest-testing, inertia-react-development, wayfinder-development, tailwindcss-development) |
| ATLAS | slas-laravel | inherit | high | todas | project-profile, service-repository, api-contract + Boost (laravel-best-practices, pest-testing) |
| IRIS | slas-spa | inherit | high | todas | project-profile, spa-architecture, api-consumer, react-composition, react-best-practices, ux-ui-web (+ seo-react-spa al tocar páginas públicas) |
| NOVA | slas-mobile | inherit | high | todas | project-profile, rn-architecture, api-consumer, rn-composition, rn-best-practices, ux-ui-mobile |
| LUPA | slas-core | opus | high | sin Write/Edit | review-report + las skills `lupa-*` de su stack según `ai-infra.json`: monolito → `lupa-laravel` + `lupa-react` + `lupa-inertia`; API → `lupa-laravel`; SPA → `lupa-react` + `lupa-spa`; mobile → `lupa-rn` |
| THOT | slas-core | haiku | low | sin Write/Edit | git-flow |
| HERMES | slas-core | haiku | low | Bash, Read | git-flow |

### 6.3 Skills como punto de entrada (orquestan a los agentes)

| Comando | Qué hace |
|---|---|
| `/slas-core:branch FB-35 feature` | Lanza HERMES |
| `/slas-core:commit` | Lanza THOT en `context: fork` |
| `/slas-core:comment` | Lanza THOT en `context: fork` |
| `/slas-core:review [alcance]` | Lanza LUPA en `context: fork` |
| `/slas-core:init` | Prepara un proyecto: `settings.json`, `ai-infra.json`, `project-profile`, rules de trabajo, verificación de Boost |
| `/slas-core:sync` | Actualiza `.claude/rules/rules-infra/` a la versión del plugin |

> `init` y `sync` llevan `disable-model-invocation: true`: solo los ejecuta el usuario.

### 6.4 Skills de review más livianas

- `lupa-laravel` y `lupa-inertia`: `SKILL.md` de menos de 500 líneas con **§0 de bloqueantes al inicio**.
- El detalle va en archivos enlazados (`references/seguridad.md`, `references/tests.md`, …) que LUPA solo lee si el diff toca esa área.
- LUPA puede repartir el trabajo: un subagente revisa backend y otro frontend, y LUPA consolida y verifica los hallazgos.

---

## 7. Hooks (`slas-core/hooks/hooks.json`, scripts en Node)

| Evento | Matcher | Acción |
|---|---|---|
| SessionStart | — | Detecta el stack (`ai-infra.json`, `boost.json`, `composer.json`, `package.json`), inyecta un resumen del perfil y comprueba la versión de `rules/rules-infra` |
| PreToolUse | `Bash` | Bloquea `migrate:fresh`, `db:wipe`, migraciones fuera de testing, `git push --force`, `git reset --hard`, `gh pr create/merge`, merge o push a `main`/`develop`/`qa` |
| PreToolUse | `Edit\|Write` | Protege `.env*`, `vendor/`, `node_modules/`, skills de Boost, `.claude/rules/rules-infra/**`, y pregunta antes de editar migraciones ya mergeadas |
| PostToolUse | `Edit\|Write` (`.php`) | Ejecuta `vendor/bin/pint` sobre el archivo editado |
| PostToolUse | `Edit\|Write` (`.ts`/`.tsx`) | Ejecuta Prettier y ESLint `--fix` sobre el archivo |
| PostToolUse | `Edit\|Write` (`routes/**`) | `php artisan wayfinder:generate`, solo si el proyecto usa Wayfinder |
| SubagentStop | NEXO / ATLAS / IRIS / NOVA | Barrera de calidad: si Pint o los tipos de lo tocado fallan, sale con código 2 para que siga trabajando. Verificado: el matcher filtra por `agent_type` (§12) |

> Los hooks en el frontmatter de un agente se **ignoran** en agentes de plugin. Por eso todo va en `hooks/hooks.json`.

---

## 8. Limpieza de `settings.json` en los proyectos

- Pasar los permisos de un solo uso (`sed`, `rm` sobre rutas temporales, `pest -c phpunit.local-tmp.xml`, …) a `settings.local.json`.
- Dejar en el `settings.json` compartido una lista curada:
  - `php artisan test *`, `./vendor/bin/pest *`, `./vendor/bin/pint --test *`, `php artisan route:list *`
  - `npm run types:check`, `npm run lint:check`, `npm run format:check`
  - `git status`, `git diff *`, `git log *`, `git branch *`, `git show *`
- Agregar `extraKnownMarketplaces` y `enabledPlugins`.

---

## 9. Hoja de ruta

### Fase 1 — Monolitos

| # | Paso | Resultado |
|---|---|---|
| 0 | ✅ **Prueba de verificación** con un plugin mínimo | Hecho: las 3 dudas confirmadas (§12) |
| 1 | ✅ Crear el repo `ai-infra-code` (privado) + marketplace `slas-ai-infra-code` | Esqueleto instalable |
| 2 | ✅ **slas-core**: THOT, HERMES, LUPA (motor), `commit`, `comment`, `branch`, `review`, `git-flow`, `init`, `sync`, hooks | Git y review unificados |
| 2b | ✅ **Generador del espejo** (`ai-infra mirror`) en slas-core + git hooks universales (§11) | Espejo multi-IA por proyecto |
| 3 | ✅ **slas-laravel**: `service-repository` unificado (3 versiones → núcleo + referencias), `lupa-laravel`, rules de backend | Backend compartido |
| 4 | ✅ **slas-react** (`react-composition`, `react-best-practices`, `ux-ui-web`, `lupa-react`) + **slas-inertia**: NEXO (fusión tq + fb), `frontend-architecture`, `inertia-contract`, `lupa-inertia`, rules de frontend | Agente de monolito |
| 5 | ⏳ **Piloto todoqueso** (después del merge de ai-infra-code a `main`; rama de IA desde `main`, §5.6): `init`, `ai-infra.json`, `project-profile`, migrar `.ai/rules` a `rules/business`, limpiar settings, borrar agentes viejos, generar el espejo y probarlo con Codex | Comparar rendimiento contra el agente actual |
| 6 | ⏳ **focusbusiness**: instalar Boost, `init`, borrar copias (rama de integración `dev`) | Segundo monolito migrado |

### Fases siguientes

- **Fase 2 — APIs:** ATLAS + `api-contract` sobre evalia_api.
- **Fase 3 — React TS:** **IRIS** + `slas-spa` sobre evalia-frontend. `slas-react` ya existe desde la fase 1 (lo usa NEXO).
- **Fase 4 — Mobile:** **NOVA** + `slas-mobile` sobre EvalIA-App.

#### De dónde sale cada skill nueva (fases 3 y 4)

| Skill del plugin | Origen en el proyecto actual | Qué cambia |
|---|---|---|
| `slas-react:react-composition` | `react-composition-patterns` (evalia-frontend, todoqueso, focusbusiness) | Se unifican las 3 copias |
| `slas-react:react-best-practices` | `react-best-practices` (evalia-frontend, focusbusiness) | Lo genérico (TS, estado, renderizado) queda en el plugin; PrimeReact, Tailwind y rutas van al `project-profile` |
| `slas-react:ux-ui-web` | `ux-ui` (evalia-frontend, focusbusiness) | Principios en el plugin; la paleta `evalia-*` va al `project-profile` |
| `slas-spa:spa-architecture` | `react-frontend-architecture` (evalia-frontend) | Sin rutas fijas del proyecto |
| `slas-spa:api-consumer` | Secciones "Contrato con la API" de `code-review-frontend` y `code-review-app` | Skill propia y compartida con mobile |
| `slas-spa:seo-react-spa` | `seo-react-spa` (evalia-frontend) | Lo específico de doctores pasa a `business/` |
| `slas-spa:lupa-spa` + `slas-react:lupa-react` | `code-review-frontend` (366 líneas) | §0 corta al inicio, detalle en archivos enlazados |
| `slas-mobile:rn-architecture` | `react-native-architecture` (723 líneas) | Se recorta a menos de 500 líneas; detalle en archivos enlazados |
| `slas-mobile:rn-best-practices` | `react-native-best-practices` | Igual, sin datos propios del proyecto |
| `slas-mobile:rn-composition` | `react-native-composition-patterns` (651 líneas) | Se recorta; mantiene Slots y variantes de estilo |
| `slas-mobile:ux-ui-mobile` | `react-native-ux-ui` | Principios en el plugin; tokens de `constants/theme.ts` al `project-profile` |
| `slas-mobile:lupa-rn` | `code-review-app` (431 líneas) | §0 corta al inicio, detalle en archivos enlazados |

> Los agentes `seo-technical-expert` y `laravel-docker-devops` de los proyectos actuales quedan fuera de estas fases; se revisarán después.

---

## 10. Decisiones

### Tomadas (v0.3)

| # | Tema | Decisión |
|---|---|---|
| 1 | Cuenta de GitHub | Configurable por proyecto en `ai-infra.json → github` (dueño, repo y marketplace) |
| 2 | Flujo a producción | `feature`, `fix` y `hotfix` pasan **siempre primero por `qa`**. Tras aprobar: `feature` → `develop` (que se promueve a `main`); `fix` y `hotfix` pueden ir directo a `main` |
| 3 | Tipos de rama | Catálogo completo con descripción de uso, base, recorrido y tipo de commit (§5.1) |
| 3b | PR y merges | **Siempre manuales.** Los agentes nunca abren PR ni hacen merge; un hook lo impide |
| 3c | Código de tarea | Siempre `PREFIJO-número`, con un prefijo distinto por proyecto (`TQ-12`, `FB-35`) definido en `ai-infra.json → taskPrefix` |
| 4 | Objetivo en `comment` | Lo escribe la persona a partir del análisis técnico o la HU; más adelante lo alimentarán agentes |
| 5 | Agente de ramas | **HERMES** — Herramienta de Estructura de Ramas, Merges y Estrategia de Sprints |
| 3d | Recorrido del resto de tipos | **Todas las ramas pasan por `qa`.** `docs`, `test` y `style` pueden ir directo a `develop` según el caso |
| 3e | Sincronización | Tras un `fix`/`hotfix` en `main`: merge manual `main` → `develop`, `main` → `qa` y ramas abiertas. Todas las ramas siempre alineadas con `main` |

### Pendientes

Ninguna de diseño. Lo siguiente es migrar los proyectos (§9, §13.4).

| # | Tema | Decisión |
|---|---|---|
| 6 | Nombre y ubicación | Proyecto `ai-infra-code` en `ia-labs/slas/`; un `ai-infra-code` por cliente |
| 7 | Espejo multi-IA | Base Claude Code; espejo automático y obligatorio en cada proyecto (§11) |
| 8 | Nombres dentro de cada proyecto | Genéricos y en inglés: `.claude/rules/rules-infra/` (trabajo), `.claude/rules/business/` (negocio), `.claude/ai-infra.json` (configuración) |
| 9 | Agentes de frontend | **IRIS** (React + TS, SPA) y **NOVA** (React Native + Expo), con `slas-react` compartido entre NEXO e IRIS |

---

## 11. Espejo para otros entornos de IA

### 11.1 Principio

- **La base siempre es Claude Code.** Todo se diseña, escribe y prueba primero ahí.
- **El espejo es de una sola dirección:** Claude Code → otras IAs. Lo que se edite a mano en un archivo espejo se pierde en la siguiente generación (un hook lo impide; ver 11.5).
- **El espejo existe siempre, en cada proyecto**, y se sube a git, para que cualquiera que clone el repo con Codex, Kiro, Grok u otra IA tenga las mismas reglas desde el primer momento.
- Las IAs objetivo se declaran en `ai-infra.json → mirror.targets`. Si el proyecto tiene `boost.json`, se usa por defecto su lista de `agents`.

```json
"mirror": {
  "targets": ["codex", "kiro", "grok_build", "cursor", "copilot", "factory", "gemini", "amp"]
}
```

### 11.2 Qué lee cada IA (verificado en documentación oficial, 2026-11-14)

| IA | Instrucciones | Skills | Subagentes | Hooks que bloquean |
|---|---|---|---|---|
| **Codex** | `AGENTS.md` desde la raíz hasta el directorio de trabajo. **Máx. 32 KiB** en total | `.agents/skills` | `.codex/agents/*.toml` | `.codex/hooks.json` (mismos eventos que Claude Code) |
| **Kiro** | `.kiro/steering/*.md` (`inclusion: fileMatch`) + `AGENTS.md` | `.kiro/skills` | `.kiro/agents/*.md` | `.kiro/hooks/*.json` (cualquier salida ≠ 0 bloquea) |
| **Grok Build** | `AGENTS.md`, `CLAUDE.md` **y `.claude/rules/` directamente** | `.grok/skills` | `.grok/agents/` (también lee `.claude/agents`) | `.grok/hooks/*.json` (también lee los de Claude Code) |
| **Cursor** | `.cursor/rules/*.mdc` (`globs`) + `AGENTS.md` | `.agents/skills`, `.claude/skills` | **lee `.claude/agents`** | `.cursor/hooks.json` (también lee los de Claude Code) |
| **Copilot** | `.github/instructions/*.instructions.md` (`applyTo`) + `AGENTS.md` | `.agents/skills`, `.claude/skills` | `.github/agents/*.agent.md` | `.github/hooks/*.json` |
| **Factory** | `AGENTS.md` (anidados bajo demanda) | `.agents/skills`, `.factory/skills` | `.factory/droids/*.md` | `.factory/hooks.json` (mismos eventos que Claude Code) |
| **Gemini CLI** | `GEMINI.md` (o `AGENTS.md` con `context.fileName`) | `.agents/skills` | `.gemini/agents/*.md` | `BeforeTool` en `.gemini/settings.json` |
| **Amp** | `AGENTS.md` (anidados bajo demanda; archivos con `globs:`) | `.agents/skills`, `.claude/skills` | — (no hay formato de archivo) | — (no documentado) |

**Mínimo común:** `AGENTS.md` (raíz + anidados) y `.agents/skills/`. Todo lo demás son adaptadores por IA.

### 11.3 Qué se convierte y a dónde

| Origen (Claude Code) | Espejo |
|---|---|
| `CLAUDE.md` + rules sin `paths` | `AGENTS.md` raíz (bloque propio, < 32 KiB por Codex) + `GEMINI.md` |
| Rules con `paths:` (`.claude/rules/rules-infra/**`, `business/**`) | `.ai-infra/rules/<id>.md` (Codex, Factory, Amp, Gemini) · `.kiro/steering/*.md` (`fileMatch`) · `.cursor/rules/*.mdc` (`globs`) · `.github/instructions/*.instructions.md` (`applyTo`). Grok no necesita conversión. Se descartaron los `AGENTS.md` anidados: ensucian las carpetas del código y Codex no los carga por debajo del directorio de trabajo |
| Índice de rules por ruta | Tabla en el bloque ai-infra del `AGENTS.md` raíz: "al tocar `app/Http/Controllers/**`, lee `.ai-infra/rules/…`" |
| Skills (de los plugins y del proyecto) | `.agents/skills/` · `.kiro/skills/` · `.grok/skills/` |
| Agentes (NEXO, ATLAS, IRIS, NOVA, LUPA, THOT, HERMES) | `.codex/agents/*.toml` · `.kiro/agents/*.md` · `.factory/droids/*.md` · `.github/agents/*.agent.md` · `.gemini/agents/*.md` · `.cursor/agents/` · `.grok/agents/` |
| Hooks de seguridad | La misma guardia del CLI (`node .ai-infra/bin/ai-infra.cjs guard`) en `.codex/hooks.json` y `.factory/hooks.json`. Para Kiro, Copilot, Gemini, Cursor, Grok y Amp no hay adaptador: los cubren los git hooks universales (§11.6) |
| MCP | **No se toca:** lo gestiona Laravel Boost |

**Importante:** las skills y agentes de los plugins **solo existen dentro de Claude Code**. El espejo los **materializa** como archivos en el proyecto para que las otras IAs puedan leerlos.

### 11.4 Convivencia con Laravel Boost

- Boost ya escribe guías en `AGENTS.md` y skills en `.agents/skills`, `.kiro/skills`, `.grok/skills`, `.factory/skills`, etc. para las IAs de `boost.json`.
- El generador **no toca** lo de Boost:
  - En `AGENTS.md` y `CLAUDE.md` escribe solo dentro de su propio bloque `<!-- ai-infra:start -->` … `<!-- ai-infra:end -->`, y respeta el bloque de Boost.
  - No sobrescribe las skills que Boost gestiona.
- Boost no genera subagentes, hooks ni rules por ruta: eso lo cubre el espejo.

### 11.5 Cómo se mantiene siempre actualizado

| Disparador | Acción |
|---|---|
| Hook **PostToolUse** (Claude Code) al editar `.claude/**` o `CLAUDE.md` | Regenera el espejo en segundo plano |
| Hook **SessionStart** | Si cambió la versión de los plugins o el espejo está desactualizado (hash en `.ai-infra/mirror.lock.json`), lo regenera |
| `/slas-core:mirror` | Regeneración manual |
| `ai-infra mirror --check` en **CI** o **pre-commit** | Falla si el espejo no coincide con la base. Así nadie sube cambios de Claude Code sin su espejo |
| Hook **PreToolUse** (Claude Code) | Bloquea la edición directa de archivos espejo y explica que se edita la fuente en `.claude/` |

Cada archivo espejo lleva la cabecera `<!-- generado por ai-infra-code vX.Y.Z desde <fuente> — no editar -->`.

### 11.6 Red de seguridad universal: git hooks

Los hooks de cada IA tienen formatos distintos y Amp no tiene. Por eso las reglas críticas también se aplican como **git hooks** del proyecto (`.githooks/` + `git config core.hooksPath .githooks`, que configura `/slas-core:init`):

- `pre-push`: bloquea `push` a `main`, `develop` y `qa`, y el `push --force`.
- `pre-commit`: ejecuta `ai-infra mirror --check` y bloquea los commits en ramas protegidas.

Funcionan igual para **cualquier IA y para las personas**.

- `core.hooksPath` hace que git deje de ejecutar `.git/hooks`. Por eso `.githooks/` trae un wrapper para cada hook de cliente (`pre-commit`, `commit-msg`, `post-commit`, `post-checkout`, `pre-push`, …) que **encadena el hook local de la máquina** si existe (p. ej. graphify).
- `pre-commit` fija el bit ejecutable de `.githooks/*` en el índice: en Windows entran como `100644` y macOS/Linux los ignorarían.
- `testBranch` (`qa`) nunca es protegida, aunque figure en `protected`: los conflictos de un PR a `qa` se resuelven en `qa` local y se sube `qa`.
- Una persona puede saltar el bloqueo de ramas protegidas en una sincronización intencional con `AI_INFRA_ALLOW_PROTECTED=1`.

### 11.7 Dónde vive el generador

- Un solo archivo Node sin dependencias: `slas-core/bin/ai-infra.cjs`, con el wrapper `slas-core/bin/ai-infra` (los plugins agregan `bin/` al PATH de Bash en Claude Code).
- Extensión `.cjs` a propósito: en proyectos con `"type": "module"` un `.js` se cargaría como ESM y fallaría.
- `init` y `mirror` lo copian a cada proyecto como `.ai-infra/bin/ai-infra.cjs`: los git hooks y los hooks de Codex/Factory funcionan sin Claude Code. Para regenerar el espejo sí hace falta el marketplace (instalado por Claude Code, o `AI_INFRA_ROOT` apuntando a un clon de este repo).
- No se publica en npm por ahora.

---

## 12. Resultados de la verificación (paso 0)

Prueba hecha el 2026-11-14 con Claude Code **2.1.325** (actualizado desde 2.1.302) y un plugin mínimo (`spike-core`) cargado con `--plugin-dir`.

| # | Duda | Resultado | Evidencia |
|---|---|---|---|
| 1 | ¿`skills:` de un agente puede precargar una skill de un plugin? | ✅ **Sí, con nombre corto y con nombre de plugin.** `skills: [spike-core:canary]` y `skills: [canary]` funcionan | Los dos agentes de prueba devolvieron el token secreto de la skill sin usar herramientas |
| 2 | JSON exacto de `extraKnownMarketplaces` | ✅ Confirmado en la referencia oficial | Ver abajo |
| 3 | ¿El hook `SubagentStop` puede filtrar por agente? | ✅ **Sí.** El matcher compara con `agent_type`; para agentes de plugin se usa `^plugin:agente$` | El hook con `^spike-core:probe-ns$` se disparó solo para ese agente; el de matcher sin coincidencia no se disparó |

**Formato confirmado para cada proyecto (`.claude/settings.json`):**

```json
{
  "extraKnownMarketplaces": {
    "slas-ai-infra-code": {
      "source": { "source": "github", "repo": "<owner>/ai-infra-code" },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "slas-core@slas-ai-infra-code": true,
    "slas-laravel@slas-ai-infra-code": true,
    "slas-inertia@slas-ai-infra-code": true
  }
}
```

**Hallazgos adicionales que afectan el diseño:**

- `extraKnownMarketplaces` solo se aplica **después de que cada persona confía en la carpeta**. En una carpeta no confiada (incluido `claude -p`) se ignora sin aviso.
- Los marketplaces de terceros traen **`autoUpdate` desactivado** por defecto. Lo activamos en el `settings.json` del proyecto.
- **Las sesiones de Claude Code en la nube no cargan plugins.** Las rules de trabajo sí llegan, porque están copiadas en el repo del proyecto (§4.2). Las skills y los agentes no; el espejo materializado (§11.3) puede servir más adelante como respaldo.
- Fuentes de marketplace disponibles: `github`, `git` (cualquier host, también GitLab o Bitbucket), `url`, `file`, `directory` y `settings`.


---

## 13. Estado de implementación (v0.1.0)

### 13.1 Qué hay

| Pieza | Estado |
|---|---|
| Marketplace `slas-ai-infra-code` con 6 plugins | ✅ `claude plugin validate` en verde (marketplace y cada plugin) |
| Agentes NEXO, ATLAS, IRIS, NOVA, LUPA, THOT, HERMES | ✅ |
| CLI `ai-infra`: `init`, `sync`, `mirror [--check]`, `guard`, `session-start`, `post-edit`, `quality-gate`, `pre-commit`, `pre-push` | ✅ |
| Hooks de Claude Code (SessionStart, PreToolUse, PostToolUse, SubagentStop) | ✅ |
| Espejo: Codex, Kiro, Grok, Cursor, Copilot, Factory, Gemini, Amp | ✅ (guardias solo en Codex y Factory, §11.3) |
| Git hooks universales con encadenado de hooks locales | ✅ |
| Proyectos migrados | ⏳ Ninguno: se migran después del merge a `main` (§9) |

### 13.2 Pruebas hechas

En un repo de prueba con remoto propio, `"type": "module"` y un hook local en `.git/hooks`:

- `init` detecta el stack, activa plugins, sincroniza rules, crea el perfil y genera el espejo. Dos `mirror` seguidos: 0 cambios.
- Clon nuevo con `core.autocrlf=true`: `mirror --check` en verde.
- Guardia: deniega `gh pr create`, `git push --force`, editar `.env` y archivos del espejo; permite `git status`.
- Git hooks: bloquean el commit directo en `develop` y el push a `main`; el hook local de la máquina se sigue ejecutando.
- Agentes en headless con `--plugin-dir`:
  - HERMES crea `feature/SM-12` desde `origin/develop` y guarda la base.
  - LUPA revisa un diff con fallos sembrados y devuelve 15 hallazgos con regla citada y checklist, sin corregir nada.
  - THOT redacta el comment con las 4 secciones; `/slas-core:commit` redacta el commit bilingüe.

### 13.3 Hallazgos que cambiaron el diseño

| Hallazgo | Cambio |
|---|---|
| Un `.js` copiado a un proyecto `"type": "module"` se carga como ESM | CLI renombrado a `ai-infra.cjs` |
| `String.replace` interpreta secuencias con `$` del texto de `CLAUDE.md` | El bloque de `AGENTS.md` se reemplaza con función |
| Con `autocrlf` git entrega CRLF y el espejo se daba por editado | Todo texto se lee normalizado a LF |
| `core.hooksPath` desactiva `.git/hooks` (p. ej. graphify) | Wrappers que encadenan el hook local |
| `AGENTS.md` > 32 KiB en proyectos con `CLAUDE.md` grande | Tabla de agentes con la primera frase; mover secciones por ruta a `rules/business`; aviso en `mirror` |
| Boost 2.10 renombró skills (`pest-testing` → `testing-best-practices`, `fortify-development` → `developing-with-fortify`) | Los agentes aceptan los dos nombres; `pest-testing` ya no se precarga |
| `disallowedTools: Write` impide escribir memoria aunque `memory` la habilite | LUPA, THOT y HERMES sin `memory` (son de solo lectura) |
| Un agente de plugin guarda memoria en `.claude/agent-memory/<plugin>-<agente>/` | Al migrar, la memoria de los agentes viejos se mueve ahí (p. ej. `fullstack-laravel-react` → `slas-inertia-nexo`) |
| `git switch -c x origin/<base>` deja la base como upstream | HERMES usa `--no-track` |
| focusbusiness usa `dev` como rama de integración | `init` la detecta (`--release` para forzarla) |

### 13.4 Para la migración de cada proyecto

- Rama de IA desde `main` (§5.6); comprobar antes del commit que el diff solo tiene archivos de IA.
- Revisar si `.claude/settings.local.json` está versionado: sacarlo del índice borra la copia local de quien haga merge; se decide con la persona.
- Si el proyecto ya tenía un espejo hecho a mano (`.agents/agents`, `.codex/agents`), se borra para que `mirror` no lo dé por omitido.
- Mover a `rules/business` lo que hoy está en agentes, skills o `.ai/rules` (ver `docs/migration-notes/`).
