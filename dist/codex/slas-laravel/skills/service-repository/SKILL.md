---
name: service-repository
description: "Arquitectura Service-Repository del backend Laravel en SLAS. Define las capas Controller → FormRequest/QueryFilter/DTO → Service → Repository → Model, qué hace cada una, el binding con #[Bind], las validaciones de negocio en withValidator(), las transacciones con rollback, el manejo de errores y el orden para crear un módulo. Úsala al crear, modificar, revisar o refactorizar cualquier código backend."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-laravel:service-repository — no editar -->

# Arquitectura Service-Repository

Esta skill define **dónde va cada cosa** en el backend. Cómo se escribe el PHP lo cubre `laravel-best-practices` y cómo se prueba, `pest-testing` o `testing-best-practices` (según la versión de Boost) (ambas de Laravel Boost, según la versión instalada). Las tres se aplican juntas.

## Antes de empezar

1. Lee el `project-profile` del proyecto: versiones, estructura real, **módulo de referencia canónico** y desviaciones aprobadas. Si el perfil y esta skill chocan, manda el perfil (es una desviación documentada).
2. Lee `stack` en `.claude/ai-infra.json` y carga la referencia que corresponde:

| `stack` | Lee | Qué cubre |
|---|---|---|
| `monolith-inertia` | [references/inertia.md](references/inertia.md) | Controllers que renderizan Inertia, props, redirects con flash, permisos con `abort_if` |
| `laravel-api` | [references/api.md](references/api.md) | Controllers JSON versionados, API Resources, envelope de respuesta, status codes |

   Si el stack no está declarado, mira `routes/`: `Inertia::render` en `web.php` → monolito; grupos `api/v{n}` → API. Si sigue sin estar claro, pregunta.
3. Antes de crear un método, consulta, regla o helper, **busca si ya existe** (`rg` por nombre y por las columnas o condiciones). Lo que existe y sirve se reutiliza o se extiende; no se duplica.

## Flujo de una request

```
Lectura:   Request → Controller (autoriza) → QueryFilter::getFilters()
           → Service::getPaginated() → RepositoryInterface::search(): Builder
           → servicio de paginación → respuesta (Inertia o Resource)

Escritura: Request → FormRequest (rules() + withValidator()) → Controller (autoriza)
           → DTO::fromRequest() → Service (DB::transaction) → RepositoryInterface
           → Model → respuesta (redirect con flash o Resource + status)
```

## Responsabilidades por capa

### Model

- Solo atributos de Eloquent, `casts()`, relaciones con tipo de retorno y traits (`SoftDeletes`, `HasFactory`).
- **Cero lógica de negocio**: nada de scopes que encapsulen reglas de dominio, accessors con reglas ni queries. Eso vive en el Repository o el Service. Las excepciones aceptadas (p. ej. un scope de alcance por sede) se listan en el `project-profile`.
- Lista blanca explícita de asignación masiva. Prohibido `$guarded = []` y `#[Guarded([])]`.
- Forma según la versión de Laravel: si la versión instalada expone los atributos de `Illuminate\Database\Eloquent\Attributes\` (`#[Fillable]`, `#[Hidden]`, `#[Table]`, `#[UseFactory]`…), los modelos nuevos los usan en vez de `protected $fillable` / `$hidden`. Si no, propiedades. Al tocar un modelo, sigue la forma que indique el perfil.
- `casts()` como método, nunca `protected $casts`. Castea cada columna: IDs a `integer`, fechas a `datetime`, montos a `decimal:N`, booleanos, `hashed` y enums.
- Docblock `@property` completo (id, columnas y timestamps con tipos reales, `Carbon|null` donde aplique) cuando el proyecto usa PHPStan/Larastan.
- Oculta los secretos (`password`, tokens, códigos) y, como mínimo, lo que el perfil indique.
- Orden dentro de la clase: traits → `casts()` → relaciones.

### Repository (Interface + implementación)

- **La única capa que toca Eloquent o el Query Builder.** `with()`, `orderBy()`, `where()`, `paginate()`, `DB::table()` viven solo aquí.
- Implementa `{Module}RepositoryInterface`. El binding va con `#[Bind]` en la interfaz (ver abajo).
- Los `with()` comunes se concentran en un `baseQuery(): Builder` privado; nada de copiar el mismo `with()` método a método.
- El método de listado (p. ej. `search(array $filters): Builder`) devuelve un `Builder` **sin paginar**; el Service lo pasa al servicio de paginación.
- Cada filtro con su guarda (`if (! empty($filters['name']))`) para no romper la query cuando falta.
- Firmas con tipos precisos en parámetros y retorno. Nunca devuelve arrays sin forma cuando puede devolver un modelo o una colección tipada.
- **Nunca** captura excepciones ni escribe logs: deja propagar.

