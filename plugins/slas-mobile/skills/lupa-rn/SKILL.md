---
name: lupa-rn
description: Pack de revisión de código para apps Expo + React Native + TypeScript que consumen una API REST. Audita la capa api → service → hook → screen, el contrato con la API, componentes y rutas de expo-router, tipado, composición y renderizado, plataforma iOS/Android y New Architecture, UX, estilos por tema y rendimiento móvil. Lo usa LUPA en proyectos mobile; abre con los bloqueantes de producción.
argument-hint: "rama, PR o rutas a revisar"
---

# Review — App móvil Expo + React Native + API REST

Checklist de auditoría para una app móvil desacoplada que consume una API REST versionada. No hay DOM ni CSS: **todo el contrato con el backend viaja por la capa de servicios** y ahí es donde se rompe. Y un crash aquí no se recarga con F5: se cierra la app en el dispositivo del usuario.

- 🔴 **Bloqueante** — no mergear hasta resolver.
- 🟡 **Sugerencia** — mejora; no bloquea.

**Fuentes de autoridad:** `slas-mobile:rn-architecture`, `slas-mobile:api-consumer`, `slas-mobile:rn-best-practices`, `slas-mobile:rn-composition`, `slas-mobile:ux-ui-mobile`, el `project-profile` y las rules del proyecto. Un 🔴 debe poder citar una de ellas o demostrar "esto rompe X".

**Formato del reporte:** `slas-core:review-report`. Reportar, nunca corregir.

**Antes de empezar:** lee el `project-profile` (estructura real, primitivos de UI, hook del tema, versión vigente y legacy de la API, si hay React Compiler, si hay tests o i18n, comandos de verificación) y sus "estructuras que no existen", para no generar falsos positivos.

---

## 0. Prioridad — bloqueantes de producción

Revisa **esto primero**. Todo hallazgo de esta lista es 🔴 y va arriba del reporte. Solo se degrada si la condición del punto no se cumple, explicando por qué.

| # | Bloqueante | Detalle |
|---|---|---|
| **M1** | **`any`, `as any`, `<any>`** en código nuevo. Tipo desconocido → `unknown` + narrowing. | §4 |
| **M2** | **Violación de la capa de datos**: una pantalla o componente importa el cliente HTTP o un `*Service` en vez de su hook; o se crea otra instancia del cliente HTTP. | §1 |
| **M3** | **Primitivo contaminado**: un componente de `components/ui/` hace fetch, llama a un service o a un hook de feature, o lee un contexto de dominio. | §3 |
| **M4** | **Ubicación o duplicado**: lógica o componentes dentro de `app/`, o un componente nuevo que duplica un primitivo existente. | §3 |
| **M5** | **Redundancia**: misma lógica no trivial en dos o más sitios con la misma razón de cambio (helper, hook, desempaquetado del sobre, interfaz, JSX). | §8 |
| **M6** | **Nombre opaco o que miente** (`data`, `item`, `tmp`, `handle2`, `getX` que guarda), con el nombre alternativo propuesto. | §8 |
| **M7** | **Contrato roto o sin tipar**: tipo de dominio o respuesta inline fuera del archivo de tipos, wire y form mezclados, o tipo que no coincide con la respuesta real. | §2 |
| **M8** | **API legacy en código nuevo** teniendo equivalente en la versión vigente, o **huérfano legacy** sin eliminar tras migrar la feature. | §2 |
| **M9** | **Estilos fuera del tema**: hex hardcodeado, tema leído con `useColorScheme` de `react-native` cuando la app controla el modo, u objetos de estilo literales recreados dentro de una lista. | §7 |
| **M10** | **Config raíz** (`package.json`, `tsconfig.json`, `app.json` / `app.config.*`, `eslint.config.*`, `babel.config.js`, `metro.config.js`, `.env*`, `config/env.ts`): dependencia con rango abierto o sin soporte de New Architecture, relajación de `strict`, regla de lint desactivada sin justificar, `process.env` fuera de `config/env.ts`, cambio de permisos / plugins / scheme / bundle id sin explicar. | [references/config-security.md](references/config-security.md) |
| **M11** | **Crash o bucle en dispositivo**: cerrar un `Modal` y navegar o abrir otro en el mismo commit (Fabric Android), `onEndReached` que reintenta con error visible en el pie, submit sin guarda de doble envío, acceso anidado sin `?.` a un campo que el backend puede omitir, efecto con dependencias inestables que repite peticiones. | §5, §6 |
| **M12** | **Seguridad y acceso**: route group sin guard de rol en su `_layout.tsx`, secreto en `EXPO_PUBLIC_*`, token o datos personales en logs, contenido sensible protegido solo en el cliente. | [references/config-security.md](references/config-security.md) |

