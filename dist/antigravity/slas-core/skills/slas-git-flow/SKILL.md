---
name: slas-git-flow
description: "Reglas del flujo git de SLAS — catálogo de tipos de rama (cuándo usar cada uno, base, primer PR, destino tras QA y tipo de commit), recorrido hacia producción, sincronización después de un merge a main, política de PR y merges manuales, nombres de rama y esquema git de .claude/ai-infra.json. La precargan HERMES y THOT; consúltala al crear ramas, redactar commits o preparar el comment de un PR."
---

<!-- generado por ai-infra-code v0.3.0 desde slas-core:git-flow — no editar -->

# Flujo git de SLAS

Fuente única del flujo de ramas, commits y PR. Los agentes **HERMES** (ramas) y **THOT** (commits y comments) la precargan. La rule `rules-infra/git/flow.md` es solo el recordatorio corto; el detalle vive aquí.

## 1. Configuración del proyecto — `.claude/ai-infra.json`

Cada proyecto declara su flujo en `.claude/ai-infra.json`. Lee siempre este archivo antes de aplicar el catálogo.

```json
{
  "stack": "monolith-inertia",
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

| Campo | Significado | Valor por defecto |
|---|---|---|
| `taskPrefix` | Prefijo del código de tarea, distinto por proyecto (`TQ`, `FB`…). El código siempre es `PREFIJO-número` | — (obligatorio) |
| `git.branchPattern` | Forma del nombre de rama | `{tipo}/{codigo}` |
| `git.sprintBranchPattern` | Glob de las ramas de sprint | `feature/sprint-*` |
| `git.testBranch` | Rama donde QA prueba (primer PR de casi todo). **Nunca es protegida**: acepta merge y push desde local (ver §3.1) | `qa` |
| `git.releaseFrom` | Rama que se promueve a `main` | `develop` |
| `git.protected` | Ramas donde nadie hace commit ni push directo, ni merge desde un agente. Si incluye `testBranch`, se ignora para esa rama | `["main", "develop"]` |
| `git.mergePolicy` | Quién abre PR y hace merge. Solo existe `manual` | `manual` |
| `git.overrides` | Cambios del proyecto sobre el catálogo, por tipo (ver §6) | `{}` |

- Si `ai-infra.json` no existe, pregunta los valores mínimos (`taskPrefix`) y propone crearlo con `/slas-init`. No inventes un prefijo.
- Si un campo falta, usa el valor por defecto de la tabla.

## 2. Catálogo de tipos de rama

Úsalo para **sugerir el tipo** cuando la persona describe la tarea sin decirlo ("hay que arreglar el cálculo en producción" → `hotfix`). Si dos tipos encajan, pregunta.

| Tipo | Cuándo usarlo | Nace de | 1.er PR | Tras aprobar QA | Commit |
|---|---|---|---|---|---|
| `feature` | Funcionalidad nueva que viene de una HU o un análisis técnico | develop / sprint | **qa** | develop | `feat` |
| `fix` (alias `bug`) | Corrección de un error detectado en develop, QA o producción, sin urgencia | develop (o main si el error está en producción) | **qa** | main o develop | `fix` |
| `hotfix` | Error **en producción** que no puede esperar al ciclo normal | **main** | **qa** | **main** | `fix` |
| `task` | Trabajo técnico de una HU que no es funcionalidad visible: ajustes, configuración, datos | develop / sprint | qa | develop | según el diff |
| `refactor` | Reestructurar código **sin cambiar comportamiento** | develop / sprint | qa | develop | `refactor` |
| `perf` | Mejora de rendimiento (queries, N+1, caché, bundle) sin cambio funcional | develop | qa | develop | `perf` |
| `chore` | Mantenimiento: actualizar dependencias, limpieza, configuración menor | develop | qa | develop | `chore` |
| `chore` (IA) | Mantenimiento del entorno de IA: agentes, skills, rules, `CLAUDE.md`/`AGENTS.md`, espejo multi-IA, Boost. **Sin código de la app** | **main** | **main** (sin `qa`) | — | `chore(ai)` |
| `docs` | Solo documentación (README, guías, comentarios de API) | develop | qa **o** develop (según el caso) | develop | `docs` |
| `test` | Solo agregar o corregir tests, sin tocar código de producción | develop | qa **o** develop (según el caso) | develop | `test` |
| `style` | Formato o estilo del código sin cambiar lógica (Pint, Prettier) | develop | qa **o** develop (según el caso) | develop | `style` |
| `ci` | Pipelines, GitHub Actions, scripts de despliegue | develop | qa | develop | `ci` |
| `build` | Sistema de build y entorno: Docker, Vite, composer/npm scripts | develop | qa | develop | `build` |
| `release` | Preparar la promoción de `develop` a producción: changelog, bump de versión | develop | qa | main | `chore(release)` |
| `spike` | Investigación o prueba de concepto; **no se mergea** (PR en borrador como mucho) | develop | — | — | — |
| `revert` | Deshacer un cambio ya mergeado | rama donde está el cambio | qa | esa misma rama | `revert` |

- `sprint` = la rama del sprint activo (`sprintBranchPattern`). Si hay varias, pregunta cuál.
- `chore` (IA): el diff solo puede tocar `.claude/`, `CLAUDE.md`, `AGENTS.md`, `.ai-infra/`, archivos de integración de IA (`.agents/`, `.codex/`, `.kiro/`, `.grok/`, `.factory/`, `.cursor/`, `.github/agents|instructions`, `.githooks/`), salidas obsoletas registradas en el lock, `boost.json` y `config/boost.php`. Si aparece código de la aplicación, sepáralo en otra rama. Tras el merge a `main`, sincroniza a mano `main` → `develop`, `qa` y ramas abiertas.
- `bug` es alias de `fix`: la rama se crea siempre como `fix/…`.
- Para `docs`, `test` y `style`, muestra las dos opciones de 1.er PR (`qa` o `develop`) y **la persona elige**.
- `task` no tiene tipo de commit fijo: se decide por el diff (`refactor`, `chore`, `test`, `docs`; `feat` solo si el diff agrega funcionalidad visible).
- Los nombres `qa`, `develop` y `main` de la tabla son los valores por defecto de `testBranch`, `releaseFrom` y la rama de producción.

## 3. Flujo hacia producción

```
feature/FB-35 ──PR──▶ qa                         (pruebas)
feature/FB-35 ──PR──▶ develop ──PR──▶ main       (tras aprobar QA; producción vía develop)
fix/FB-36     ──PR──▶ qa,  luego fix/FB-36 ──PR──▶ main o develop   (según dónde está el error)
hotfix/FB-37  ──PR──▶ qa,  luego hotfix/FB-37 ──PR──▶ main
chore/ai-…    ──PR──▶ main                       (mantenimiento de IA; luego main → develop y qa)
```

- **`qa` es solo para probar y nunca se mergea a `develop` ni a `main`**: tiene trabajo de otras ramas que quizá no va a producción. Tras la aprobación, la que avanza es la **rama de trabajo** (`feature`, `fix`, `hotfix`, sprint).
- `develop` recibe ramas de trabajo (`feature`, `fix`, `hotfix`, sprints). `main` recibe `develop` (y `fix`/`hotfix` aprobados en QA).
- **Toda rama pasa primero por `qa`.** Única excepción: `docs`, `test` y `style` **pueden** ir directo a `develop` cuando la persona lo decide.
- Tras la aprobación en QA:
  - `feature` (y el resto de tipos) va a `develop`; llega a producción cuando `develop` se promueve a `main`.
  - `fix` y `hotfix` pueden ir **directo a `main`**, solo si pasaron QA.
- Si alguien quiere llevar un `feature`, `fix` o `hotfix` a `develop` o `main` **sin pasar por `qa`**, adviértelo explícitamente: rompe el flujo acordado.
- **Recorrido esperado** (para cabeceras y avisos): `feature` → `qa → develop`; `fix` → `qa → main` o `qa → develop`; `hotfix` → `qa → main`; `release` → `qa → main`; `revert` → `qa → <rama del cambio>`; el resto → `qa → develop`. En la cabecera, `qa → develop` significa "la rama va a `qa` y, aprobada, la misma rama va a `develop`".

### 3.1 Conflictos con `qa`: se resuelven en `qa`, en local

Si el PR `<rama> → qa` tiene conflictos, **no** se traen los cambios de `qa` a la rama de trabajo: la ensuciarían con trabajo ajeno que después viajaría a `develop` y `main`. Se resuelven en `qa` local y se sube `qa`:

```bash
git switch qa && git pull origin qa
git merge feature/FB-35        # resolver conflictos, git add, git commit
git push origin qa             # permitido: qa no es protegida
```

- `git push --force` sigue prohibido también en `qa`.
- Si el PR a `qa` quedó abierto, GitHub lo marca como mergeado al recibir el push (o se cierra a mano).
- La rama de trabajo queda limpia para su PR a `develop`.

## 4. Sincronización después de un merge a `main`

Cuando un `fix` o `hotfix` entra directo a `main`, la corrección debe llegar al resto:

```
main ──merge manual──▶ develop
main ──merge manual──▶ qa
main ──merge manual──▶ ramas de sprint / ramas abiertas que lo necesiten
```

- Objetivo: **todas las ramas alineadas siempre con `main`**.
- Lo hace una persona. HERMES solo **detecta y avisa** qué ramas están detrás: `git rev-list --count <rama>..origin/main`.
- `/slas-comment` agrega el recordatorio `🔁 Después del merge a main` en los comments de `fix` y `hotfix`.

## 5. PR y merges: siempre manuales

`mergePolicy: manual` significa que **los PR y los merges siempre los hace una persona**. Los agentes:

| Pueden | Nunca |
|---|---|
| Crear ramas locales (`git switch -c`) | `gh pr create`, `gh pr merge` |
| Redactar mensajes de commit | `git commit` (THOT solo redacta) |
| Redactar el comment del PR | `git merge` / `git rebase` sobre `main` o `develop` |
| Detectar ramas desactualizadas | `git push` a `main` o `develop` |
| Hacer push de su propia rama **solo si se les pide** | `git push --force` a cualquier rama |

Un hook de `slas-core` bloquea esos comandos. Si se bloquea uno, no intentes rodearlo: explica que es manual y ofrece `/slas-comment` para preparar el texto del PR.

## 6. Nombres de rama

- Forma: `{tipo}/{PREFIJO-número}` (según `branchPattern`), siempre en **minúsculas** salvo el código: `feature/FB-35`, `hotfix/TQ-12`.
- **El código de tarea es obligatorio** y debe cumplir `^{taskPrefix}-\d+$`. Si no hay código, se pide; nunca se inventa.
- El tipo debe existir en el catálogo (o en `overrides`). `bug` se normaliza a `fix`.
- Sin sufijos descriptivos (`feature/FB-35-login`) salvo que el `branchPattern` del proyecto los incluya.
- Las ramas de sprint siguen `sprintBranchPattern` y no llevan código de tarea.

Para interpretar una rama existente: separa por la primera `/`; la parte izquierda es el tipo y la derecha el código. Si no cumple el patrón, avisa y pide el código.

## 7. `overrides`

Permite que un proyecto se aparte del catálogo sin editar el plugin. Se aplica por tipo y solo reemplaza los campos que declara:

```json
"overrides": {
  "feature": { "base": ["develop"], "firstPr": "qa", "afterQa": "develop" },
  "fix": { "afterQa": "develop" }
}
```

| Clave | Reemplaza la columna |
|---|---|
| `base` | Nace de (lista; la primera es la sugerida) |
| `firstPr` | 1.er PR |
| `afterQa` | Tras aprobar QA |
| `commit` | Commit |

Un override nunca puede quitar el paso por `testBranch` para `feature`, `fix` o `hotfix`, ni cambiar `mergePolicy`.

## 8. Base de la rama (`slas-base`)

Al crear una rama, HERMES guarda su base: `git config branch.<rama>.slas-base <base>`. Los demás la usan así:

- **Diff de la rama** (`comment`, `review`): `git merge-base HEAD origin/<slas-base>` y diff contra ese commit. Nunca contra `qa`, que contiene trabajo de otras ramas.
- Si no hay `slas-base`: usa la base por defecto del catálogo para ese tipo (`develop`, o `main` para `hotfix`) y dilo en la salida.

## Checklist

- [ ] Leí `.claude/ai-infra.json` (o pedí crearlo) y apliqué `overrides`.
- [ ] El tipo existe en el catálogo y el código cumple `{taskPrefix}-\d+`.
- [ ] La base y el recorrido salen del catálogo, no de memoria.
- [ ] Nada salta `qa` sin advertencia (salvo `docs`, `test`, `style` por decisión de la persona).
- [ ] Ningún PR, merge ni push a `main`/`develop`, ni `--force` desde un agente. `qa` sí acepta merge y push desde local.
- [ ] Nada propone mergear `qa` a `develop` o `main`.
- [ ] Para `fix` y `hotfix` se recordó la sincronización desde `main`.