```php
#[Bind(BranchRepository::class)]
interface BranchRepositoryInterface
{
    public function search(array $filters): Builder;
    public function findById(int $id): ?Branch;
    public function create(array $attributes): Branch;
    public function update(Branch $branch, array $attributes): Branch;
}

class BranchRepository implements BranchRepositoryInterface
{
    private function baseQuery(): Builder
    {
        return Branch::query()->with(['state:id,name', 'city:id,name']);
    }

    public function search(array $filters): Builder
    {
        $query = $this->baseQuery();

        if (! empty($filters['name'])) {
            $query->where('name', 'like', '%'.$filters['name'].'%');
        }

        if (array_key_exists('is_active', $filters)) {
            $query->where('is_active', $filters['is_active']);
        }

        return $query->latest();
    }
}
```

### DTO (`app/DTOs/{Module}/`)

Objeto de valor inmutable que cruza la frontera Controller → Service.

- `final class` con propiedades `public readonly` tipadas, construido con named arguments.
- Propiedades en camelCase; `toArray()` las traduce a las columnas snake_case que recibe el Repository.
- Named constructor estático desde el Form Request: `fromRequest()` si hay una sola forma, o uno por operación (`fromStoreRequest()`, `fromUpdateRequest()`). Nunca un constructor que reciba el `Request`.
- Lee **solo datos validados** (`$request->validated('campo')`) y castea explícitamente.
- Un DTO por operación cuando los payloads difieren (`TransactionConfirmDTO`, `TransactionEditDTO`).
- El contexto que no viene del request se pasa explícito: `OrderDTO::fromRequest($request, $userId)`.
- En updates parciales, `toArray()` filtra los `null` para no sobrescribir con vacío. Si el Service necesita añadir un valor calculado, expone un método específico (`toArrayWith(int $catalogId)`) en vez de mutar el DTO.
- Prohibido `array $data` sin tipar entre Controller y Service.

```php
final class BranchDTO
{
    public function __construct(
        public readonly string $name,
        public readonly ?string $address,
        public readonly ?int $stateId,
        public readonly bool $isActive,
    ) {}

    public static function fromRequest(BranchStoreRequest|BranchUpdateRequest $request): self
    {
        return new self(
            name: $request->validated('name'),
            address: $request->validated('address'),
            stateId: $request->validated('state_id'),
            isActive: (bool) $request->validated('is_active', true),
        );
    }

    public function toArray(): array
    {
        return [
            'name' => $this->name,
            'address' => $this->address,
            'state_id' => $this->stateId,
            'is_active' => $this->isActive,
        ];
    }
}
```

### QueryFilter (`app/Filters/{Module}/`)

Traduce el query string a un array de filtros de dominio tipado. Mantiene Controller, Service y Repository libres de parseo HTTP.

- Recibe el `Request` por constructor y expone `getFilters(): array`. Es la única clase que se instancia con `new` en el Controller.
- Solo agrega la clave si el valor viene presente (`filled()` / `has()`): nunca claves con `null` accidental.
- Castea aquí: `(int)`, `filter_var(..., FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE)`, `string()->trim()->toString()`.
- Sin Eloquent: solo lee el Request.
- Si el proyecto tiene un filtro global compartido (lo indica el perfil), los filtros simples se registran ahí; un QueryFilter propio es para lógica específica del módulo.

```php
class BranchQueryFilter
{
    public function __construct(private readonly Request $request) {}

    public function getFilters(): array
    {
        $filters = [];

        if ($this->request->filled('name')) {
            $filters['name'] = $this->request->string('name')->trim()->toString();
        }

        if ($this->request->has('is_active') && $this->request->input('is_active') !== '') {
            $filters['is_active'] = filter_var(
                $this->request->input('is_active'),
                FILTER_VALIDATE_BOOLEAN,
                FILTER_NULL_ON_FAILURE,
            );
        }

        return $filters;
    }
}
```

### Service

Toda la lógica de negocio y la orquestación.

- Inyecta la **interfaz** del Repository y el servicio de paginación por constructor, `private readonly`. Nunca `new` de una dependencia.
- **Nunca** accede a Eloquent ni a `DB::table()`/`DB::select()`: todo pasa por un Repository. Si necesita datos de otra tabla, usa (o crea) el método en el Repository de esa tabla.
- **Toda escritura** (create, update, delete, restore, cambios de estado) va dentro de `DB::transaction()`.
- Nunca devuelve `null` cuando no encuentra: lanza `{Module}NotFoundException`.
- No verifica permisos ni roles (eso es del Controller, Form Request o Policy). Si una regla de negocio depende del usuario, lo recibe como parámetro explícito.
- Puede despachar events, jobs y notificaciones; los efectos externos van **después del commit** (`DB::afterCommit()` o jobs/events con `afterCommit`).
- Recibe DTOs, primitivos o el usuario autenticado. Nunca el objeto `Request`.
- `create()` y `update()` que comparten orquestación la extraen a un método privado. Un método que pasa de ~20 líneas o mezcla persistencia, notificación y transformación se divide.