M5 y M6 son **transversales**: se auditan en cada archivo del diff (service, hook, componente, tipos, utilidades), no solo en componentes.

---

## Verificaciones automáticas

Acotadas a los archivos del diff; solo lectura.

1. **Tipos y lint** con los comandos del `project-profile` (por defecto `npx tsc --noEmit` y `npm run lint` / `npx expo lint`), filtrando la salida por los archivos tocados. Un error en una línea que la rama introdujo es 🔴; los preexistentes en archivos no tocados son ruido y se mencionan como tal.
2. **Tests** solo si el proyecto tiene runner. Si no lo tiene, no exijas tests ni bloquees por cobertura.
3. **Greps de anti-patrones**: [references/automated-checks.md](references/automated-checks.md). Dan pistas, no veredictos: un hit solo cuenta si la línea es nueva y, tras leerla, de verdad viola la regla.
4. No levantes Metro ni lances builds. Lo que solo se confirma en dispositivo se reporta como **presunto**, con qué habría que probar (iOS y Android, light y dark).

---

## 1. Capa de datos (api → service → hook → screen)

La regla estructural más importante y la más fácil de violar sin notarlo. Detalle por capa (service, hook, pantalla, paginación): [references/data-layer.md](references/data-layer.md). Léelo si el diff toca `services/`, `hooks/` o listados.

- 🔴 Pantalla o componente que importa el cliente HTTP o un `*Service` (M2).
- 🔴 Segunda instancia del cliente HTTP, o token leído a mano para armar un header (M2).
- 🔴 Service con estado de React, `Alert`, navegación o mapeo wire → form.
- 🔴 Service que no desenvuelve el sobre y lo deja al hook.
- 🔴 Lógica de la feature en la pantalla en lugar del hook; hook que no expone `loading` / `error` o pantalla que los ignora.
- 🔴 Error de API tragado o sustituido por un mensaje inventado; 422 no mapeado por campo.
- 🔴 Mutación compartida sin invalidación (`triggerRefresh` o equivalente), o pantalla dependiente sin `refreshKey` en su efecto.
- 🔴 Login renderizado mientras `isAuthReady` es `false` (flash de login).
- 🟡 Filtro de texto sin debounce.

---

## 2. Contrato con la API

El contrato (sobre de respuesta por versión, errores, paginación, query params, uploads) es de **`slas-mobile:api-consumer`**: cárgala si el diff toca `services/`, `interfaces/` (o `types/`) o hooks que consumen respuestas. Puntos que se revisan siempre:

- 🔴 Tipo declarado que no coincide con la respuesta real; cita la fuente (respuesta, spec, memoria). Si no puedes confirmarla, márcalo **presunto** y di qué haría falta.
- 🔴 Tipos de dominio o de respuesta inline fuera del archivo de tipos (M7).
- 🔴 Wire type usado como form type o al revés; mapeo fuera del hook.
- 🔴 Acceso anidado sin `?.` a un campo opcional: en RN es la pantalla roja.
- 🔴 Mezcla de versiones de la API en el mismo flujo; código nuevo contra la versión legacy (M8).
- 🔴 **Huérfano legacy**: si el diff migra una feature, rastrea los imports del artefacto legacy equivalente. Sin dependientes → eliminarlo en el mismo PR. Con dependientes → se lista como pendiente nombrando quién lo retiene.
- 🔴 Listado paginado tipado como array plano, o total leído de `data.length`.
- 🔴 Decimal del backend operado con `Number` / `parseFloat`.
- 🔴 Ruta relativa de imagen usada como URL absoluta sin la base de imágenes.
- 🔴 Upload sin `RNFile` + guard `isRNFile()`, o sin el method spoofing que exige el backend.
- 🟡 Unión de estados del backend tipada como `string` suelto.

