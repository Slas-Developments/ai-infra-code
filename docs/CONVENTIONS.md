# Convenciones para escribir agentes, skills y rules en ai-infra-code

Guía obligatoria para cualquier persona o agente que agregue contenido a los plugins. El diseño general está en [PROPUESTA.md](PROPUESTA.md).

## 1. Principios

1. **Nada propio de un proyecto dentro de un plugin.** Nombres de proyecto (todoqueso, focusbusiness, evalia…), paletas de color, rutas exactas de un repo, módulos concretos o reglas de negocio van al `project-profile` o a `.claude/rules/business/` del proyecto. Cuando migres contenido y encuentres algo así, anótalo en `docs/migration-notes/<proyecto>.md` para el paso de migración.
2. **Una sola fuente por tema.** Si dos proyectos tienen versiones distintas de la misma skill, se fusionan: se queda lo mejor de cada una y se eliminan contradicciones (si hay una contradicción real, elige la opción más estricta y anótalo en las notas de migración).
3. **Español** para el contenido; identificadores de código, nombres de archivos y frontmatter en inglés.
4. **Comentarios en código de ejemplo: mínimos** (máximo 100 caracteres).

## 2. Skills (`plugins/<plugin>/skills/<nombre>/SKILL.md`)

```markdown
---
name: <nombre-en-kebab-case, igual que la carpeta>
description: <qué es y cuándo usarla, 1–3 frases, máx. ~600 caracteres; empieza con verbo o sustantivo concreto>
---
```

- Campos opcionales permitidos: `when_to_use`, `paths`, `allowed-tools`, `disallowed-tools`, `context`, `agent`, `model`, `effort`, `disable-model-invocation`, `user-invocable`, `argument-hint`.
- **`SKILL.md` de menos de 500 líneas.** Lo extenso va en `references/<tema>.md`, y `SKILL.md` enlaza cada archivo diciendo **cuándo** leerlo.
- Las skills de review (`lupa-*`) abren con `## 0. Prioridad — bloqueantes de producción`: lista corta y numerada (B1, B2… / F1, F2…). Todo lo demás se ordena por severidad.
- Cada skill de arquitectura termina con un **checklist** verificable.
- Se invocan como `<plugin>:<nombre>` (p. ej. `slas-laravel:service-repository`).

## 3. Agentes (`plugins/<plugin>/agents/<nombre>.md`)

```markdown
---
name: <nombre en minúsculas: nexo, atlas, iris, nova, lupa, thot, hermes>
description: <1–2 frases: qué hace y cuándo delegarle. Sin ejemplos largos>
model: inherit | opus | sonnet | haiku
effort: low | medium | high
color: <red|blue|green|yellow|purple|orange|pink|cyan>
memory: project
skills:
  - <plugin>:<skill>        # skills del plugin, con prefijo
  - laravel-best-practices  # skills de Laravel Boost o del proyecto, nombre corto
tools: ...                  # opcional
disallowedTools: ...        # opcional (Write, Edit en agentes de solo lectura)
---
```

- **Sin bloque de memoria pegado**: `memory: project` ya inyecta las instrucciones.
- **Sin datos de proyecto**: el agente lee al empezar el `project-profile` (skill del proyecto) y `.claude/ai-infra.json`.
- Cuerpo de **menos de 150 líneas**: rol, flujo de trabajo, qué skill aplica a qué, verificación y entrega.
- Los agentes de plugin **ignoran** `hooks`, `mcpServers`, `permissionMode` e `initialPrompt` en el frontmatter: no los uses.

## 4. Rules de trabajo (`plugins/<plugin>/rules/<área>/<tema>.md`)

Se copian a `.claude/rules/rules-infra/<área>/<tema>.md` de cada proyecto con `/slas-core:sync`.

```markdown
---
paths:
  - "app/Http/Controllers/**/*.php"
---
<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-core:sync -->
# <Tema>

- Regla corta y verificable.
```

- Sin `paths` = la rule se carga siempre. Úsalo solo para lo verdaderamente transversal.
- Máximo ~40 líneas por archivo: son recordatorios precisos, no tutoriales (el detalle vive en las skills).
- Nombres de archivo en inglés.

## 5. Plantilla de `project-profile` (por proyecto)

Ver `templates/project-profile/SKILL.md`. Es una skill del proyecto (`.claude/skills/project-profile/SKILL.md`) con: stack y versiones, estructura real de carpetas, módulos de referencia canónicos, desviaciones del estándar y por qué, comandos de verificación del proyecto, y tokens de diseño si aplica.
