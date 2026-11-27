---
name: api-contract
description: "Contrato público de una API REST Laravel — versionado por URL (versión legacy congelada y versión vigente), qué rompe y qué no un contrato publicado, API Resources, envelope de respuesta y de error, paginación, autenticación con Sanctum, códigos de estado, rutas RESTful y rate limiting. Úsala al crear o cambiar endpoints, Resources, Form Requests o rutas de una API, y al revisar si un cambio rompe a los clientes."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-laravel:api-contract — no editar -->

# Contrato de la API REST

En una API, **el JSON y las rutas son la superficie pública**. Los clientes (SPA, app móvil, integraciones) ya están en producción con la versión publicada: romperla los rompe a ellos, sin aviso. Esta skill dice qué se puede cambiar y cómo. La ubicación de cada capa la define `service-repository` (ver su `references/api.md`).

Los valores concretos del proyecto (versión legacy y vigente, nombre del trait de respuestas, excepción base, default y tope de `per_page`, límites de rate limiting) están en el `project-profile`.

## 1. Versionado

- La versión va en la URL: `/api/v{n}/...`. Controllers, Form Requests, Resources, rutas y tests viven en carpetas `V{n}`; Services y Repositories se comparten.
- **Versión legacy:** congelada. Solo admite correcciones de seguridad o de bugs. Nada nuevo.
- **Versión vigente:** define las convenciones y recibe toda funcionalidad nueva, **solo con cambios aditivos**.
- **Nunca se rompe una versión publicada.** Si el cambio es incompatible, se abre la versión siguiente para ese recurso (Controller, Request y Resource nuevos que reutilizan el mismo Service) y la anterior sigue funcionando.
- Al publicar el equivalente nuevo de un endpoint, marca el viejo como `@deprecated` en las rutas (y, si el proyecto lo usa, las cabeceras `Deprecation` / `Sunset`). Se retira solo cuando ningún cliente lo usa y la persona responsable lo aprueba.
- Las rutas retiradas no se reintroducen: se usa su equivalente en la versión vigente.

### Qué rompe el contrato y qué no

| Rompe (exige versión nueva) | No rompe (seguro en la misma versión) |
|---|---|
| Renombrar o eliminar un campo de un Resource | Añadir un campo nuevo a un Resource |
| Cambiar el tipo o la forma de un campo (`int` → `string`, objeto → lista, fecha en otro formato) | Añadir un filtro, orden o parámetro opcional |
| Hacer `required` un campo de entrada que antes no lo era, o añadir uno nuevo obligatorio | Aceptar un campo de entrada nuevo y opcional (`nullable`/`sometimes`) |
| Endurecer una validación existente (longitud, formato, valores aceptados) | Relajar una validación |
| Eliminar o renombrar una ruta, o cambiar su verbo | Añadir un endpoint nuevo |
| Cambiar la semántica de un status code o del envelope | Añadir un valor nuevo a un enum de salida **solo** si el contrato documenta que los clientes toleran valores desconocidos |
| Cambiar el significado de un valor (`status: 1` pasa a querer decir otra cosa) | |

Renombrar una columna de BD que un Resource expone rompe el contrato aunque el Resource "no cambie": revisa ambos lados.

## 2. API Resources

- Toda respuesta con datos pasa por un `JsonResource` o `ResourceCollection` **de su versión**. Nunca un modelo, una colección Eloquent o un array armado en el Controller: expondría columnas nuevas sin querer.
- Lista explícita de campos. Nada de `parent::toArray()` ni `$this->resource->toArray()`.
- **Sin secretos ni datos internos:** passwords, tokens, códigos, columnas de auditoría sensibles, IDs internos que el cliente no necesita.
- Relaciones con `whenLoaded()`; campos condicionales con `when()` / `whenNotNull()`. Un `$this->relacion->campo` sin `whenLoaded()` en un listado es N+1 por fila.
- La `Collection` da forma al payload completo (metadatos incluidos). El Controller nunca usa `->additional([...])` ni compone el JSON.
- Un Resource nuevo que expone exactamente los campos de otro existente para el mismo modelo es duplicación: reutiliza.

