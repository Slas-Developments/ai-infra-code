# Redundancia y nombres — criterios detallados

Detalle de los bloqueantes **F5** (duplicación) y **F6** (nombres) de `lupa-react`. Se aplican en todas las capas: componentes, hooks, servicios, utilidades, tipos y JSX.

## 1. Redundancia

La redundancia no rompe la app hoy: la rompe el día en que alguien arregla una copia y olvida las otras.

### El criterio: misma razón de cambio

No cuentes líneas iguales. Pregunta: **¿las dos copias tendrían que cambiar juntas ante el mismo cambio de negocio?**

- **Sí** → duplicación real. 🔴 Extraer.
- **No** → similitud coincidente. **No se toca.** Unificarlas crea un acoplamiento falso que costará más que la repetición.

### Bloqueantes

- 🔴 La misma lógica no trivial (más de ~5 líneas, o cualquier regla de negocio) aparece en dos o más sitios con la misma razón de cambio. Va a un helper puro (`lib/`, `utils/`) o a un custom hook si tiene estado o efectos.
- 🔴 Un helper nuevo replica uno existente. Busca por lo que **hace**, no por cómo se llama: `formatDate`, `dateFormat` y `parseFecha` son el mismo helper con tres nombres.
- 🔴 Un componente nuevo duplica uno existente (card, diálogo, menú de acciones, paginación, badge de estado, input de búsqueda) o reimplementa a mano un primitivo de la librería de UI del proyecto.
- 🔴 Un componente copiado de otro módulo al que solo se le cambiaron textos o campos. Parametriza el existente.
- 🔴 Un hook nuevo repite el ciclo CRUD completo (loading, error, filtros, paginación, modal) que ya resuelve otro hook del repo, en vez de seguir su patrón o extraer la parte común.
- 🔴 Un tipo nuevo duplica uno existente **de la misma fuente**. Se reutiliza o se deriva (`Pick`, `Omit`, extensión).
- 🔴 El mismo desempaquetado o transformación de datos del servidor se repite en varios hooks en vez de resolverse una vez en su capa.
- 🔴 Se crea una estructura o convención paralela a la del patrón del stack (otra forma de organizar hooks, páginas o componentes).

### Sugerencias

- 🟡 Un bloque se repite con **una** variación: parametriza esa variación.
- 🟡 El mismo bloque de JSX aparece tres o más veces en un archivo: extrae un sub-componente.
- 🟡 Un literal de UI se repite tres o más veces: constante del módulo.
- 🟡 Dos ramas de un condicional comparten casi todo el cuerpo: saca lo común fuera.

### Excepción: no deduplicar por parecido

Dos formas parecidas que vienen de **fuentes distintas** (dos endpoints, dos dominios que van a divergir) se quedan separadas aunque hoy tengan los mismos campos. Antes de reportar, verifica que alimentan la misma fuente. Si el repo ya documentó la separación (en el `project-profile` o en una rule de negocio), reportarla es un falso positivo.

### Búsqueda

```bash
# Helpers con nombres distintos y el mismo propósito
rg -n 'export (const|function) (format|parse|map|normalize|group|build|to)' <dir-lib> <dir-hooks>

# ¿Ya existe un componente con ese rol?
rg -il 'pagination|dialog|confirm|badge|menu' <dir-componentes>
```

## 2. Nombres

El nombre es la única documentación que nadie puede dejar desactualizada sin que se note. Un nombre opaco obliga a leer toda la implementación; uno que miente hace que el lector no la lea y asuma mal.

### Bloqueantes

- 🔴 Identificador opaco o de relleno: `data`, `data2`, `info`, `item`, `obj`, `arr`, `tmp`, `aux`, `res`, `x`, `foo`, `handle2`, `doSomething`, `Component1`, `Wrapper`, `utils`. Nombra la **entidad**: `products`, `selectedOrder`, `scheduleByDay`.
- 🔴 El nombre **miente**: un `getX` que además guarda, muta o navega; un `handleSave` que también redirige; un `isValid` que devuelve un mensaje; un `useX` que no es un hook; un `UserCard` que pinta transacciones. Renombra o divide.
- 🔴 Abreviatura no estándar: `usr`, `cnslt`, `sched`, `pmt`, `TxAmtFld`. Solo se admite lo universal (`id`, `url`, `api`) y lo propio del dominio documentado.
- 🔴 Booleano que no se lee como afirmación: debe empezar por `is`, `has`, `can`, `should` (`isActive`, `hasItems`, `canEdit`), no `status`, `flag`, `active2`.
- 🔴 Handler que no dice qué desencadena: `handle{Acción}` para funciones propias (`handleDeleteProduct`), `on{Evento}` para props de callback.
- 🔴 Hook que no empieza por `use`, o función que empieza por `use` sin ser hook.
- 🔴 Sufijos de versión o de estado del desarrollo: `New`, `Old`, `V2`, `Final`, `Copy`, `Temp`.
- 🔴 El archivo no corresponde con lo que exporta.

### Sugerencias

- 🟡 El nombre repite su tipo o capa sin aportar (`productDataObject`, `handleClickButtonFunction`).
- 🟡 Mezcla de idiomas en un identificador (`getUsuarios`, `fechaFormatted`). Un idioma por proyecto, consistente.
- 🟡 Constante mágica sin nombre (`status === 3`): constante con nombre o unión literal.
- 🟡 El mismo concepto con nombres distintos en el módulo: un concepto, un nombre.
- 🟡 El nombre necesita un comentario para entenderse: renombra y borra el comentario.
- 🟡 Nombre correcto pero innecesariamente largo: el más corto que siga siendo inequívoco en su contexto.

### Cómo reportarlo

Un hallazgo de nombres **siempre propone el nombre alternativo**. "Nombre poco claro" sin sustituto no es accionable y no se reporta.
