---
name: init
description: "Prepara el contexto compartido de un proyecto SLAS, declara su stack, sincroniza reglas, crea el perfil y prepara los git hooks."
---

<!-- generado por ai-infra-code v0.3.0 desde slas-core:init — no editar -->

Desde la raíz del proyecto, ejecuta `codex plugin marketplace list --json`. Usa el campo `root` de la entrada `slas-ai-infra-code` y ejecuta `node "<root>/plugins/slas-core/bin/ai-infra.cjs"` con los argumentos de abajo. Si Codex devuelve un error o JSON inválido, informa el fallo de la consulta. Si la lista válida no contiene SLAS, indica `codex plugin marketplace add Slas-Developments/ai-infra-code --ref main`.
Usa `--update-plugins`: actualiza el marketplace, reutiliza los plugins instalados y agrega solo los que falten para el stack. El proyecto guarda la selección en `.codex/config.toml`. Después ejecuta `install-codex-agents` con ese mismo CLI.

# Inicializar ai-infra-code en este proyecto

Argumentos: `<argumentos>`

## 1. Ejecutar el inicializador

```bash
ai-infra init --codex --update-plugins --prefix <PREFIJO> [--stack <stack>] [--ref <rama-del-marketplace>]
```

Si el comando `ai-infra` no está en el PATH, usa `node .ai-infra/bin/ai-infra.cjs` o la ruta del plugin.

- Sin `--prefix` y sin `.claude/ai-infra.json` previo, pregunta el prefijo de tarea del proyecto (p. ej. `FB`, `TQ`).
- Si ya existe un stack en `.claude/ai-infra.json`, reutilízalo salvo que la persona solicite cambiarlo explícitamente.
- Si falta el stack, pide a la persona que elija entre `monolith-inertia` (Laravel + Inertia + React), `laravel-api`, `fastapi-api`, `react-spa` y `react-native`. Puedes sugerir uno a partir de `composer.json`, `pyproject.toml`, `requirements.txt` o `package.json`. Ejecuta el CLI con `--stack <stack>` una vez confirmado. En una terminal interactiva, la persona también puede elegir directamente en el menú de `init`.

El comando crea o actualiza:

| Archivo | Contenido |
|---|---|
| `.claude/ai-infra.json` | Stack, GitHub, prefijo de tarea, flujo git y distribución nativa |
| `.claude/rules/rules-infra/` | Rules de trabajo sincronizadas |
| `.claude/rules/business/README.md` | Guía para las reglas de negocio |
| `.claude/skills/project-profile/SKILL.md` | Plantilla del perfil (si no existía) |
| `AGENTS.md` | Índice compacto del contexto y las reglas compartidas del proyecto |
| `.githooks/` + `core.hooksPath` | pre-push y pre-commit universales |

## 2. Completar el project-profile

Analiza el proyecto y rellena `.claude/skills/project-profile/SKILL.md` (no dejes secciones de la plantilla vacías):

1. **Stack y versiones** desde `composer.json` / `package.json` (solo dependencias directas relevantes).
2. **Estructura real** de carpetas (árbol corto de lo que importa).
3. **Módulos de referencia**: el módulo más completo y limpio de cada capa.
4. **Desviaciones** del estándar y estructuras que **no existen** (evita falsos positivos de LUPA).
5. **Comandos de verificación** reales (`composer`/`npm` scripts).
6. **Diseño**: tokens, paleta y librería de UI si aplica.

## 3. Limpiar lo heredado

- Agentes y skills locales que ahora vienen del plugin (`code-review`, `git-agent`, `fullstack-*`, copias de skills de arquitectura): propón eliminarlos y lista lo que vas a borrar.
- Mueve las reglas de negocio que estén en agentes, skills o `.ai/rules` a `.claude/rules/business/<tema>.md` con `paths`.
- Pasa los permisos de un solo uso de `.claude/settings.json` a `.claude/settings.local.json` y deja una lista curada.

## 4. Regenerar y verificar

```bash
ai-infra sync-project
ai-infra sync-project --check
```

Informa qué se creó, qué se eliminó y qué queda pendiente de decidir por la persona.