### Tipos y formatos estables

| Dato | Formato |
|---|---|
| IDs | Siempre `int` (o siempre string si el proyecto usa UUID/ULID) |
| Booleanos | `true` / `false`; nunca `0` / `1` en unos endpoints y booleanos en otros |
| Fechas con hora | ISO 8601 con zona (`2026-11-14T10:30:00-04:00`) |
| Fechas sin hora | `YYYY-MM-DD` |
| Montos | String decimal (`"1250.50"`) o entero en la unidad mínima, el que fije el perfil; nunca `float` |
| Enums | El `value` del enum (string estable), no la etiqueta traducida |
| Ausencia | Campo presente con `null`, o ausente con `when()`: elige uno por campo y no lo cambies |
| Claves | `snake_case` en toda la API |

## 3. Envelope de respuesta

La forma de la respuesta es **uniforme en toda la API** y la produce el trait de respuestas del proyecto y el handler global de excepciones (`bootstrap/app.php`). Forma por defecto en SLAS:

```json
{ "error": false, "message": "Sucursal creada.", "data": { "id": 7, "name": "Centro" } }
```

```json
{ "error": true, "message": "Recurso no encontrado.", "data": [] }
```

- Recursos individuales devueltos directo por un Resource pueden ir con el `data` estándar de Laravel; lo que importa es que **todos** los endpoints de la versión sigan la misma forma.
- **Errores genéricos en todo `api/*`** (versión legacy incluida), sin importar la cabecera `Accept`: 401 nunca redirige a un login; 404 de rutas desconocidas o route model binding no revela la clase del modelo; 405 conserva la cabecera `Allow`; 500 devuelve un mensaje genérico y el detalle va al log.
- **Validación (422):** la forma del handler global del proyecto, igual en todos los endpoints, con los errores por campo. Nunca un `400` ni un `200` para validación.
- Nunca un `200` con `"error": true`.
- Los mensajes van traducidos (`__('messages.*')`), en el idioma que fije el perfil; el locale se resuelve por cabecera o parámetro en un middleware.

## 4. Códigos de estado

| Código | Cuándo |
|---|---|
| `200 OK` | Lectura, actualización, borrado con mensaje |
| `201 Created` | Creación (siempre explícito) |
| `204 No Content` | Borrado u operación sin cuerpo, si el contrato lo prefiere |
| `401 Unauthorized` | Sin token o token inválido/expirado |
| `403 Forbidden` | Autenticado sin permiso, o recurso de otro usuario |
| `404 Not Found` | El recurso no existe (o no es visible y el perfil prefiere no revelar su existencia) |
| `409 Conflict` / `423 Locked` | Conflicto o bloqueo por estado, si el contrato lo define |
| `422 Unprocessable Entity` | Validación o regla de negocio incumplida al validar |
| `429 Too Many Requests` | Rate limit superado, con `Retry-After` |
| `500 Internal Server Error` | Error no previsto; mensaje genérico |

Se escriben con `Response::HTTP_*` o con los helpers del trait, nunca como número mágico.

## 5. Paginación

- Todo listado se pagina. Forma única: `{ data, meta, links }` (o la que fije el trait de paginación del proyecto), igual en todos los listados.
- `per_page` lo lee y lo limita solo el servicio de paginación (default y tope en el perfil; tope recomendado 100). `page` es el parámetro de página.
- Filtros por query string con nombres estables; añadir un filtro es aditivo, renombrarlo rompe.
- Orden por defecto determinista (p. ej. `latest()` + `id`), para que las páginas no repitan ni salten registros.

## 6. Autenticación con Sanctum

