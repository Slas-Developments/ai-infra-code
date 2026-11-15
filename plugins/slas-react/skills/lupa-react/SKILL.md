---
name: lupa-react
description: Pack de review base para frontends React + TypeScript (monolito Inertia o SPA). Bloqueantes F1–F8 de producción y checklist de composición y capas, renderizado y hooks, tipado, formularios, accesibilidad, seguridad en UI, rendimiento, redundancia y nombres. Lo usa LUPA junto con el pack del stack (lupa-inertia o lupa-spa).
argument-hint: "rama, PR o rutas a revisar"
---

# LUPA — review React (base web)

Checklist de auditoría común a todo frontend React de SLAS. Lo específico del stack se audita con el pack complementario: **`slas-inertia:lupa-inertia`** (contrato Inertia, Wayfinder, Fortify) o **`slas-spa:lupa-spa`** (capa de servicios, API versionada). El formato del reporte lo define `slas-core:review-report`.

Severidades:

- 🔴 **Bloqueante**: no se mergea hasta resolverlo.
- 🟡 **Sugerencia**: mejora recomendable, no bloquea.

**Fuente de autoridad:** `slas-react:react-best-practices`, `slas-react:react-composition`, `slas-react:ux-ui-web`, la skill de arquitectura del stack, el `project-profile` y las rules de `.claude/rules/`. Un 🔴 debe poder citar una de ellas.

## Antes de empezar

1. Lee el `project-profile`: estructura real de carpetas, directorio de tipos, librería de UI, convención de nombres, si hay i18n, si se permite algún `.css`, y la tabla de **desviaciones** y **estructuras que no existen** (evita falsos positivos).
2. Audita **solo lo que el diff introduce o modifica**. Lo preexistente que la rama no tocó va, como mucho, a un inventario informativo de deuda.
3. **Migración gradual:** que un módulo existente use la convención antigua no es hallazgo. El patrón objetivo se exige al código nuevo y a lo que el diff ya estaba cambiando.
4. Errores de tipos o lint preexistentes en `HEAD` no cuentan: solo los de líneas que la rama introdujo.
5. Antes de reportar algo como "falta" o "duplicado", **búscalo** (`rg`) en componentes, hooks, `lib`/`utils` y tipos.

---

## 0. Prioridad — bloqueantes de producción

Revisa esto primero. Todo hallazgo de esta lista encabeza el reporte.

| # | Bloqueante | Detalle |
|---|---|---|
| F1 | **`any`, `as any`, `<any>`** en código nuevo o tocado. Si el tipo es desconocido, `unknown` + narrowing. | §3 |
| F2 | **Archivo `.jsx`/`.js` de componente nuevo**, o uno existente modificado sin migrarlo a `.tsx` tipado. | §3 |
| F3 | **Tipos de dominio o de respuesta inline** en el componente, en vez del directorio de tipos compartido del proyecto. | §3 |
| F4 | **Violación de composición o de capas**: un primitivo de UI con datos (fetch, store, contexto de dominio, navegación); un componente que importa de un nivel más específico que el suyo; un componente definido dentro de otro. | §1 |
| F5 | **Componente, hook, helper o tipo duplicado** de uno existente, o componente nuevo fuera de su capa. | §1, §8 |
| F6 | **Nombre opaco o que miente** (`data`, `item`, `tmp`, `handle2`, `getX` que además guarda, booleano sin `is`/`has`/`can`/`should`). Todo hallazgo propone el nombre alternativo. | §8 |
| F7 | **Config raíz relajada** (`package.json`, `tsconfig*.json`, `eslint.config.*`, `vite.config.*`): dependencia con rango abierto (`*`, `latest`, `>=`), dependencia nueva sin aprobación, `strict`/`strictNullChecks`/`noImplicitAny` relajados, `skipLibCheck` añadido para tapar errores, o regla de lint desactivada (global o `eslint-disable` en línea) sin justificación en el PR. | §0.1 |
| F8 | **Archivo `.css` nuevo** (salvo que el `project-profile` lo permita) o **color hex / valor arbitrario** en vez de los tokens del tema. | §5 |

### 0.1 Configuración raíz

- 🔴 Dependencia con rango abierto: se fija con `^` sobre una versión concreta.
- 🔴 Dependencia o librería de UI/estado nueva sin aprobación explícita.
- 🔴 Tipado relajado en `tsconfig` o `skipLibCheck` añadido para silenciar errores.
- 🔴 Regla de ESLint desactivada sin justificar el porqué en el mismo PR (incluye `react-hooks/exhaustive-deps`).
- 🟡 Cambio en `vite.config.*` que afecta al build sin explicarse en el PR.

---

## 1. Composición y capas

La jerarquía concreta de carpetas la dan la skill de arquitectura del stack y el `project-profile`. El principio es fijo: **de genérico a específico, la dependencia va en un solo sentido**.

