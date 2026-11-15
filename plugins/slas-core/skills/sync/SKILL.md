---
name: sync
description: Sincroniza las rules de trabajo de ai-infra-code en .claude/rules/rules-infra/ del proyecto con la versión instalada de los plugins, y regenera el espejo multi-IA.
disable-model-invocation: true
---

# Sincronizar rules de trabajo

```bash
ai-infra sync
ai-infra mirror
```

Si `ai-infra` no está en el PATH, usa `node .ai-infra/bin/ai-infra.cjs`.

- `.claude/rules/rules-infra/` queda idéntica a las rules de los plugins activos: se crean las nuevas, se actualizan las cambiadas y se eliminan las que ya no existen.
- **Nunca edites `rules-infra/` a mano**: los cambios se proponen en el repo ai-infra-code.
- Las reglas propias del proyecto van en `.claude/rules/business/`.

Al terminar, muestra la lista de cambios y recuerda que deben subirse a git junto con el espejo.