- Toda ruta que expone o modifica datos de usuario va dentro de `middleware('auth:sanctum')`. Los endpoints públicos (login, registro, catálogos públicos) se declaran a propósito fuera del grupo y no exponen datos privados.
- El usuario autenticado se obtiene con `$request->user()` y se pasa explícito al Service cuando una regla depende de él.
- Tokens: emitidos en el login con las abilities necesarias (`createToken($name, $abilities)`), revocados en el logout (`currentAccessToken()->delete()`), con expiración configurada en `config/sanctum.php` según el perfil.
- Abilities por token cuando hay clientes con alcances distintos (`abilities:` / `ability:` en la ruta, `tokenCan()` en Policies).
- **Autorización ≠ autenticación:** además del token, cada acción verifica permiso (Policy, Gate, `authorize()` del Form Request) y **pertenencia** del recurso. Un `show/update/destroy` por `{id}` sin verificar pertenencia es un IDOR.
- Nunca tokens, passwords ni cabeceras `Authorization` en logs ni en respuestas.

## 7. Rate limiting

- Limitador por defecto para la API definido en el `boot()` de un ServiceProvider y aplicado al grupo con `throttle:api`:

```php
RateLimiter::for('api', fn (Request $request) => Limit::perMinute(60)
    ->by($request->user()?->id ?: $request->ip()));
```

- Limitadores **más estrictos** para endpoints sensibles: login, registro, recuperación de contraseña, OTP, envío de mensajes o correos (por IP y por identificador).
- La respuesta `429` sigue el envelope de error e incluye `Retry-After`.
- Los valores concretos están en el perfil; cambiarlos a la baja en producción se coordina con los clientes.

## 8. Rutas RESTful

- Recursos como **sustantivos en plural**; la acción la expresa el verbo HTTP: `GET` lista/muestra, `POST` crea, `PUT`/`PATCH` actualiza, `DELETE` elimina. Nada de `/create-x`, `/x/delete` ni `GET` que escribe.
- `Route::apiResource()` cuando cubre las acciones; métodos del Controller con los nombres estándar (`index`, `store`, `show`, `update`, `destroy`).
- Anidamiento solo si el hijo depende del padre, máximo dos niveles; más allá, filtros.
- Toda ruta con nombre `v{n}.{recurso}.{accion}` y bajo el prefijo de su versión.
- Un estilo de slug por versión (`kebab-case` recomendado); no mezclar estilos en la misma versión.
- Acción única fuera del CRUD → Controller invocable (`{Recurso}{Proposito}Controller`).
- Descargas de archivos con un patrón uniforme (p. ej. `GET /api/v{n}/{recurso}/{id}/download`).

## 9. Contrato de entrada

- Cada endpoint de escritura tiene su Form Request en la carpeta de su versión.
- Un campo nuevo en un endpoint publicado entra como opcional; volverlo obligatorio es un cambio incompatible.
- Los valores aceptados de un enum en el Form Request coinciden con el enum de PHP (`Rule::enum()`).
- El cliente envía `Accept: application/json`; aun así, el handler responde JSON en `api/*` sin depender de esa cabecera.

## Checklist

- [ ] El cambio va en la versión vigente; nada nuevo en la legacy
- [ ] Ningún campo publicado renombrado, eliminado ni cambiado de tipo; ningún campo de entrada nuevo obligatorio en un endpoint publicado
- [ ] Si el cambio es incompatible, abrí versión nueva y la anterior sigue funcionando
- [ ] Toda respuesta con datos pasa por un Resource/Collection de su versión, con lista explícita de campos y sin secretos
- [ ] Relaciones con `whenLoaded()`; tipos y formatos estables (IDs, booleanos, fechas ISO 8601, montos sin `float`)
- [ ] Envelope uniforme; errores de `api/*` en el envelope sin depender de `Accept`; 500 sin detalle interno
- [ ] Status codes según la tabla, con `Response::HTTP_*`; nunca `200` con `error: true`
- [ ] Listados paginados con la forma única; `per_page` solo en el servicio de paginación
- [ ] Rutas de usuario en `auth:sanctum`; permiso y pertenencia verificados (sin IDOR)
- [ ] `throttle` aplicado; limitadores estrictos en login, registro, OTP y envíos; `429` con `Retry-After`
- [ ] Rutas RESTful: sustantivo plural, verbo correcto, prefijo de versión, nombre `v{n}.{recurso}.{accion}`
- [ ] Tests con `assertJsonStructure` del contrato, 401, 403, 422 y el happy path

## Tarea

<argumentos>