```
primitivos de UI  →  compartidos de app  →  compartidos entre módulos  →  propios de un módulo  →  página
```

- 🔴 ¿Un primitivo de UI hace fetch, lee un store o contexto de dominio, navega o accede a props de página? Los primitivos reciben todo por props.
- 🔴 ¿Un componente importa de un nivel más específico (un primitivo importando de una página o de un módulo)?
- 🔴 ¿Se define un componente dentro de otro? Se remonta en cada render y pierde el estado.
- 🔴 ¿La lógica de datos o CRUD vive en la página o en el componente en vez del hook del módulo?
- 🔴 ¿Un componente reutilizable quedó dentro de la carpeta de una página cuando ya lo usan dos módulos? Sube a la capa compartida.
- 🔴 ¿Recibe una batería de flags booleanos excluyentes (`isEdit`, `isView`, `isCompact`)? Unión discriminada o compound component.
- 🟡 ¿La página orquestadora define sub-componentes inline en vez de importar y componer?
- 🟡 ¿El componente supera ~150 líneas o mezcla carga de datos, lógica y presentación? Container / Presenter.
- 🟡 ¿Prop drilling de 3+ niveles? Evalúa composición (`children`), compound o contexto.
- 🟡 ¿Render prop donde bastaba `children`, o al revés? ¿Control Props sin que existan ambos usos?
- 🟡 ¿Lógica duplicada entre componentes hermanos que pedía un custom hook?
- 🟡 ¿Se renombraron o movieron archivos sin necesidad? Ruido en el diff y riesgo de romper imports.

## 2. Renderizado y hooks

- 🔴 ¿Un hook se llama condicionalmente, en un loop o en un callback?
- 🔴 ¿Se muta estado directamente (`arr.push()`, `obj.x = y`)?
- 🔴 ¿Falta `key` en una lista, o es el índice en una lista que se reordena, filtra o pagina? ¿`key` aleatoria?
- 🔴 ¿Un `useEffect` tiene dependencias faltantes (estado obsoleto) o inestables (bucle de render o de peticiones)?
- 🔴 ¿Se usa `useEffect` para derivar estado calculable en el render, o para reaccionar a un evento que debía ir en el handler?
- 🔴 ¿Un efecto que carga datos no cancela ni ignora la respuesta al desmontar o cambiar parámetros?
- 🔴 ¿Se renderiza una lista larga (500+) sin paginar ni virtualizar?
- 🟡 ¿Falta cleanup en un efecto con suscripción, listener o timer?
- 🟡 ¿Configuración (columnas, filtros, opciones) recreada en cada render y pasada como prop o dependencia? Hoistear o `useMemo`.
- 🟡 ¿Sobre-memoización (`useMemo`/`useCallback`/`memo` triviales), sobre todo si el proyecto usa React Compiler?
- 🟡 ¿Más de dos niveles de ternario en el JSX? Early returns o variables con nombre.
- 🟡 ¿`{count && …}` que puede pintar un `0`?

## 3. Tipado

- 🔴 F1, F2, F3.
- 🔴 ¿Props sin tipo, o tipadas como `Record<string, unknown>`/`object` para esquivar el tipado?
- 🔴 ¿Doble aserción `as unknown as T` o `@ts-ignore`/`@ts-expect-error` sin justificación?
- 🔴 ¿Un valor decimal que el backend envía como string (montos, cantidades) se opera con `Number`/`parseFloat` perdiendo precisión?
- 🟡 ¿Un estado o enum del backend tipado como `string` suelto en vez de unión literal? ¿Etiquetas por strings sueltos en vez de `Record<Union, …>`?
- 🟡 ¿Se redefine un tipo que ya existe en vez de derivarlo (`Pick`, `Omit`, extensión)?
- 🟡 ¿`React.FC` en vez de tipar el parámetro de props?
- 🟡 ¿Se rompe la convención de nombres de tipos del proyecto (prefijo `I` o no, sufijos de formulario)?

## 4. Formularios

- 🔴 ¿Submit sin estado `processing`/`isSaving` que bloquee el doble envío?
- 🔴 ¿Errores de validación del backend no visibles junto a su campo, o reemplazados por mensajes inventados en el frontend?
- 🔴 ¿El frontend reimplementa una regla de negocio que ya valida el backend?
- 🟡 ¿Input que mezcla controlado y no controlado, o sin `value` + `onChange`?
- 🟡 ¿Valores del formulario duplicados en `useState` sueltos en vez de la fuente única del stack?
- 🟡 ¿Se reimplementa un campo que ya existe como primitivo del proyecto?

## 5. Accesibilidad, UX y estilos

