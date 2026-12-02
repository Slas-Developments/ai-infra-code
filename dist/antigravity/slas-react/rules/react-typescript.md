---
trigger: glob
description: "Regla SLAS: TypeScript. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "**/*.ts, **/*.tsx, **/tsconfig*.json"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-react:react-typescript.md — no editar -->

Regla SLAS: TypeScript. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# TypeScript

- Cero `any`, `as any` o `<any>`. Tipo desconocido: `unknown` + narrowing.
- Sin `as unknown as T`, `@ts-ignore` ni `@ts-expect-error` sin justificación en el PR.
- `tsconfig` estricto intacto: no relajes `strict`, `strictNullChecks` ni `noImplicitAny`.
- No añadas `skipLibCheck` ni desactives reglas de lint para tapar errores.
- Tipos de dominio y de respuesta en el directorio de tipos compartido del proyecto, nunca inline.
- Props con `type`/`interface` con nombre; tipa el parámetro, sin `React.FC`.
- `type` para uniones e intersecciones; `interface` para objetos que se extienden.
- Estados y enums del backend como uniones literales; etiquetas con `Record<Union, string>`.
- Deriva tipos (`Pick`, `Omit`, extensión) en vez de redefinir uno existente de la misma fuente.
- Montos y decimales que llegan como string se conservan como string; no `Number`/`parseFloat`.
- Convención de nombres de tipos (prefijo `I` o no, sufijos de formulario): la del `project-profile`.
- Dependencias nuevas fijadas con `^` sobre versión concreta y solo con aprobación.
