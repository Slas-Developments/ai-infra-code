---
trigger: glob
description: "Regla SLAS: Services (móvil). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "services/**"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-mobile:mobile-services.md — no editar -->

Regla SLAS: Services (móvil). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Services (móvil)

- Usan la instancia única del cliente HTTP de `api/`; nunca `axios.create()` ni el token puesto a mano.
- Una función por endpoint, con params y retorno tipados; la URL base en una constante `BASE`.
- Desenvuelven el sobre de la API y devuelven datos de dominio: el hook nunca ve `.data.data`.
- Contrato (sobre por versión, errores, paginación, uploads): skill `slas-mobile-api-consumer`.
- Código nuevo contra la versión vigente de la API; no se migran llamadas legacy sin pedirlo.
- Sin estado de React, sin `Alert`, sin navegación, sin mapeo wire → form (es del hook).
- Query params opcionales limpiados con el helper compartido antes de enviarlos.
- Listados paginados devuelven datos + `meta`; nunca un array plano que pierda el total.
- Uploads: `RNFile` + guard `isRNFile()`; números con `String()` en `FormData`.
- Un módulo nativo opcional se carga con `require` perezoso en un solo service que lo encapsula.
- Cero `any`; respuestas tipadas con el tipo de sobre del proyecto.