Los archivos legacy que el diff **no toca** son deuda: van como información, nunca bloquean.

---

## 3. Componentes y rutas

Detalle en [references/components-rendering.md](references/components-rendering.md).

- 🔴 Primitivo de `components/ui/` con datos, services, hooks de feature o contextos de dominio (M3).
- 🔴 Componente que importa de un nivel más específico que el suyo (`ui/` → feature, compuesto → pantalla).
- 🔴 Componente o helper dentro de `app/` (M4).
- 🔴 Componente nuevo que duplica un primitivo existente (campo, botón, card, diálogo, hoja, skeleton, estado vacío) o `TextInput` crudo teniendo los primitivos de campo (M4).
- 🔴 Route group nuevo sin guard de rol replicado (M12).
- 🔴 Pantalla en el navegador equivocado (una ruta que no debe estar en la barra metida en tabs/pager sin el mecanismo de ocultación del proyecto).
- 🔴 Rutas armadas como strings sin validar por `typedRoutes`, o `push` donde correspondía `replace` (Login queda en el stack).
- 🟡 Sub-componentes definidos en la pantalla; componente de más de ~200 líneas mezclando datos y presentación.

---

## 4. React Native + React + TypeScript

- 🔴 `any` (M1); respuesta de servicio sin tipar o como `Record<string, unknown>`.
- 🔴 Componente definido dentro de otro.
- 🔴 Mutación directa de estado.
- 🔴 `key` ausente o índice como key en una lista que se reordena, filtra o pagina.
- 🔴 Elementos web (`div`, `span`, `img`, `onClick`, `className`).
- 🔴 Hook llamado condicionalmente; `useEffect` con dependencias faltantes (estado obsoleto) o que provocan bucle.
- 🔴 `useEffect` para derivar estado calculable en el render.
- 🔴 Efecto con fetch sin cancelar ni ignorar la respuesta al desmontar.
- 🔴 Submit sin estado `saving` y botón deshabilitado (M11).
- 🔴 Input sin `keyboardType` / `autoCapitalize` / `textContentType` coherentes con su dato.
- 🔴 Errores 422 que no se muestran junto a su campo.
- 🔴 Estados `loading`, `error` y `empty` no cubiertos los tres en una vista con datos.
- 🟡 `React.FC`; prop drilling de 3+ niveles; cleanup ausente en suscripciones (`AppState`, `Keyboard`, `Dimensions`).
- 🟡 `useMemo` / `useCallback` defensivos si el React Compiler está activo.
- 🟡 `console.log` de depuración (un `console.error` en un `catch` es aceptable).

Si el proyecto no tiene i18n, los strings de UI en el componente no son hallazgo; un literal repetido en tres o más sitios es 🟡 de extracción a constante.

---

## 5. Composición y renderizado

Carga `slas-mobile:rn-composition` si el diff introduce un componente reutilizable. Detalle en [references/components-rendering.md](references/components-rendering.md).

- 🔴 Batería de booleanos excluyentes (`isEdit`, `isView`, `isCompact`) → unión discriminada, `variant` o compound.
- 🔴 Datos remotos con `.map()` dentro de un `ScrollView` en vez de lista virtualizada.
- 🔴 `FlatList` anidada en un `ScrollView` del mismo eje.
- 🔴 `renderItem` que crea componentes nuevos por render o `keyExtractor` con índice.
- 🔴 Listado infinito sin protección de doble carga, sin reset de `page` al filtrar, o que reintenta desde `onEndReached` con un error visible en el pie (M11).
- 🔴 `value` de un Context sin memoizar en un provider con muchos consumidores.
- 🟡 Render prop donde bastaba `children` o un hook; ternarios anidados a más de dos niveles; lógica duplicada entre hermanos que pedía un hook.

---

## 6. Plataforma y New Architecture

