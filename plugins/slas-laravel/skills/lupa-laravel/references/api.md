# API REST versionada — checklist detallado

Léelo cuando `stack` sea `laravel-api` y el diff toque Controllers, Form Requests o Resources versionados, o `routes/api.php`. Cubre B1 y B2. La fuente de autoridad es `slas-laravel:api-contract`.

En una API no hay Inertia, shared props ni Wayfinder: un hallazgo sobre eso es un falso positivo. El contrato es el **JSON de los Resources** y la **forma de las rutas**. Blade solo existe para salidas que genera el servidor (PDF, correo, notificaciones): esas se revisan con [server-views.md](server-views.md).

## Contrato y versionado

- 🔴 Funcionalidad nueva en la versión legacy (la que el perfil marca como congelada). Solo admite correcciones de seguridad o bugs; si el diff la toca, pregunta: ¿corrección necesaria o feature que debió ir en la vigente?
- 🔴 Cambio incompatible en una versión publicada: campo de Resource renombrado, eliminado o con otro tipo/forma; campo de entrada nuevo `required`; validación endurecida; endpoint eliminado; verbo cambiado; semántica de un status code cambiada. Debe abrirse versión nueva.
- 🔴 Controller, Request, Resource o test en el namespace o carpeta de otra versión, o sin versión.
- 🔴 Rename de columna que un Resource expone sin mantener el nombre publicado.
- 🟡 Endpoint nuevo en la vigente que reemplaza uno de la legacy sin marcar el viejo como `@deprecated`.
- No es hallazgo: ampliaciones aditivas (campo nuevo opcional en la respuesta, filtro nuevo, endpoint nuevo).

## Respuestas

- 🔴 Modelo, colección Eloquent o array armado a mano devuelto en vez de un Resource/Collection de la versión.
- 🔴 `response()->json([...])` en vez del trait de respuestas del proyecto: envelope no uniforme.
- 🔴 Status code fuera de convención: `200` con `error: true`, `400` para validación, número mágico en vez de `Response::HTTP_*`, `store` sin `201`.
- 🔴 `catch` genérico que devuelve `$exception->getMessage()` al cliente.
- 🔴 Excepción de dominio nueva sin status mapeado (cae al 500).
- 🔴 Error de `api/*` que no sale en el envelope (p. ej. 401 que redirige, 404 que revela la clase del modelo).
- 🟡 `->additional([...])` en el Controller en vez de dar forma en la Collection.
- 🟡 Listado sin la forma de paginación única del proyecto.

## Resources

- 🔴 Expone secretos o columnas internas (`password`, tokens, auditoría sensible, IDs que el cliente no necesita).
- 🔴 Relación sin `whenLoaded()` en un Resource usado en listados (N+1 por fila).
- 🔴 `parent::toArray()` o `$this->resource->toArray()`: expone columnas nuevas sin querer.
- 🟡 Tipos inconsistentes con el resto de la API (IDs, booleanos `0/1`, fechas fuera de ISO 8601, montos como `float`).
- 🟡 Resource duplicado de otro para el mismo modelo con los mismos campos (redundancia).

## Rutas RESTful

- 🔴 Verbo incorrecto (`POST /x/delete`, `GET` que escribe) o verbo en la URI (`/create-x`).
- 🔴 Colección en singular.
- 🔴 Ruta nueva fuera del prefijo de versión.
- 🔴 Más de dos niveles de anidamiento, o anidamiento sin dependencia real del padre.
- 🔴 Ruta sin nombre, o fuera del patrón `v{n}.{recurso}.{accion}`.
- 🔴 Ruta con datos de usuario fuera de `auth:sanctum` (B4).
- 🔴 Reintroduce una ruta retirada en vez de usar su equivalente vigente.
- 🟡 Acciones declaradas a mano cuando `apiResource()` las cubre; slug con estilos mezclados en la misma versión; acción única que no apunta a un Controller invocable.

## Autorización específica de API

- 🔴 IDOR en `show`/`update`/`destroy` (ver [security.md](security.md)).
- 🔴 Endpoint sensible sin limitador estricto (login, registro, OTP, envíos).
- 🔴 Gate o verificación de plan/feature que exigen las rules de negocio, omitida.

## Coherencia de contrato (cruzando archivos)

- 🔴 Ruta nueva sin su Controller, Form Request y Resource en la **misma** versión.
- 🔴 Campo que el Resource expone y ya no existe en el modelo o la migración; o columna nueva relevante para el cliente que no se expone en ningún Resource.
- 🔴 Cambio en un Resource no reflejado en el `assertJsonStructure` de sus tests, o test ajustado a un cambio incompatible sin versión nueva.
- 🟡 Valores de un enum de PHP y los aceptados por el Form Request divergen.

## Tests específicos de API

- 🔴 Endpoint nuevo o modificado sin 401, 403 (permiso y recurso ajeno), 422 y `assertJsonStructure` (ver [tests.md](tests.md)).

## Comandos útiles

```bash
rg -n 'response\(\)->json' app/Http/Controllers/
rg -n 'return \$[a-zA-Z]+;' app/Http/Controllers/                       # ¿modelo crudo sin Resource?
rg -n ', *[45][0-9]{2}\)|setStatusCode\([0-9]' app/Http/Controllers/     # status como número mágico
rg -n 'getMessage\(\)' app/Http/Controllers/ | rg -v 'Log::'
rg -n 'parent::toArray|resource->toArray' app/Http/Resources/
rg -n "Route::(get|post|put|patch|delete)\(" routes/api.php | rg -v '\->name\('
git diff <base>...HEAD --name-only -- 'app/Http/*/V1/**' routes/        # ¿se tocó la legacy? ajusta V1 al perfil
```
