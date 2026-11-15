# Rules de negocio del proyecto

Esta carpeta es del equipo del proyecto. Aquí van las reglas propias del dominio (no las de la forma de trabajo, que viven en `../rules-infra/` y se sincronizan desde ai-infra-code).

Formato (las rules con `paths` se cargan solo al tocar esos archivos):

```markdown
---
paths:
  - "app/Services/Sale/**"
---
# Ventas

- Una venta confirmada no se edita: se anula y se crea otra.
```

- Un tema por archivo, nombres en inglés (`sales.md`, `permissions.md`).
- Reglas cortas y verificables.
- El espejo multi-IA las convierte automáticamente para Codex, Kiro, Cursor y demás.
