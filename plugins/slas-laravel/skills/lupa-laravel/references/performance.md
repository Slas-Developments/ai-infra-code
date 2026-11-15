# Rendimiento — checklist detallado

Léelo cuando el diff toque Repositories, Resources de listados, loops sobre colecciones, exportaciones, reportes o jobs pesados. Cubre B6.

## Consultas

- 🔴 Query dentro de un `foreach`, `map`, `each` o de un Resource por fila (N+1). El eager loading va en el `baseQuery()` del Repository; en el Resource, `whenLoaded()`.
- 🔴 `->get()` seguido de `->filter()`, `->where()`, `->sortBy()` o `->count()` en PHP: la condición va en el SQL.
- 🔴 Se carga la colección completa cuando solo se necesita `count()`, `exists()`, `sum()` o un `pluck()`.
- 🔴 Dataset grande (1000+ filas) cargado completo en memoria: `chunkById()`, `lazyById()` o `cursor()`.
- 🔴 Listado o endpoint que devuelve resultados sin paginar.
- 🔴 `with()` dentro de un loop o `load()` repetido por elemento.
- 🟡 Eager loading de relaciones que la respuesta no usa; `select *` cuando basta con columnas concretas (`'relation:id,name'`).
- 🟡 Columnas nuevas que se filtran, ordenan o se usan en joins sin índice.
- 🟡 `whereHas()` anidado sobre tablas grandes cuando un join o un `whereIn` con subconsulta es más barato.
- 🟡 `LIKE '%texto%'` sobre tablas grandes sin estrategia (índice de texto completo, búsqueda dedicada).

## Memoria y CPU

- 🔴 Acumulación sin límite en un array dentro de un loop sobre datos de BD.
- 🟡 Cálculo costoso repetido en cada request que podría cachearse (con invalidación clara).
- 🟡 Monolito: shared props costosas calculadas en cada request (ver [inertia.md](inertia.md)).

## Trabajo fuera del request

- 🟡 Envíos externos (correo, mensajería, PDF pesado, llamadas lentas a terceros) en el ciclo del request en vez de encolarse.
- 🟡 Llamadas HTTP externas sin `timeout()` ni reintentos acotados.
- 🟡 Exportaciones o reportes grandes generados de forma síncrona.

## Comandos útiles

```bash
git diff <base>...HEAD -- app/ | rg -n '^\+.*(foreach|->map\(|->each\().*'      # loops nuevos: revisa su cuerpo
rg -n '->get\(\)\s*->\s*(filter|where|sortBy|count)' app/
rg -n '->all\(\)|::all\(\)' app/Services/ app/Repositories/
rg -n '\$this->[a-z]+->[a-z_]+' app/Http/Resources/ | rg -v 'whenLoaded'           # relaciones sin whenLoaded
```
