---
name: init
description: Prepara un proyecto para trabajar con ai-infra-code — crea .claude/ai-infra.json, activa los plugins del stack, sincroniza las rules de trabajo, genera el project-profile, activa los git hooks y el espejo multi-IA.
disable-model-invocation: true
argument-hint: "<PREFIJO-de-tarea> [--stack monolith-inertia|laravel-api|react-spa|react-native] [--ref develop]"
---

# Inicializar ai-infra-code en este proyecto

Argumentos: `$ARGUMENTS`

## 1. Ejecutar el inicializador

```bash
ai-infra init --prefix <PREFIJO> [--stack <stack>] [--ref <rama-del-marketplace>]
```

Si el comando `ai-infra` no está en el PATH, usa `node .ai-infra/bin/ai-infra.cjs` o la ruta del plugin.

- Sin `--prefix` y sin `.claude/ai-infra.json` previo, pregunta el prefijo de tarea del proyecto (p. ej. `FB`, `TQ`).
- El stack se detecta solo (`composer.json` / `package.json`); confírmalo con la persona si hay duda.

El comando crea o actualiza:

| Archivo | Contenido |
|---|---|
| `.claude/ai-infra.json` | Stack, GitHub, prefijo de tarea, flujo git, objetivos del espejo |
| `.claude/settings.json` | Marketplace `slas-ai-infra-code` y plugins del stack |
| `.claude/rules/rules-infra/` | Rules de trabajo sincronizadas |
| `.claude/rules/business/README.md` | Guía para las reglas de negocio |
| `.claude/skills/project-profile/SKILL.md` | Plantilla del perfil (si no existía) |
| Espejo multi-IA | `AGENTS.md`, `.agents/skills`, `.codex/`, `.kiro/`, … |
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
ai-infra sync
ai-infra mirror
ai-infra mirror --check
```

Informa qué se creó, qué se eliminó y qué queda pendiente de decidir por la persona.
