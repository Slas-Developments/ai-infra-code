# Redundancia y nombres: criterios del review

Léelo en todo review: M5 y M6 se auditan en cada archivo del diff.

---

## 1. Redundancia (M5)

La redundancia no rompe la app hoy; la rompe el día en que alguien arregla una copia y olvida las otras.

### El criterio: misma razón de cambio

No cuentes líneas iguales. Pregunta si las dos copias **tendrían que cambiar juntas ante el mismo cambio de negocio**.

- **Sí** → duplicación real. 🔴 Extraer.
- **No** → similitud coincidente. **No se toca**: unificarlas crea un acoplamiento falso.

### Bloqueantes

- 🔴 Misma lógica no trivial (más de ~5 líneas, o cualquier regla de negocio) en dos o más sitios con la misma razón de cambio. Pura → `utils/`; con estado o efectos → custom hook.
- 🔴 Helper nuevo en `utils/` que replica uno existente. Busca por lo que **hace**, no por el nombre: `formatDate`, `dateFormat` y `parseFecha` pueden ser el mismo helper.
- 🔴 Interfaz nueva que duplica una existente **del mismo endpoint**: se reutiliza o se deriva (`Pick`, `Omit`, extensión).
- 🔴 Hook nuevo que repite el ciclo completo (carga, error, filtros, paginación, mapeo, 422) que ya resuelve otro hook del proyecto.
- 🔴 Mismo desempaquetado del sobre repetido en varios hooks en vez de resolverse en el service.
- 🔴 Bloque de JSX copiado entre pantallas en vez de un componente compartido.
- 🔴 Mismo `StyleSheet` de un componente compartido repetido en dos pantallas.

### Sugerencias

- 🟡 Bloque repetido con **una** variación → parametriza la variación.
- 🟡 Literal de UI repetido en tres o más sitios → constante del módulo.
- 🟡 Dos ramas de un condicional que comparten casi todo → levanta lo común.

### Excepción: no deduplicar por parecido

Dos formas parecidas que vienen de **fuentes distintas** se quedan separadas aunque hoy tengan los mismos campos: un wire type y su form type no son intercambiables; dos catálogos de endpoints distintos que hoy comparten `{ id, name }` evolucionan por separado. Antes de reportar, verifica que ambas copias alimentan la misma fuente.

---

## 2. Nombres (M6)

El nombre es la única documentación que no se desactualiza sin que se note. Un nombre opaco obliga a leer la implementación; uno que miente hace que el lector **no** la lea y asuma mal.

### Bloqueantes

- 🔴 Identificador opaco o de relleno: `data`, `data2`, `item`, `obj`, `arr`, `tmp`, `aux`, `res`, `x`, `handle2`, `doSomething`. Nombra la entidad: `products`, `selectedOrder`, `slotsByDay`.
- 🔴 Nombre que **miente**: `getX` que además guarda, muta o navega; `isValid` que devuelve un mensaje; `useX` que no es un hook. Renombra o divide.
- 🔴 Abreviaturas no estándar u opacas (`usr`, `sched`, `pmt`). Se admite lo universal (`id`, `url`, `api`) y lo estándar del dominio que el `project-profile` declare.
- 🔴 Booleano que no se lee como afirmación: empieza por `is`, `has`, `can`, `should` (`isAuthReady`, `hasSignature`, `canEdit`), no `status`, `flag`, `active2`.
- 🔴 Handler que no dice qué desencadena: `handleDeleteProduct`, no `onPress` como nombre de función propia.
- 🔴 Archivo cuyo nombre no corresponde con lo que exporta.
- 🔴 Idiomas mezclados contra la convención del proyecto (habitual: identificadores en inglés, copy de UI en español).

### Sugerencias

- 🟡 Nombre que repite su tipo o su capa sin aportar (`productDataObject`, `handlePressButtonFunction`).
- 🟡 Constante mágica sin nombre (`status === 3`) → constante nombrada o unión literal.
- 🟡 Nombre correcto pero innecesariamente largo.

### Cómo reportarlo

Todo hallazgo de nombre **propone el reemplazo**. «Nombre poco claro» sin sustituto no es accionable: o das el reemplazo, o no es hallazgo.

Los greps de redundancia y nombres ([automated-checks.md](automated-checks.md)) orientan; el veredicto sale de **leer** el diff. Un `data` en un `.map()` de tres líneas es aceptable; como estado de un hook, no.