- 🔴 Cerrar un `Modal` y navegar o abrir otro `Modal` en el mismo commit sin diferir el segundo paso (M11).
- 🔴 Pantalla nueva que ignora safe areas o no reutiliza el envoltorio de pantalla del proyecto.
- 🔴 Formulario sin manejo de teclado (`KeyboardAvoidingView` o el envoltorio del proyecto, `keyboardShouldPersistTaps="handled"`).
- 🔴 Sombra solo con `shadow*` (o solo con `elevation`) en un componente que debe verse elevado en ambas plataformas.
- 🔴 `Modal` sin `onRequestClose` (atrás de Android).
- 🔴 Permiso de hardware pedido sin manejar el rechazo, o UI colgada si se rechaza.
- 🔴 Import estático de un módulo nativo opcional que el proyecto encapsula con carga perezosa.
- 🟡 Picker, teclado o ripple con comportamiento distinto entre plataformas sin verificar.
- 🟡 API solo nativa sin fallback en un componente compartido con target web.

---

## 7. UX, accesibilidad y estilos

Carga `slas-mobile:ux-ui-mobile` si el diff toca presentación.

- 🔴 Hex hardcodeado; tema leído con `useColorScheme` de `react-native` si la app controla el modo (M9).
- 🔴 Objetos de estilo literales en el JSX en vez de `makeStyles(theme)` + `StyleSheet.create` (lo grave: dentro de `renderItem`).
- 🔴 Control interactivo sin `accessibilityRole` / `accessibilityLabel` o con área táctil < 44 pt.
- 🔴 `TextInput` sin `placeholderTextColor` del tema.
- 🔴 `Alert.alert` para errores o confirmaciones teniendo los diálogos propios del proyecto.
- 🔴 Acción destructiva sin confirmación o pegada a la constructiva.
- 🟡 Contraste dudoso en oscuro; información comunicada solo con color; contenido ancho sin scroll horizontal; espaciado fuera de la escala de 4.

---

## 8. Redundancia y nombres (transversales)

Detalle, criterios y excepciones en [references/redundancy-naming.md](references/redundancy-naming.md). Léelo siempre: aplica a todo el diff.

- 🔴 **Redundancia (M5)** — criterio: **misma razón de cambio**. Dos copias que cambiarían juntas ante el mismo cambio de negocio son duplicación; dos formas parecidas de fuentes distintas (wire vs. form, dos catálogos) **no** se deduplican.
- 🔴 **Nombres (M6)** — identificadores opacos, abreviaturas no estándar, booleanos que no afirman, handlers que no dicen qué hacen, archivo que no coincide con lo que exporta, idiomas mezclados contra la convención del proyecto. Todo hallazgo de nombre **propone el reemplazo**; sin reemplazo no es hallazgo.

---

## 9. Rendimiento móvil

- 🔴 Lista larga sin virtualizar ni paginar.
- 🔴 Librería pesada importada completa por una función.
- 🔴 Efecto que dispara una petición por render (dependencias inestables) (M11).
- 🔴 Animación de interacción en el hilo JS pudiendo correr en el nativo.
- 🟡 Cálculo costoso dentro de `renderItem`; imágenes remotas sin dimensionar ni cachear; animación prominente que ignora "reducir movimiento".

---

## Resumen rápido antes de aprobar

```
[ ] M1  Cero any en código nuevo
[ ] M2  Pantallas y componentes consumen hooks; un solo cliente HTTP
[ ] M3  Primitivos de ui/ sin datos ni dominio
[ ] M4  Nada de lógica ni componentes en app/; sin duplicar primitivos
[ ] M5  Sin redundancia con la misma razón de cambio
[ ] M6  Nombres descriptivos, con reemplazo propuesto
[ ] M7  Tipos wire/form en su archivo y coherentes con la API real
[ ] M8  Sin API legacy en código nuevo; huérfanos eliminados
[ ] M9  Estilos por tema, sin hex ni inline en listas
[ ] M10 Config raíz intacta o justificada
[ ] M11 Sin crash ni bucle: Modal + navegación, onEndReached, doble envío, ?. en opcionales
[ ] M12 Guards de rol, sin secretos en EXPO_PUBLIC_*, sin datos sensibles en logs
[ ] Estados loading / error / empty; 422 por campo
[ ] Safe areas, teclado, ≥44 pt, accesibilidad, light y dark
[ ] Listas virtualizadas con keys estables
```

---

## Tarea

$ARGUMENTS