### Controller

- **Cero lógica de negocio**, cero condicionales de dominio, cero cálculos.
- Autoriza la acción (cómo, según el stack: ver la referencia), construye el QueryFilter o el DTO, llama al Service y responde.
- Nunca toca el Repository ni Eloquent. Nunca usa `$request->validate()`: siempre Form Request.
- Dependencias por constructor `private readonly`; tipo de retorno explícito en cada acción.
- `$request->user()` en vez de `Auth::user()` (salvo que el perfil fije otro estilo).
- Una acción única sin CRUD alrededor → controller invocable (`__invoke`).

### Form Request

- `rules()` cubre tipo, formato y existencia **de cada campo por separado**.
- `authorize()` devuelve `true` cuando el permiso se verifica en el Controller, o verifica la policy/permiso. Si autoriza aquí, el Controller **no** repite la verificación.
- Las reglas compartidas entre `Store` y `Update` viven en un trait (Concern) del módulo, no copiadas.
- Mensajes traducidos (`__()`), en el idioma que fije el perfil.
- Puede **leer** estado (Repository o Service resueltos con `app(...)`); nunca escribe ni muta.

## Validaciones de negocio: `withValidator()`

Toda validación que **combina varios campos** o **consulta el estado del sistema** va en `withValidator()`, una regla por método privado. El closure de `after()` solo orquesta.

```php
public function withValidator(Validator $validator): void
{
    $validator->after(function (Validator $validator) {
        $this->validateOccupationExclusivity($validator);
        $this->validateMinimumAge($validator);
        $this->validateActiveZones($validator);
    });
}

private function validateMinimumAge(Validator $validator): void
{
    if (! $this->filled('birthdate') || $validator->errors()->has('birthdate')) {
        return;
    }

    if (Carbon::parse($this->input('birthdate'))->age < 18) {
        $validator->errors()->add('birthdate', __('validation.custom.birthdate.adult'));
    }
}

private function validateActiveZones(Validator $validator): void
{
    if ($this->input('mode') !== PlanMode::Zones->value) {
        return;
    }

    if (! app(ZoneRepositoryInterface::class)->hasActive()) {
        $validator->errors()->add('mode', __('messages.plan.no_active_zones'));
    }
}
```

- Nombre `validate{Aspecto}(Validator $validator): void`; nada de lógica inline en el closure.
- `return` temprano si el campo no viene o ya tiene error de formato (`$validator->errors()->has('campo')`).
- Repositories o Services resueltos con `app(...)` (el constructor heredado impide inyectar), solo para leer.

## Binding de interfaces: `#[Bind]`

```php
use Illuminate\Container\Attributes\Bind;

#[Bind(BranchRepository::class)]
#[Bind(FakeBranchRepository::class, environments: ['testing'])]
interface BranchRepositoryInterface {}
```

- El atributo va en la interfaz. **Nunca** se registran bindings a mano en `AppServiceProvider`.
- Si la versión de Laravel del proyecto no tiene el atributo, el perfil documenta dónde se registran.

## Transacciones con rollback

Preferido: el closure, que hace commit o rollback solo.

```php
public function create(BranchDTO $dto): Branch
{
    return DB::transaction(fn () => $this->repository->create($dto->toArray()));
}
```

Si hace falta control manual (varios pasos con lógica entre ellos), el `catch` **siempre** revierte y re-lanza:

```php
DB::beginTransaction();

try {
    $order = $this->orders->create($dto->toArray());
    $this->stock->decrement($dto->productId, $dto->quantity);
    DB::commit();

    return $order;
} catch (Exception $exception) {
    DB::rollBack();
    Log::error($exception->getMessage());
    Log::error($exception->getTraceAsString());

    throw $exception;
}
```

`DB::beginTransaction()` sin `DB::rollBack()` en el `catch` deja la conexión con una transacción abierta y persiste escrituras parciales: es un bloqueante de producción.

## Manejo de errores

| Capa | `try/catch` | Qué hace en el `catch` |
|---|---|---|
| Controller | Sí, en todas las acciones (lecturas incluidas) | Loguea y **responde** (toast o JSON de error, según el stack). La excepción muere aquí |
| Service | Sí, en todas las operaciones públicas | Loguea y **re-lanza** (`throw $exception;`) |
| Repository, DTO, QueryFilter, Model, Form Request | **Nunca** | No capturan ni loguean |

Reglas fijas:

