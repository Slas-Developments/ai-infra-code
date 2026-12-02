---
trigger: model_decision
description: "Regla SLAS: Comentarios en el código. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
---

<!-- generado por ai-infra-code v0.3.0 desde slas-core:code-comments.md — no editar -->

Regla SLAS: Comentarios en el código. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.3.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Comentarios en el código

- Mínimos: el código se explica con buenos nombres. Si un nombre necesita un comentario para entenderse, renómbralo.
- Máximo 100 caracteres por comentario. Una línea; sin bloques largos ni banners decorativos.
- Comenta el **porqué** (restricción de negocio, workaround, decisión no obvia), nunca el **qué** hace la línea.
- Sin código comentado: se borra; el historial está en git.
- Sin comentarios de autoría, fecha ni historial de cambios (`// agregado por…`, `// v2`, `// fix FB-35`).
- `TODO` solo con código de tarea: `// TODO(FB-35): <qué falta>`. Sin código, no se deja.
- PHPDoc/JSDoc solo cuando aporta tipo que el lenguaje no expresa (genéricos, shapes de arrays) o en APIs públicas.
- No repitas en el comentario lo que ya dicen la firma y los tipos.
- Idioma: el que use el proyecto en su código existente; no mezcles idiomas dentro de un mismo archivo.
