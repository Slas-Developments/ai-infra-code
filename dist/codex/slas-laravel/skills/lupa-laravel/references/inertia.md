# Backend de un monolito Inertia — checklist detallado

Léelo cuando `stack` sea `monolith-inertia` y el diff toque Controllers que renderizan Inertia, `HandleInertiaRequests` o rutas web. Cubre B1 del lado del backend. La revisión del front (páginas, tipos, componentes) es de `lupa-inertia` y `lupa-react`.

En un monolito no hay API versionada: si **no existe** `app/Http/Resources/`, el contrato equivalente son las **props de Inertia** y los **tipos TS** del front, con la misma severidad. Si el diff introduce el primer API Resource, exige versionado y compatibilidad (ver [api.md](api.md)).

## Controllers

- 🔴 `response()->json()` en un Controller Inertia → `Inertia::render()` o redirect con flash.
- 🔴 Acción sin `abort_if(! $request->user()->can('...'), 403)` como primera línea, salvo que su Form Request autorice en `authorize()`.
- 🔴 `abort_if` dentro del `try`: el 403 acabaría como toast de error.
- 🔴 `catch (Exception)` que se traga una `{Module}NotFoundException` y convierte el 404 en toast: debe re-lanzarse en un `catch` tipado antes.
- 🔴 Flash o toast con string hardcodeado → `__('messages.*')`.
- 🔴 Catálogos para combos obtenidos con un Repository inyectado en el Controller → vía Service.
- 🟡 La misma preparación de props repetida en `index`/`create`/`edit` → método privado o del Service.
- 🟡 Tipos de retorno ausentes (`Inertia\Response` / `RedirectResponse`).

## Props y contrato con el front

- 🔴 Prop pasada a `Inertia::render()` que no existe en los tipos de la página, o con tipo distinto.
- 🔴 Prop renombrada o eliminada que una página todavía consume.
- 🔴 Listado nuevo que pasa el dataset completo en vez de un paginador.
- 🟡 Props que la página no usa, o modelos completos cuando basta con columnas concretas.

## Shared props (`HandleInertiaRequests`)

- 🔴 Shared prop añadida o renombrada sin actualizar los tipos del front.
- 🔴 Shared prop eliminada que alguna página consume.
- 🔴 Secretos o datos sensibles en shared props (llegan a **todas** las páginas).
- 🟡 Shared prop costosa calculada en cada request: usa la carga opcional o diferida de la versión instalada.

## APIs de la versión instalada

- 🔴 Uso de una API de Inertia eliminada en la versión instalada (p. ej. al pasar de v2 a v3 cambiaron las props perezosas, el cliente HTTP y algunos eventos). Verifica contra `inertia-react-development` (Boost) y la versión del perfil antes de reportar; no lo afirmes de memoria.

## Rutas y Wayfinder

- 🔴 Ruta añadida o cambiada sin regenerar los helpers de Wayfinder, si el proyecto lo usa (comando en el perfil).
- 🔴 Ruta de escritura fuera del middleware `auth`.
- 🟡 Ruta sin nombre o fuera de `{recurso}.{accion}`.

## Traducciones expuestas al front

- 🟡 Archivo de traducción nuevo no añadido a los namespaces que se comparten con el front.
- 🟡 Claves nuevas no reflejadas en el tipo de traducciones del front.

## Tests específicos de monolito

- 🟡 Se assertea JSON en vez de `assertInertia` (componente y props) y redirects con flash.
- 🔴 Acción sin el caso sin autenticar (redirect a login) y sin permiso (403) (ver [tests.md](tests.md)).

## Comandos útiles

```bash
rg -n 'response\(\)->json' app/Http/Controllers/
rg -n 'RepositoryInterface' app/Http/Controllers/
git diff <base>...HEAD -- app/Http/Middleware/HandleInertiaRequests.php
git diff <base>...HEAD -- app/Http/Controllers/ | rg -n "^\-.*'[a-zA-Z_]+' *=>"   # props eliminadas o renombradas
git diff <base>...HEAD --name-only -- routes/
```