- Se captura `Exception` importada con `use Exception;`. Nunca `\Exception` con barra ni `Throwable`.
- La variable se llama `$exception`, no `$e`.
- El log son dos líneas: `Log::error($exception->getMessage())` y `Log::error($exception->getTraceAsString())`. Nunca datos del request ni datos sensibles en el log.
- Un Service que se traga la excepción hace creer al Controller que todo salió bien: siempre re-lanza.
- **Las excepciones de dominio van en un `catch` tipado antes del genérico.** `{Module}NotFoundException` extiende `Exception`; si la atrapa el `catch (Exception)`, un 404 se convierte en 500 o en toast.
- La autorización (`abort_if`, `$this->authorize()`) y las búsquedas que lanzan NotFound quedan **fuera** del `try` o en su `catch` tipado: un 403 o 404 nunca es un 500.
- El mensaje al usuario siempre traducido; nunca se expone el mensaje interno de la excepción.

## Paginación

- `per_page` lo lee y lo limita **solo** el servicio de paginación del proyecto (nombre, default y tope en el perfil; tope recomendado 100).
- El Service del módulo hace `return $this->paginator->paginate($this->repository->search($filters));`.
- Ningún listado devuelve resultados sin paginar.

## Orden para crear un módulo

1. **Migración** — tipos precisos, FKs con `onDelete` explícito, índices en columnas que se filtran u ordenan, `softDeletes()` si aplica. Solo aditiva.
2. **Model** + **Factory** con estados nombrados.
3. **RepositoryInterface** con `#[Bind]` → **Repository**.
4. **DTO(s)** y **QueryFilter**.
5. **Excepciones de dominio** (`{Module}NotFoundException` y las de reglas de negocio).
6. **Service**.
7. **Form Requests** (`Store`, `Update`) + Concern con las reglas compartidas + `withValidator()`.
8. **Respuesta**: API Resource/Collection (API) o props de la página (monolito). Ver la referencia del stack.
9. **Controller**.
10. **Rutas** con middleware y nombre.
11. **Permisos** (seeder) y **traducciones** en todos los locales activos.
12. **Tests** del módulo: happy path, validación, autenticación y autorización, reglas de negocio. Ver `pest-testing` o `testing-best-practices` (según la versión de Boost) y la estructura del perfil.

Presenta siempre cada archivo completo; nunca lo trunques con `// ...`.

## Reglas absolutas

- Eloquent, `with()`, `orderBy()` y `paginate()` solo en el Repository.
- El Controller nunca llama al Repository; el Service nunca toca Eloquent.
- El Controller nunca pasa el `Request` al Service: DTOs, filtros tipados o primitivos.
- El Service nunca devuelve `null`: lanza la excepción de dominio.
- Toda escritura en `DB::transaction()`; toda transacción manual revierte en el `catch`.
- `per_page` solo en el servicio de paginación.
- Binding con `#[Bind]`, nunca en el ServiceProvider.
- Sin `env()` fuera de `config/`; sin strings de usuario hardcodeados.
- Sin `try/catch` ni `Log::` en Repository, DTO, QueryFilter, Model ni Form Request.
- Nada de capas o abstracciones paralelas a este patrón.

## Checklist antes de entregar

- [ ] Leí el `project-profile` y la referencia de mi stack (`inertia.md` o `api.md`)
- [ ] Busqué lo existente antes de crear: sin métodos, consultas, reglas ni DTOs duplicados
- [ ] Model sin lógica de negocio, lista blanca explícita, `casts()` completo, relaciones tipadas, secretos ocultos
- [ ] Sin Eloquent ni `DB::` fuera del Repository
- [ ] Los `with()` concentrados en `baseQuery()`; el listado devuelve `Builder`
- [ ] Interfaz con `#[Bind]`, sin registro manual en el ServiceProvider
- [ ] DTOs `final`, `public readonly`, construidos desde `validated()`; sin `array $data` crudo entre capas
- [ ] QueryFilter para los filtros; sin parseo HTTP en Controller, Service ni Repository
- [ ] Service inyecta interfaces, lanza excepción de dominio en vez de `null`, no verifica permisos
- [ ] Toda escritura en `DB::transaction()`; transacción manual con `DB::rollBack()` en el `catch`
- [ ] Controller delgado: autoriza, construye DTO/filtro, delega y responde, con tipo de retorno
- [ ] Validaciones de negocio en `withValidator()`, una por método privado, con `return` temprano
- [ ] Reglas compartidas entre Store y Update en un Concern
- [ ] `try/catch (Exception $exception)` en Controller y Service con las dos líneas de log; el Service re-lanza
- [ ] Excepciones de dominio en `catch` tipado antes del genérico; autorización fuera del `try`
- [ ] `per_page` solo en el servicio de paginación; ningún listado sin paginar
- [ ] Permisos nuevos en el seeder; traducciones en todos los locales activos
- [ ] Migraciones aditivas; tests del módulo escritos y en verde

## Tarea

<argumentos>