- 🔴 F8.
- 🔴 ¿Control interactivo hecho con `<div onClick>` sin rol, `tabIndex` ni teclado? Usa `<button>`.
- 🔴 ¿Input sin `<label>` asociado ni `aria-label`?
- 🔴 ¿Vista con datos sin estados `loading`, `error` **y** `empty`?
- 🔴 ¿Textos de UI hardcodeados **cuando el `project-profile` declara una convención de i18n**? ¿Clave de traducción inexistente en algún locale activo? (Si el proyecto no usa i18n, no es hallazgo; un literal repetido 3+ veces es 🟡 de extracción a constante.)
- 🟡 ¿Diseño no mobile-first? ¿Tabla o grid ancho sin contenedor con scroll propio?
- 🟡 ¿Contraste insuficiente, sobre todo en modo oscuro?
- 🟡 ¿Iconos de acción sin texto ni `aria-label`?
- 🟡 ¿Acción irreversible sin confirmación?
- 🟡 ¿Se recompone con utilidades sueltas algo que existe como componente base o clase del proyecto?
- 🟡 ¿Elemento clickeable personalizado sin `cursor-pointer` ni estados hover/focus?

## 6. Seguridad en la UI

- 🔴 ¿`dangerouslySetInnerHTML` con contenido no sanitizado?
- 🔴 ¿Se loguea o se pinta en el DOM un token, credencial o dato personal sensible?
- 🔴 ¿Una acción destructiva o de creación se muestra sin comprobar el permiso del usuario con el mecanismo del proyecto?
- 🔴 ¿Contenido sensible protegido **solo** en el frontend? La UI oculta; el backend autoriza. Ambos son obligatorios.
- 🟡 ¿`console.log` de depuración en el diff? (`console.error` en un `catch` es aceptable.)

## 7. Rendimiento

- 🔴 ¿Import completo de una librería pesada por usar una función (`import _ from 'lodash'`)?
- 🔴 ¿Un efecto dispara una petición en cada render por dependencias inestables?
- 🟡 ¿Cálculo costoso en cada render sin memoizar (y sin React Compiler)?
- 🟡 ¿Filtro que dispara peticiones en cada tecla sin debounce?
- 🟡 ¿Imágenes sin dimensiones ni `loading="lazy"`? ¿Vista pesada sin code-splitting cuando el framework no lo hace?

## 8. Redundancia y nombres (transversales)

Se auditan en **cada archivo del diff**: componentes, hooks, utilidades, tipos y estilos por igual. Criterios completos, excepciones y comandos de búsqueda en [references/redundancy-naming.md](references/redundancy-naming.md): **léelo cuando el diff cree un componente, hook, helper o tipo nuevo, o cuando vayas a reportar F5 o F6.**

Resumen:

- 🔴 Misma lógica no trivial en dos o más sitios **con la misma razón de cambio** → extraer a hook o helper.
- 🔴 Componente, hook, helper o tipo nuevo que replica uno existente con otro nombre → reutilizar.
- 🔴 Bloque de JSX copiado entre componentes → componente compartido.
- 🔴 Estructura o convención paralela a la del patrón del stack.
- 🔴 Nombres opacos, que mienten, con abreviaturas no estándar, booleanos sin prefijo afirmativo, handlers sin `handle`/`on`, sufijos de versión (`V2`, `New`, `Copy`).
- 🟡 Bloque repetido con una sola variación → parametrizar. Constante mágica → constante con nombre o unión literal. Mezcla de idiomas en un identificador.

---

## Resumen rápido antes de aprobar

Los ocho primeros son los bloqueantes F1–F8.

```
[ ] F1 Cero any en código nuevo o tocado
[ ] F2 Cero .jsx/.js de componente: todo es .tsx tipado
[ ] F3 Tipos de dominio y de respuesta en el directorio compartido, nunca inline
[ ] F4 Capas respetadas: primitivos sin datos, nadie importa hacia lo específico, sin componentes anidados
[ ] F5 Sin componentes, hooks, helpers ni tipos duplicados; cada pieza en su capa
[ ] F6 Nombres descriptivos y honestos, con alternativa propuesta en cada hallazgo
[ ] F7 Config raíz intacta: sin rangos abiertos, sin relajar strict, sin lint desactivado
[ ] F8 Sin .css nuevo (salvo permiso del profile) y sin hex: solo tokens del tema
[ ] Lógica de datos en el hook; página solo orquesta
[ ] Hooks con reglas, dependencias estables y cleanup; sin estado derivado en efectos
[ ] Keys estables; listas largas paginadas o virtualizadas
[ ] Formularios con estado de envío y errores del backend por campo
[ ] Estados loading / error / empty cubiertos
[ ] Controles accesibles (button, label, teclado, aria-label en iconos)
[ ] i18n según el project-profile
[ ] Permisos comprobados en la UI y autorizados en el backend
[ ] Mobile-first y contenido ancho con scroll propio
```
