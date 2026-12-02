# Seguridad — checklist detallado

Léelo cuando el diff toque rutas, middleware, Policies, Gates, permisos, autenticación, `config/`, logs o datos personales. Cubre B4, B9 y B10.

## Autenticación

- 🔴 Ruta nueva que expone o modifica datos de usuario fuera del middleware de auth del stack (`auth` / `auth:sanctum`).
- 🔴 Login, registro, reset, verificación o 2FA reimplementados a mano cuando el proyecto ya usa un paquete para eso (Fortify, Sanctum, Breeze/starter kit). Carga la skill de Boost del paquete (p. ej. `fortify-development` o `developing-with-fortify` (según la versión de Boost)).
- 🔴 Se rompen las reglas de contraseña o la validación de registro en las acciones del paquete de auth.
- 🔴 API: 401 que redirige a un login en vez de responder JSON; token sin expiración cuando el perfil la exige; logout que no revoca el token.
- 🟡 Redirect o respuesta de auth hardcodeada en vez de sobrescribir el contract del paquete (`LoginResponse`, etc.).

## Autorización

- 🔴 Acción de escritura sin verificación (Policy, Gate, `abort_if(...->can())`, `authorize()` del Form Request).
- 🔴 Permiso o ability usado en código y no sembrado: no existirá en producción y todo dará 403. Verifica el seeder que indique el perfil.
- 🔴 Policy nueva no registrada o no descubrible por convención.
- 🔴 **IDOR:** `show`, `update`, `destroy` o acciones de dominio que resuelven el recurso por `{id}` sin verificar que pertenece al usuario (o a su organización, sede, etc.). Pruébalo mentalmente: ¿qué pasa si otro usuario autenticado cambia el ID?
- 🔴 Se confía en la UI para ocultar una acción (`useCan`, botones ocultos) sin protegerla en el backend.
- 🔴 Endpoint público (búsquedas, catálogos) que expone datos que no deberían serlo.
- 🔴 Alcance por sede/organización/rol definido en las rules de negocio y no aplicado en backend.
- 🟡 Autorización dispersa entre Controller, Service y Policy sin un punto claro por acción.
- 🟡 Convención de nombres de permisos distinta de la del perfil.
- No es hallazgo: un rol que no trae un permiso, si el proyecto asigna permisos directos al usuario (lo dirá el perfil).

## Variables de entorno y secretos

- 🔴 `env()` fuera de `config/`: con `config:cache` en producción devuelve `null`. Siempre `config()`.
- 🔴 Variable nueva requerida sin default y sin documentar en `.env.example`.
- 🔴 Credencial, token, API key o URL privada hardcodeada en código, tests o seeders.
- 🔴 Clave de un servicio externo expuesta al frontend (props, shared props, Resource): las llamadas van por el backend.

## Datos sensibles y logs

- 🔴 `Log::` con contraseñas, tokens, cabeceras `Authorization`, datos de pago, documentos de identidad, teléfonos completos o el request entero.
- 🔴 Respuesta de error que filtra detalle interno: mensaje crudo de la excepción, SQL, rutas de archivo, nombre de la clase del modelo. El 500 devuelve un mensaje genérico; el detalle va al log.
- 🔴 Modelo con campo sensible sin ocultar y que llega a una respuesta (Resource, props).
- 🔴 Resource o props que exponen columnas que el cliente no necesita (IDs internos, auditoría sensible).

## Asignación masiva y entrada

- 🔴 `$guarded = []`, `#[Guarded([])]` o `forceFill()` con datos del request.
- 🔴 `Model::create($request->all())` o `update($request->all())`: solo datos validados, y por DTO.
- 🔴 SQL crudo con interpolación de entrada del usuario (`DB::raw("... $valor")`, `whereRaw` sin bindings).
- 🔴 Subida de archivos sin validar tipo MIME y tamaño, o guardada en disco público con el nombre original.
- 🔴 URL proporcionada por el usuario usada en una petición del servidor sin lista blanca (SSRF).
- 🟡 Rich text del usuario guardado o devuelto sin sanitizar cuando el front lo renderiza como HTML.

## Rate limiting (API)

- 🔴 Endpoint sensible (login, registro, recuperación, OTP, envío de mensajes o correos) sin limitador estricto.
- 🟡 Grupo de la API sin `throttle`.

## Comandos útiles

```bash
rg -n 'env\(' app/ routes/ database/seeders/
rg -n "Route::(get|post|put|patch|delete)\(" routes/ | rg -v 'middleware'
rg -n 'can\(.([a-z_.]+).\)' app/ -o | sort -u                      # permisos usados: crúzalos con el seeder
rg -n 'Log::(info|error|warning|debug)\(.*(password|token|request\(\)->all|->all\(\))' app/
rg -n '->all\(\)\)' app/Http/Controllers/ app/Services/
rg -n 'DB::raw\(|whereRaw\(|selectRaw\(' app/ | rg '\$'
```
