---
trigger: glob
description: "Regla SLAS: Componentes React. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "**/*.tsx"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-react:react-components.md — no editar -->

Regla SLAS: Componentes React. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Componentes React

- Solo `.tsx`. Nunca un `.jsx`/`.js` de componente nuevo; si tocas uno, mígralo a `.tsx` tipado.
- Una responsabilidad por componente; ≤ ~150 líneas. Si crece, extrae sub-componentes o un hook.
- La página solo orquesta: importa y compone; no define sub-componentes inline ni lógica de datos.
- Nunca declares un componente dentro de otro componente.
- Primitivos de UI sin datos: no hacen fetch, no leen stores ni contexto de dominio, no navegan.
- Dependencias en un solo sentido: un nivel genérico nunca importa de uno más específico.
- Antes de crear un componente, búscalo en los componentes base y compartidos; reutiliza o extiende.
- Variantes excluyentes con unión discriminada (`mode: 'create' | 'edit'`), no con flags booleanos.
- Elige el patrón de composición con `react-composition`; no lo apliques por costumbre.
- Keys estables del dato (`item.id`); el índice solo en listas estáticas.
- Vistas con datos cubren `loading`, `error` y `empty`.
- Colores y espaciados solo con tokens del tema; sin hex ni `.css` nuevo (ver `project-profile`).
- Interactivos accesibles: `<button>`/`<a>`, `<label>` en inputs, `aria-label` en botones de icono.
- Formularios con estado de envío (sin doble submit) y errores del backend junto a cada campo.
- Nombres descriptivos; booleanos `is`/`has`/`can`/`should`; handlers `handle*`, props `on*`.
- Sin `dangerouslySetInnerHTML` sin sanitizar ni `console.log` de depuración.
