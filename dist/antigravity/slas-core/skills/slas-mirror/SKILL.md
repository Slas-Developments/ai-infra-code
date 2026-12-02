---
name: slas-mirror
description: "Regenera o verifica el contexto compartido y los espejos heredados para Kiro, Grok, Cursor, Copilot, Factory y Amp."
---

<!-- generado por ai-infra-code v0.3.0 desde slas-core:mirror — no editar -->

Ejecuta esta operación solo cuando la persona la solicite explícitamente.

# Espejo multi-IA

```bash
ai-infra mirror <argumentos>
```

Si `ai-infra` no está en el PATH, usa `node .ai-infra/bin/ai-infra.cjs`.

## Qué genera

| Fuente (Claude Code) | Espejo |
|---|---|
| `CLAUDE.md` + rules sin `paths` | Bloque `ai-infra` en `AGENTS.md` (respeta el bloque de Laravel Boost) |
| Rules con `paths` | `.ai-infra/rules/` + índice en `AGENTS.md` · `.kiro/steering/` · `.cursor/rules/*.mdc` · `.github/instructions/` |
| Skills de plugins y del proyecto | `.agents/skills/` · `.kiro/skills/` · `.grok/skills/` |
| Agentes | `.kiro/agents/` · `.factory/droids/` · `.github/agents/` · `.cursor/agents/` · `.grok/agents/` |
| Guardias | `.factory/hooks.json` · `.githooks/` |

Las IAs objetivo salen de `.claude/ai-infra.json → mirror.targets` (o de `boost.json → agents`).

Para Codex, instala los plugins desde el marketplace y los subagentes en el perfil personal. El generador ignora `Codex` como destino heredado. Las skills compartidas en `.agents/skills/` siguen reservadas a los demás destinos que usan esa ruta.
Antigravity usa sus plugins nativos y el contexto de `AGENTS.md`.

## Reglas

- El espejo es de **una sola dirección**: los archivos generados no se editan (un hook lo impide).
- `--check` falla si alguien cambió `.claude/` sin regenerar o editó un archivo espejo a mano. Lo ejecuta el git hook `pre-commit`.
- Archivos que ya existían y no son del espejo **no se sobrescriben**: se listan como omitidos para que la persona decida.
- Todo el espejo se sube a git.
