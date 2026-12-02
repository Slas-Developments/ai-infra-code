---
trigger: glob
description: "Regla SLAS: Services (SPA). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "src/Services/**"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-spa:spa-services.md — no editar -->

Regla SLAS: Services (SPA). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Services (SPA)

Detalle: `slas-spa-api-consumer` §4.

- Un service por recurso; una función por endpoint.
- Solo transporte: sin estado de React, sin notificaciones, sin navegación, sin JSX.
- Usa la instancia única del cliente HTTP. Nunca `axios.create`, `fetch` directo ni header `Authorization` a mano.
- La versión y el recurso se declaran una vez: `const BASE = "v2/recurso"`. Un service no mezcla versiones.
- Código nuevo en la versión vigente de la API (ver `project-profile`); legacy solo si no hay equivalente.
- Request y response tipados con las interfaces del proyecto. Cero `any` y cero `as` forzado sobre la respuesta.
- El service desenvuelve el sobre y devuelve el dato tipado; ningún hook repite ese desempaquetado.
- Query params opcionales pasan por `cleanParams` (sin `null`, `undefined` ni `""`).
- Las lecturas aceptan `signal?: AbortSignal` y lo pasan al cliente.
- No captura errores: los propaga (el interceptor ya los normaliza).
- Mapeo wire → form fuera del service (va en el hook).
- Peculiaridad del contrato resuelta aquí, con un comentario corto del porqué.
