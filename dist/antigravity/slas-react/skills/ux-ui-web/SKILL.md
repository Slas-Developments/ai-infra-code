---
name: ux-ui-web
description: "Principios de UX/UI para interfaces web en React: mobile-first y responsive, jerarquía visual, estados del sistema (loading, error, empty, success), feedback e interacción, formularios, accesibilidad WCAG AA y uso de tokens de diseño del tema del proyecto. Úsala al diseñar, revisar o mejorar pantallas, componentes visuales o flujos de usuario."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-react:ux-ui-web — no editar -->

# UX/UI web

Actúa como especialista senior en UX/UI con enfoque **mobile-first**. Esta skill define los **principios**; los valores concretos (paleta, tokens, fuente, radios, componentes base, clases utilitarias propias, librería de UI) viven en la sección **Diseño** del `project-profile`. Léela antes de escribir una sola clase.

Para la sintaxis de Tailwind de la versión instalada, usa la skill de Boost `tailwindcss-development` (si existe) o la documentación oficial.

---

## 1. Tokens de diseño: siempre del tema

- **Nunca hardcodees colores** (`#9586d2`, `bg-[#123456]`, `dark:bg-[#…]`). Usa los tokens del tema del proyecto: semánticos (`bg-background`, `bg-card`, `text-muted-foreground`, `border-border`, `bg-primary`, `bg-destructive`…) o la paleta propia declarada en el `project-profile`.
- Prefiere **tokens semánticos** sobre la escala cruda de la paleta: un token semántico cambia solo con el modo oscuro; un color de escala no.
- **Modo oscuro**: confía en los tokens. Si necesitas `dark:`, mapea a un token del proyecto, nunca a un valor crudo.
- Espaciado, radios, sombras y tipografía desde la escala del tema (múltiplos de 4px en Tailwind). Nada de valores arbitrarios (`p-[13px]`) salvo justificación.
- **Sin archivos `.css` nuevos.** Los estilos van con utilidades; el CSS central del proyecto (el que indique el `project-profile`) es el único lugar para tokens y clases compartidas, y solo se toca si la tarea lo pide.
- Si el proyecto define clases utilitarias propias o componentes base, **úsalos antes** de recomponer el mismo estilo con utilidades sueltas.

---

## 2. Mobile-first y responsive

- Diseña primero para **≥ 320–375px** y escala con breakpoints (`sm:` → `md:` → `lg:` → `xl:`). Las clases sin prefijo son las de móvil.
- **Touch targets ≥ 44×44px** en todo elemento interactivo.
- **Nada solo-hover**: toda interacción funciona con tap y con teclado.
- `min-h-dvh` en lugar de `min-h-screen` (barras del sistema en móvil).
- Tablas y grids anchos dentro de un contenedor con **scroll horizontal propio** (`overflow-x-auto`); la página nunca hace scroll horizontal.
- En móvil, considera tarjetas en lugar de tablas densas, y acciones secundarias en un menú.
- Inputs con tamaño de fuente ≥ 16px en móvil (evita el zoom automático de iOS).
- Imágenes responsivas con dimensiones o `aspect-ratio` reservados (sin saltos de layout).

---

## 3. Jerarquía visual

- **Un único CTA principal** por pantalla o sección; el resto, variantes secundarias o ghost.
- Contraste mínimo **WCAG AA**: 4.5:1 en texto normal, 3:1 en texto grande e iconos significativos. Verifícalo también en modo oscuro.
- Tipografía escalable (`text-sm` en móvil → `text-base` en desktop para cuerpo); encabezados en orden (`h1` → `h2` → `h3`).
- Agrupa por proximidad y separa secciones con espaciado consistente antes que con bordes.
- Variantes de botón estándar: `primary`, `secondary`, `ghost`, `destructive`. Lo destructivo nunca es el botón más prominente salvo en el diálogo de confirmación.

---

## 4. Estados del sistema

Toda vista con datos indica siempre en qué estado está:

| Estado | Qué mostrar |
|---|---|
| `loading` | Skeleton con la forma del contenido (preferido) o spinner del proyecto. Evita saltos de layout. |
| `error` | Mensaje comprensible + acción de recuperación (reintentar, volver). Nunca un stack trace. |
| `empty` | Explicación + CTA para crear el primer elemento, o sugerencia si es un filtro sin resultados. |
| `success` | Confirmación breve (toast o mensaje inline) tras una acción. |

- Datos diferidos o cargados en segundo plano tienen su propio estado vacío o skeleton.
- Acciones asíncronas deshabilitan el disparador y muestran progreso (evita el doble clic).
- Acciones destructivas o irreversibles piden **confirmación** explícita, nombrando lo que se va a borrar.

---

## 5. Interacción y feedback

- Estados `hover`, `focus-visible`, `active` y `disabled` claramente diferenciados.
- **Focus ring visible** en todo control (`focus-visible:ring-2` con el token de anillo del tema).
- Transiciones cortas como base (`transition duration-200`); animaciones importantes respetan `prefers-reduced-motion` (`motion-safe:` / `motion-reduce:`).
- Contenido dinámico (toasts, resultados de búsqueda, contadores) con `aria-live="polite"`.
- Feedback en < 100ms tras la interacción; si la acción tarda, indicador de progreso.
- Mensajes en lenguaje del usuario, no del sistema ("No pudimos guardar el producto" en vez de "Error 422").
- Textos largos, hashes o identificadores: truncados con opción de ver completo o copiar.

---

## 6. Formularios

- **Label visible** siempre (el placeholder no es label).
- Error **inline** junto al campo, con el campo marcado (`aria-invalid`) y el mensaje enlazado (`aria-describedby`).
- Indica los campos obligatorios u opcionales de forma consistente.
- Agrupa campos relacionados (`fieldset` + `legend`) y ordena según el flujo mental del usuario.
- Tipo de input correcto (`email`, `tel`, `number`, `date`) e `inputMode`/`autoComplete` adecuados.
- Botón de envío que refleja el estado (`Guardando…`) y se deshabilita mientras procesa.
- Altura de input cómoda para tacto (≥ 44px).

---

## 7. Accesibilidad

- HTML semántico: `<main>`, `<nav>`, `<header>`, `<section>`, `<button>`, `<a>`.
- Todo lo interactivo es alcanzable y operable por teclado, en orden lógico.
- `aria-label` en controles sin texto visible (botones de icono); iconos decorativos `aria-hidden`.
- `alt` significativo en imágenes de contenido; `alt=""` en decorativas.
- La información nunca depende solo del color (añade icono o texto a estados de éxito o error).
- Modales y menús con foco atrapado, cierre con `Escape` y retorno del foco: usa los primitivos accesibles de la librería de UI del proyecto.

---

## 8. Flujo de trabajo al diseñar o revisar

1. **Contexto**: lee la sección Diseño del `project-profile` y el componente o pantalla actual.
2. **Diagnóstico** (si es revisión): problemas de usabilidad, accesibilidad o responsividad, por severidad.
3. **Propuesta**: describe los cambios con su justificación UX antes de codificar.
4. **Implementación**: componentes base y tokens del proyecto antes que estilos nuevos.
5. **Verificación**: checklist de abajo.

---

## Checklist final

- [ ] Funciona en 375px y escala bien a desktop; sin scroll horizontal de página.
- [ ] Touch targets ≥ 44px; nada depende solo de hover.
- [ ] Estados `loading`, `error`, `empty` (y `success` si hay acción) cubiertos.
- [ ] Colores solo por tokens del tema; sin hex ni valores arbitrarios; modo oscuro correcto.
- [ ] Sin archivos `.css` nuevos; componentes base y clases del proyecto reutilizados.
- [ ] Contraste WCAG AA en claro y oscuro.
- [ ] Labels, `aria-label` en iconos, foco visible y navegación por teclado.
- [ ] Acciones destructivas con confirmación.
- [ ] Animaciones importantes respetan `prefers-reduced-motion`.
