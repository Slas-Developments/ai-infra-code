# Service-Repository en una API REST Laravel versionada

Léelo cuando `.claude/ai-infra.json` declare `"stack": "laravel-api"`. Complementa el núcleo de `SKILL.md`. Las reglas del contrato público (versionado, envelope, códigos, paginación, auth, rate limiting) están en `slas-laravel:api-contract`; aquí se ve cómo las aplica cada capa.

## Qué es propio de cada versión y qué se comparte

| Por versión (`V{n}`) | Compartido entre versiones |
|---|---|
| Controllers `app/Http/Controllers/V{n}/` | Services |
| Form Requests `app/Http/Requests/V{n}/` | Repositories e interfaces |
| Resources y Collections `app/Http/Resources/V{n}/` | DTOs, QueryFilters, Models, excepciones |
| Rutas en el grupo `v{n}` | Servicio de paginación, trait de respuestas |
| Tests `tests/Feature/V{n}/` | |

- El Service y el Repository **no saben** en qué versión se usan. Cuando una versión nueva cambia la forma de la respuesta, se crea el Resource nuevo y se reutiliza el Service sin tocarlo.
- La versión legacy (la que el perfil marque como congelada) solo recibe correcciones de seguridad o bugs. Toda funcionalidad nueva va en la versión vigente.

## El Controller

- Responde **siempre JSON**: nunca `Inertia::render()`, `redirect()` ni vistas.
- Usa el trait de respuestas del proyecto (nombre y helpers en el perfil; p. ej. `success()`, `created()`, `errorResponse()`, `internalServerError()`). Nunca arma el JSON a mano con `response()->json([...])`.
- Nunca devuelve un modelo o una colección Eloquent cruda: siempre un Resource o Collection de **su** versión.
- Autenticación por middleware de ruta (`auth:sanctum`). Permisos y pertenencia, con Policy, `authorize()` del Form Request o una verificación inline que responde con el helper de error (ver abajo).
- Un solo `try/catch (Exception $exception)` genérico por acción, más un `catch` tipado de la excepción base de dominio **antes** del genérico cuando el Service puede lanzarla.

```php
use App\Exceptions\ApiException;
use App\Http\Resources\V2\BranchResource;
use App\Traits\JsonResponse as ApiJsonResponse;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class BranchController extends Controller
{
    use ApiJsonResponse;

    public function __construct(private readonly BranchService $service) {}

    public function index(Request $request): BranchCollection|JsonResponse
    {
        try {
            $filters = (new BranchQueryFilter($request))->getFilters();

            return new BranchCollection($this->service->getPaginated($filters));
        } catch (Exception $exception) {
            Log::error($exception->getMessage());
            Log::error($exception->getTraceAsString());

            return self::internalServerError();
        }
    }

    public function store(BranchStoreRequest $request): JsonResponse
    {
        try {
            $branch = $this->service->create(BranchDTO::fromStoreRequest($request), $request->user());

            return (new BranchResource($branch))->response()->setStatusCode(Response::HTTP_CREATED);
        } catch (ApiException $exception) {
            return self::errorResponse($exception->getMessage(), $exception->getStatus());
        } catch (Exception $exception) {
            Log::error($exception->getMessage());
            Log::error($exception->getTraceAsString());

            return self::internalServerError();
        }
    }

    public function destroy(Request $request, int $branch): JsonResponse
    {
        try {
            $this->service->delete($branch, $request->user());

            return self::success(message: __('messages.branch.deleted'));
        } catch (ApiException $exception) {
            return self::errorResponse($exception->getMessage(), $exception->getStatus());
        } catch (Exception $exception) {
            Log::error($exception->getMessage());
            Log::error($exception->getTraceAsString());

            return self::internalServerError();
        }
    }
}
```

## Códigos por acción

| Acción | Código | Cómo |
|---|---|---|
| `index`, `show`, `update` | `200` | Resource o Collection devuelto directo (status por defecto) |
| `store` con la entidad de vuelta | `201` | `(new XResource($model))->response()->setStatusCode(Response::HTTP_CREATED)` |
| `store` sin data de vuelta (el contrato solo confirma) | `201` | helper `created([], __('...'))`. Decisión por endpoint, según el contrato documentado |
| `destroy` | `200` con mensaje o `204` | helper `success(message: ...)` o `response()->noContent()` |
| Validación | `422` | Automático vía Form Request → handler global |
| No autenticado | `401` | Middleware → handler global (nunca un redirect) |
| Sin permiso o recurso ajeno | `403` | Policy / `AuthorizationException`, o helper de error inline |
| No encontrado | `404` | Excepción de dominio con status 404 |
| Bloqueado por estado | `423` (o `409`/`422`, según el contrato) | Excepción de dominio con su status |
| Error no previsto | `500` | `catch` genérico → helper de error interno, mensaje genérico |

Nunca un número mágico: `Response::HTTP_*` o los helpers del trait.

## Excepciones de dominio

- Extienden la excepción base de la API del proyecto (p. ej. `ApiException`), que lleva su status. La lanza el Service (o el Repository vía el Service) cuando el error ocurre en una capa sin acceso al trait.
- Toda excepción de dominio nueva debe mapear a un status: si no, cae al 500 genérico.
- Para una verificación simple dentro del Controller no hace falta excepción: `return self::errorResponse(__('messages.unauthorized'), Response::HTTP_FORBIDDEN);` dentro del `try`.

## Resources y Collections

- `app/Http/Resources/V{n}/` (subcarpeta por módulo si son muchos). Nunca sin versión.
- `{Module}Resource` transforma un modelo; `{Module}Collection` da forma al listado **completo**, metadatos incluidos. El Controller nunca usa `->additional([...])` ni compone el JSON inline.
- Las relaciones se exponen con `whenLoaded()`: sin eso, un listado hace N+1 por fila.
- Nada de secretos ni columnas internas; tipos y formatos estables (detalle en `slas-laravel:api-contract`).

## Pertenencia (IDOR)

- `show`, `update` y `destroy` sobre recursos de usuario verifican que el recurso pertenece al usuario autenticado: Policy, o consulta del Repository acotada por el ID del usuario que el Controller pasa al Service.
- La regla de alcance (por usuario, por organización, por rol) la fija el perfil o las rules de negocio.

## Rutas

```php
Route::prefix('v2')->name('v2.')->middleware('auth:sanctum')->group(function () {
    Route::apiResource('branches', V2\BranchController::class);
});
```

- Prefijo de versión, nombre `v{n}.{recurso}.{accion}`, `apiResource()` cuando cubre las acciones, middleware de auth en todo lo que expone datos de usuario.

## Checklist adicional (API)

- [ ] Controller, Form Request, Resource, rutas y tests en el namespace de la **misma** versión
- [ ] Nada nuevo en la versión legacy; la vigente solo con cambios aditivos
- [ ] Respuestas vía Resource/Collection y el trait del proyecto; sin `response()->json()` ni modelos crudos
- [ ] `store` con `201` explícito; status codes con `Response::HTTP_*`
- [ ] `catch` tipado de la excepción de dominio antes del genérico; el genérico loguea y responde 500 genérico
- [ ] Toda excepción de dominio nueva con status mapeado
- [ ] Relaciones con `whenLoaded()`; sin secretos en el Resource
- [ ] Pertenencia verificada en `show`/`update`/`destroy`
- [ ] Rutas con prefijo de versión, nombre y `auth:sanctum`
