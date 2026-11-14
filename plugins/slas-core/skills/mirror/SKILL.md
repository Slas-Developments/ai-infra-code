---
name: mirror
description: Regenera o verifica el espejo multi-IA del proyecto — convierte CLAUDE.md, rules, skills y agentes de Claude Code a los formatos de Codex, Kiro, Grok, Cursor, Copilot, Factory, Gemini y Amp.
disable-model-invocation: true
argument-hint: "[--check]"
---

# Espejo multi-IA

```bash
ai-infra mirror $ARGUMENTS
```

Si `ai-infra` no está en el PATH, usa `node .ai-infra/bin/ai-infra.cjs`.

## Qué genera

| Fuente (Claude Code) | Espejo |
|---|---|
| `CLAUDE.md` + rules sin `paths` | Bloque `ai-infra` en `AGENTS.md` (respeta el bloque de Laravel Boost) y `GEMINI.md` |
| Rules con `paths` | `.ai-infra/rules/` + índice en `AGENTS.md` · `.kiro/steering/` · `.cursor/rules/*.mdc` · `.github/instructions/` |
| Skills de plugins y del proyecto | `.agents/skills/` · `.kiro/skills/` · `.grok/skills/` |
| Agentes | `.codex/agents/*.toml` · `.kiro/agents/` · `.factory/droids/` · `.github/agents/` · `.gemini/agents/` · `.cursor/agents/` · `.grok/agents/` |
| Guardias | `.codex/hooks.json` · `.factory/hooks.json` · `.githooks/` |

Las IAs objetivo salen de `.claude/ai-infra.json → mirror.targets` (o de `boost.json → agents`).

## Reglas

- El espejo es de **una sola dirección**: los archivos generados no se editan (un hook lo impide).
- `--check` falla si alguien cambió `.claude/` sin regenerar o editó un archivo espejo a mano. Lo ejecuta el git hook `pre-commit`.
- Archivos que ya existían y no son del espejo **no se sobrescriben**: se listan como omitidos para que la persona decida.
- Todo el espejo se sube a git.
