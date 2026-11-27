# Service-Repository en un monolito Laravel + Inertia

Léelo cuando `.claude/ai-infra.json` declare `"stack": "monolith-inertia"`. Complementa el núcleo de `SKILL.md`; la API de Inertia de la versión instalada la cubre `inertia-react-development` (Boost) y el contrato props ↔ tipos TS, `slas-inertia:inertia-contract`.

## Qué devuelve el Controller

| Acción | Retorno | Tipo |
|---|---|---|
| `index`, `create`, `show`, `edit` | `Inertia::render('modulo/pagina', [...props])` | `Inertia\Response` |
| `store`, `update`, `destroy` y acciones de dominio | `redirect()->route(...)` o `back()` con mensaje flash traducido | `RedirectResponse` |

- **Nunca** `response()->json()` en un Controller Inertia, ni vistas Blade propias.
- El mecanismo de flash (`->with('success', ...)`, `Inertia::flash('toast', [...])`, etc.) y sus claves los fija el `project-profile`. Siempre con `__('messages.*')`.

## Autorización

- Primera línea de cada acción: `abort_if(! $request->user()->can('{permiso}'), 403);`
- Si la acción recibe un Form Request que ya autoriza en `authorize()`, el Controller **no** repite el `abort_if`.
- La convención de nombres de permisos (`{modulo}.{accion}`, `{recurso}_{accion}`…) y el seeder donde se registran los fija el perfil. Un permiso usado y no sembrado da 403 en producción.
- Ocultar un botón en el front (`useCan`, etc.) es UX, no seguridad: el backend siempre revalida.
- `abort_if` va **fuera** del `try`: lanza `HttpException`, que extiende `Exception`, y un 403 no debe acabar en toast.

## Props

- Se pasan solo los datos que la página usa, ya listos: paginadores, colecciones y filtros activos (`$request->only([...])` de las claves que acepta el QueryFilter).
- Si `index`, `create` y `edit` preparan las mismas props (catálogos para combos), extrae un método privado o un método del Service. Los catálogos pasan por un Service, nunca por un Repository inyectado en el Controller.
- Las props que la página no necesita en la primera carga y son costosas: usa props opcionales o diferidas con la API de la versión instalada (consulta `inertia-react-development`; algunas APIs cambiaron de nombre entre versiones mayores).
- Renombrar o eliminar una prop que una página consume rompe el front: es un cambio de contrato. Actualiza a la vez los tipos TS (lo coordina NEXO con `slas-inertia:inertia-contract`).
- Las shared props (`HandleInertiaRequests::share()`) se ejecutan en **cada** request: nada costoso sin carga diferida.

## Ejemplo

```php
class BranchController extends Controller
{
    public function __construct(private readonly BranchService $service) {}

    public function index(Request $request): Response|RedirectResponse
    {
        abort_if(! $request->user()->can('branches.index'), 403);

        try {
            $filters = (new BranchQueryFilter($request))->getFilters();

            return Inertia::render('admin/branch/index', [
                'branches' => $this->service->getPaginated($filters),
                'filters' => $request->only(['name', 'is_active']),
            ]);
        } catch (Exception $exception) {
            Log::error($exception->getMessage());
            Log::error($exception->getTraceAsString());

            return to_route('dashboard')->with('error', __('messages.branch_list_error'));
        }
    }

    public function update(BranchUpdateRequest $request, int $branch): RedirectResponse
    {
        abort_if(! $request->user()->can('branches.edit'), 403);

        try {
            $this->service->update($branch, BranchDTO::fromRequest($request));
        } catch (BranchNotFoundException $exception) {
            throw $exception;
        } catch (Exception $exception) {
            Log::error($exception->getMessage());
            Log::error($exception->getTraceAsString());

            return back()->with('error', __('messages.branch_update_error'));
        }

        return redirect()->route('branches.index')->with('success', __('messages.branch_updated'));
    }
}
```

- El nombre del permiso, la ruta segura de las lecturas fallidas y el mecanismo de flash siguen el perfil; lo fijo es la estructura: autorización fuera del `try`, `catch` tipado que re-lanza el 404 antes del genérico, log de dos líneas y mensaje traducido.

## Rutas

- `Route::resource()` con nombres `{recurso}.{accion}`, en `web.php` o el archivo que indique el perfil, dentro de los middleware `auth` (y `verified` si aplica).
- Si el proyecto usa Wayfinder, regenera los helpers tras añadir o cambiar rutas (comando en el perfil; detalle en `wayfinder-development`).

## Checklist adicional (monolito)

- [ ] GET → `Inertia::render()` con `Inertia\Response`; mutaciones → redirect con flash traducido y `RedirectResponse`
- [ ] `abort_if` de permiso como primera línea, fuera del `try` (o `authorize()` en el Form Request, sin repetir)
- [ ] Permisos nuevos sembrados con la convención del perfil
- [ ] Props mínimas; catálogos vía Service; sin props costosas en cada request
- [ ] Props renombradas o eliminadas coordinadas con los tipos TS
- [ ] Rutas con nombre; helpers de Wayfinder regenerados si aplica
