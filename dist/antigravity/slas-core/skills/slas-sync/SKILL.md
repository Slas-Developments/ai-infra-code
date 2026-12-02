---
name: slas-sync
description: "Sincroniza las reglas de trabajo y el contexto compartido del proyecto SLAS con los estándares de su stack."
---

<!-- generado por ai-infra-code v0.3.0 desde slas-core:sync — no editar -->

Ejecuta esta operación solo cuando la persona la solicite explícitamente.

# Sincronizar rules de trabajo

```bash
ai-infra sync-project
```

Si `ai-infra` no está en el PATH, usa `node .ai-infra/bin/ai-infra.cjs`.

- `.claude/rules/rules-infra/` queda idéntica a las rules de los plugins activos: se crean las nuevas, se actualizan las cambiadas y se eliminan las que ya no existen.
- **Nunca edites `rules-infra/` a mano**: los cambios se proponen en el repo ai-infra-code.
- Las reglas propias del proyecto van en `.claude/rules/business/`.

Al terminar, muestra la lista de cambios del proyecto. Cada persona actualiza su instalación de plugins en su entorno.
