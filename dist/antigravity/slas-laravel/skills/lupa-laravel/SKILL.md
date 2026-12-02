---
name: lupa-laravel
description: "Pack de revisión del backend Laravel para LUPA. Abre con los bloqueantes de producción (B1–B16) y sigue con el checklist por capas Controller → FormRequest/QueryFilter/DTO → Service → Repository → Model, redundancia, nombres, traducciones y verificaciones automáticas acotadas al diff. Los checklists detallados de seguridad, migraciones, tests, rendimiento, API, Inertia y vistas de servidor (PDF, correo) están en references/ y se cargan solo si el diff toca esa área. Úsala al revisar un PR, rama o cambio que toque app/, routes/, database/, lang/, config/, tests/ o vistas que renderiza el servidor (resources/views para PDF o correo)."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-laravel:lupa-laravel — no editar -->

# LUPA — revisión del backend Laravel

Checklist de auditoría del backend. Severidades:

- 🔴 **Bloqueante** — no se mergea hasta resolverlo.
- 🟡 **Sugerencia** — mejora recomendada; no bloquea.

El formato del reporte lo define `slas-review-report`. Esta skill dice **qué** revisar y con qué prioridad.

## 0. Prioridad — bloqueantes de producción

Recorre esta lista **primero**, punto por punto, antes que cualquier otra sección. Lo que caiga aquí encabeza el reporte aunque haya más hallazgos de otro tipo.

| # | Bloqueante | Detalle |
|---|---|---|
| B1 | **Contrato publicado roto.** API: campo de un Resource renombrado, eliminado o con otro tipo; ruta eliminada o con otro verbo; campo de entrada nuevo `required` en un endpoint publicado. Monolito: prop de Inertia o shared prop que el front consume, renombrada o eliminada sin actualizar los tipos TS | [api.md](references/api.md) · [inertia.md](references/inertia.md) |
| B2 | **Versionado o rutas fuera de convención (API).** Funcionalidad nueva en la versión legacy; cambio incompatible en la vigente sin abrir versión; ruta sin prefijo de versión, con verbo en la URI, en singular o sin nombre | [api.md](references/api.md) |
| B3 | **Migración peligrosa.** Destructiva; `NOT NULL` sin `default()` en tabla con datos; migración ya mergeada editada; rename directo; `unique` sin verificar duplicados; `down()` ausente o falso | [migrations.md](references/migrations.md) |
| B4 | **Autorización ausente o eludible.** Ruta de usuario sin auth; acción de escritura sin permiso/Policy/`authorize()`; permiso usado y no sembrado; IDOR (recurso por `{id}` sin verificar pertenencia); protección solo en la UI | [security.md](references/security.md) |
| B5 | **Controller con lógica de negocio**, o que toca Eloquent o el Repository directamente | §1 |
| B6 | **Queries fuera del Repository**, N+1 (Resources incluidos), `->get()` masivo, listado sin paginar | §1 · [performance.md](references/performance.md) |
| B7 | **Integridad de datos.** Escritura fuera de `DB::transaction()`; `DB::beginTransaction()` sin `DB::rollBack()` en el `catch`; aritmética de dinero con `float` | §1 |
| B8 | **Excepciones silenciadas o mal clasificadas.** `catch` vacío; Service que no re-lanza; excepción de dominio atrapada por el `catch` genérico (404/403/422 convertido en 500 o en toast); `abort_if` dentro del `try` | §1 |
| B9 | **`env()` fuera de `config/`**, o credencial, token o clave hardcodeada | [security.md](references/security.md) |
| B10 | **Datos sensibles expuestos.** En logs, en respuestas de error (mensaje crudo, SQL, rutas), en un Resource o en un modelo sin ocultar | [security.md](references/security.md) |
| B11 | **Redundancia.** Método, consulta, regla, DTO, Resource o helper que ya existe y sirve | §0.1 |
| B12 | **Nombres que no comunican o mienten**, o fuera de la convención de Laravel (clases, archivos, tablas, columnas, FKs, pivots) | §0.2 · [naming.md](references/naming.md) |
| B13 | **Texto de usuario hardcodeado**, o clave de traducción ausente en algún locale activo | §2 |
| B14 | **Código de riesgo sin test** (auth, permisos, datos de usuario, dinero, reglas de negocio, endpoint nuevo o contrato cambiado) | [tests.md](references/tests.md) |
| B15 | **Regla de negocio del proyecto violada** (`.claude/rules/business/`, `project-profile`) | rules del proyecto |
| B16 | **Job encolado roto.** Firma del constructor cambiada; modelo completo serializado; `timeout` ≥ `retry_after`. *Solo si existe `app/Jobs/` o el diff lo crea* | [migrations.md](references/migrations.md) |

Reglas de §0:

1. Todo hallazgo de §0 es 🔴 por defecto. Solo se degrada si la condición del punto no se cumple (p. ej. el `NOT NULL` va sobre una tabla recién creada y vacía), y se explica por qué.
2. En el reporte, cada punto lleva estado `✅`, `🔴` o `n/a`. Nada se omite en silencio; si §0 sale limpia, se dice: `Bloqueantes de producción: ninguno.`
3. El reporte se ordena por prioridad, no por archivo: primero §0, después el resto.
4. No inventes bloqueantes. Si crees que falta uno en la lista, repórtalo como 🟡 y propón añadirlo a esta skill.

### 0.1 Redundancia — regla transversal

Duplicar es meter código basura. Si algo ya existe y sirve, se reutiliza; si le falta un matiz, se extiende (parámetro opcional, default).

| Capa | Redundancia típica |
|---|---|
| Repository | Dos métodos con la misma consulta y distinto nombre; el mismo `where`/`with()` repetido en vez de estar en `baseQuery()` |
| Service | Reimplementa lo que ya hace otro Service o un Repository; `create()` y `update()` con la misma orquestación copiada |
| Model | Accessor, cast o relación que duplica algo ya resuelto |
| Controller | El mismo armado de props o de respuesta repetido en varias acciones |
| Form Request | Reglas copiadas entre Store y Update en vez de un Concern; un `validate{Aspecto}()` que repite otro |
| DTO / QueryFilter / Resource | Mismo payload o mismos campos que uno existente; filtro reimplementado en vez de usar el filtro global del proyecto |
| Traducciones / Enums / Helpers | Clave con el mismo texto que otra; enum o constante que repite valores; helper que repite uno existente o algo que Laravel ya ofrece (`Str`, `Arr`, casts) |
| Arquitectura | Una capa o abstracción paralela al patrón Controller → DTO/QueryFilter → Service → Repository |

Busca antes de afirmar (adapta rutas al perfil):

```bash
rg -n 'function (get|find|exists|all|is|has|can|search|paginate)[A-Za-z]*' app/Repositories/ app/Services/
rg -n "where\('<columna>'" app/Repositories/
rg -n 'function rules|function validate' app/Http/Requests/ app/Concerns/
```

- 🔴 El diff añade algo que ya existe y sirve tal cual, o casi idéntico con una diferencia menor.
- 🟡 El diff repite un bloque dentro de sí mismo → extraer a método privado, trait o `baseQuery()`.
- No es hallazgo: lo existente y lo nuevo divergen de verdad en intención; o duplicación deliberada para desacoplar dominios, justificada en el código o el PR.

> **Precisión antes que celo.** Cita las **dos** ubicaciones (`archivo:línea` de lo nuevo y de lo existente) y explica por qué lo existente cubre el caso. Sin duplicado concreto, no hay hallazgo.

### 0.2 Nombres — regla transversal

Un nombre existe para que un humano entienda qué hay ahí sin abrir la implementación. Se audita sobre todo identificador que el diff **introduce o renombra**. Los cuatro hallazgos (detalle y comandos en [naming.md](references/naming.md)):

1. **Vacío o genérico:** `$data`, `$item`, `$result`, `process()`, `Manager`, `Utils` (salvo firmas impuestas por el framework: `handle()` de Job, `__invoke()`).
2. **Abreviado o mutilado:** `$usr`, `getCRById()`. Las siglas establecidas (`API`, `DTO`, `PDF`, `ID`) no se expanden.
3. **Miente:** `get*()`/`find*()` que escribe; `validate*()` que muta; `is*`/`has*`/`can*` que no devuelve `bool`; nombre que oculta parte de lo que hace; sufijos de historia (`New`, `Old`, `V2`, `Final`, `Copy`).
4. **Rompe el vocabulario:** el mismo concepto con dos nombres en el módulo; término inventado cuando el proyecto ya tiene el suyo.

Identificadores en inglés y sin mezcla de idiomas; comentarios, docblocks y mensajes en el idioma del proyecto. Para reportarlo debes poder decir **qué entiende mal un lector** y proponer el reemplazo concreto.

---

## Alcance y fuentes de autoridad

- **Solo las líneas que el diff añade o modifica.** La deuda preexistente nunca bloquea: va a `Notas (deuda preexistente)`, sin severidad. El código de la versión legacy de una API y el que trae el starter kit no son hallazgo salvo que el diff los toque.
- **Fuentes citables para un 🔴:** esta skill, `service-repository`, `api-contract`, `laravel-best-practices`, `pest-testing` o `testing-best-practices` (según la versión de Boost), las rules de `.claude/rules/` (`rules-infra/` y `business/`) y el `project-profile`. Si no puedes citar la regla, es 🟡.
- **Ajuste a la realidad del proyecto.** Lee el `project-profile` (estructura real, desviaciones aprobadas, "estructuras que no existen") y `stack` en `.claude/ai-infra.json`. Un punto que referencia algo que no existe en el repo es `n/a`, no un hallazgo forzado. Una desviación documentada en el perfil no se reporta.
- Un falso positivo cuesta más credibilidad que un hallazgo menor omitido. Lo que no pudiste verificar se marca **presunto**.

## Qué referencia cargar

Carga solo lo que el diff toca:

| El diff toca… | Lee |
|---|---|
| Rutas, middleware, Policies, Gates, permisos, auth, config, logs, datos personales | [security.md](references/security.md) |
| `database/migrations/`, seeders, `app/Jobs/`, colas | [migrations.md](references/migrations.md) |
| `tests/`, o código de riesgo que debería tenerlos | [tests.md](references/tests.md) |
| Repositories, Resources de listados, loops sobre colecciones, exportaciones, jobs pesados | [performance.md](references/performance.md) |
| Stack `laravel-api`: Controllers/Requests/Resources versionados, `routes/api.php` | [api.md](references/api.md) |
| Stack `monolith-inertia`: Controllers que renderizan Inertia, `HandleInertiaRequests`, rutas web | [inertia.md](references/inertia.md) |
| Clases, métodos, tablas o columnas nuevas o renombradas | [naming.md](references/naming.md) |
| Vistas de servidor en cualquier stack: `resources/views/**` (salvo `app.blade.php` de Inertia), `app/Mail/`, `app/Notifications/`, servicios de PDF | [server-views.md](references/server-views.md) |

---

## 1. Arquitectura por capas

Referencia: `service-repository`. Compara contra el **módulo de referencia** del perfil.

### Controller

- 🔴 Lógica de negocio, condicionales de dominio o cálculos → al Service.
- 🔴 Eloquent directo (`Model::where()`, `Model::find()`) o Repository inyectado → solo el Service.
- 🔴 Pasa el `Request` completo al Service → DTO, filtros tipados, primitivos o el usuario.
- 🔴 `$request->validate()` inline → Form Request.
- 🔴 Sin autorización en una acción (según el stack: ver la referencia) o con `abort_if` **dentro** del `try`.
- 🔴 Acción sin `try/catch (Exception $exception)`, lecturas incluidas; `catch` genérico sin las dos líneas de log; excepción de dominio sin `catch` tipado previo.
- 🔴 Respuesta que no corresponde al stack: JSON en un Controller Inertia, o `Inertia::render()`/`redirect()`/modelo crudo en una API.
- 🟡 Repite la autorización que el Form Request ya hace en `authorize()` (redundancia).
- 🟡 Dependencias sin `private readonly`; acciones sin tipo de retorno; `Auth::user()` en vez de `$request->user()`; acción única que no es invocable.

### Form Request

- 🔴 Validación de negocio (multi-campo o que consulta estado) dentro de `rules()` → `withValidator()`.
- 🔴 Lógica inline en el closure de `after()` → un método privado `validate{Aspecto}(Validator $validator): void` por regla.
- 🔴 Escribe o muta estado → solo puede leer (`app(...)`).
- 🔴 Reglas copiadas entre Store y Update en vez de un Concern.
- 🔴 Campo nuevo `required` en un endpoint publicado (B1).
- 🟡 Método de validación sin `return` temprano cuando el campo falta o ya tiene error.

### QueryFilter

- 🔴 Parseo HTTP (`$request->input()`) en Controller, Service o Repository → QueryFilter.
- 🔴 Agrega claves con `null` accidental.
- 🟡 No castea al tipo de dominio; no expone `getFilters(): array` con el `Request` por constructor.

### DTO

- 🔴 `array $data` sin tipar entre Controller y Service.
- 🔴 Clase no `final` o propiedades no `public readonly`.
- 🟡 Lee `input()` en vez de `validated()`; sin named constructor; un solo DTO para payloads que difieren; contexto externo resuelto por dentro en vez de pasado explícito.

### Service

- 🔴 Eloquent o `DB::table()`/`DB::select()` directo → Repository (de la tabla que corresponda).
- 🔴 Escritura fuera de `DB::transaction()`; transacción manual sin `DB::rollBack()` (B7).
- 🔴 Devuelve `null` en vez de lanzar la excepción de dominio.
- 🔴 Verifica permisos o roles → Controller, Form Request o Policy.
- 🔴 `catch` que no termina en `throw $exception;`; captura `Throwable` o `\Exception`; búsqueda que lanza NotFound dentro del `try` genérico.
- 🔴 `new` de una dependencia → inyección por constructor.
- 🟡 Inyecta la implementación en vez de la interfaz; llama a un Service de otro dominio sin evento ni interfaz; método de más de ~20 líneas que mezcla responsabilidades; efectos externos antes del commit.

### Repository

- 🔴 `with()`, `orderBy()` o `paginate()` fuera del Repository.
- 🔴 Listado que devuelve resultados en vez de `Builder`.
- 🔴 Interfaz sin `#[Bind]` o binding registrado a mano en el ServiceProvider (salvo desviación del perfil).
- 🔴 `try/catch` o `Log::` en el Repository.
- 🟡 `with()` dispersos en vez de `baseQuery()`; firmas sin tipos; filtros sin guarda.

### Model

- 🔴 Lógica de negocio (scopes de dominio, queries, accessors con reglas), salvo las excepciones listadas en el perfil.
- 🔴 `$guarded = []` o `#[Guarded([])]`.
- 🔴 Columna nueva fuera de la lista blanca, de `casts()` o del docblock `@property` (si el proyecto usa PHPStan).
- 🔴 Forma distinta de la del proyecto (atributos de Eloquent vs. propiedades, según versión y perfil).
- 🔴 Campo sensible sin ocultar (B10).
- 🟡 `casts()` incompleto; relaciones sin tipo de retorno; un borrado que asume `ON DELETE CASCADE` sobre un modelo con `SoftDeletes` (la limpieza debe ser explícita en el Service).

### Paginación

- 🔴 `per_page` leído o fijado fuera del servicio de paginación del proyecto.

## 2. Traducciones

- 🔴 String de usuario hardcodeado en Controller, Service, Form Request, Resource, excepción o flash → `__('...')`.
- 🔴 Clave añadida en un locale y ausente en otro locale activo (locales en el perfil).
- 🟡 Claves sin jerarquía coherente (`messages.{modulo}.{accion}`); mensaje repetido con varias claves.
- Monolito: claves expuestas al front reflejadas en sus tipos (ver [inertia.md](references/inertia.md)).

## 3. Verificaciones automáticas

Ejecútalas **acotadas al diff**. Los comandos exactos salen de la tabla "Comandos de verificación" del `project-profile`; las líneas de abajo son plantillas con el valor por defecto de SLAS.

```bash
# Archivos PHP del diff (base: la rama base del alcance de la review)
git diff <base>...HEAD --name-only --diff-filter=ACM -- '*.php'

# Formato en modo verificación, solo esos archivos (perfil → Formato)
<formato> --test <archivos>                      # p. ej. vendor/bin/pint --test

# Análisis estático (perfil → Tipos / Lint)
<analisis> <archivos>                            # p. ej. vendor/bin/phpstan analyse --memory-limit=2G

# Tests del módulo afectado (perfil → Tests)
<tests> --compact --filter=<Modulo>              # o --group=<modulo> si el proyecto usa grupos
```

- Un error de formato, análisis o test **en una línea que el diff introdujo** es 🔴. Lo que falla en archivos no tocados es ruido preexistente.
- Si la BD de test no está levantada: `⚠️ No verificable` (entorno, no código) y sigue con la revisión estática.
- **Nunca** ejecutes nada que mute estado: migraciones, seeders, `git` que escriba, instalación de dependencias, formateadores en modo escritura.

### Grep de anti-patrones

Contrasta cada hit con el diff: solo cuenta si la línea es nueva.

```bash
rg -n 'env\(' app/ routes/                                            # env() fuera de config/
rg -n 'DB::table|DB::select|::where\(|::query\(|::find\(' app/Services/ app/Http/Controllers/
rg -n 'RepositoryInterface' app/Http/Controllers/                     # Controller → Repository
rg -n '\$request->validate\(' app/Http/Controllers/
rg -n 'try *\{|catch *\(|Log::' app/Repositories/ app/DTOs/ app/Filters/ app/Http/Requests/
rg -n 'catch *\( *(\\)?Throwable|catch *\( *\\Exception|catch *\([^)]*\$e\)'
rg -n '\\Log::'                                                       # Log con barra
rg -n 'DB::beginTransaction' app/ -A20 | rg 'rollBack|catch'          # rollback en el catch
rg -n 'guarded *= *\[\]|Guarded\(\[\]\)' app/Models/
rg -n "Route::(get|post|put|patch|delete)\(['\"][^'\"]*(create|update|delete|store|list|new|add|remove)" routes/
git diff <base>...HEAD -- 'app/**/*.php' | rg -n '^\+.*\$(data|item|result|temp|arr|obj|val|flag|x)\b'
```

Las búsquedas específicas del stack están en [api.md](references/api.md) e [inertia.md](references/inertia.md).

## 4. Coherencia entre archivos

Fallos que no se ven mirando un archivo aislado. Verifícalos cruzando ficheros:

- 🔴 Un Form Request valida un campo que el DTO no transporta, o el DTO transporta uno que el Service ignora.
- 🔴 Una columna nueva no está en la lista blanca del modelo, o un campo que la respuesta expone ya no existe en la migración.
- 🔴 Una excepción de dominio nueva no tiene status/mapeo (queda como 500).
- 🔴 Un permiso nuevo usado en código no está en el seeder.
- 🔴 Una ruta nueva sin su Controller, Request y respuesta coherentes (misma versión en API; página y tipos en monolito).
- 🟡 Un enum de PHP y los valores que acepta el Form Request divergen.

## 5. Anti-patrones — no replicar

- 🔴 `DB::table()` / `Model::where()` en Service o Controller → Repository
- 🔴 Controller que llama al Repository → Service
- 🔴 `env()` en código de aplicación → `config()`
- 🔴 `$request->validate()` en el Controller → Form Request
- 🔴 `catch (Exception $exception) {}` vacío, o Service que no re-lanza
- 🔴 `Log::error($exception->getMessage())` sin `Log::error($exception->getTraceAsString())`
- 🔴 `catch (\Exception $e)` o `catch (Throwable $e)` → `catch (Exception $exception)` con `use Exception;`
- 🔴 `try/catch` o `Log::` en Repository, DTO, QueryFilter o Form Request
- 🔴 `abort_if` o la búsqueda que lanza NotFound dentro del `try` genérico
- 🔴 `\Log::` con barra → `use Illuminate\Support\Facades\Log;`
- 🔴 `new` de una dependencia en Service o Controller (excepciones: QueryFilter en el Controller y `app(...)` en Form Requests)
- 🔴 Strings de usuario hardcodeados → `__()`
- 🔴 Dinero con `float` → `decimal`/string con bcmath o entero en unidad mínima
- 🟡 God Class (> 300 líneas) → descomponer
- 🟡 4+ parámetros escalares → DTO
- 🟡 `switch`/`if-else` que crece con cada caso → enum con comportamiento o Strategy

## 6. Resumen rápido antes de aprobar

```
§0 — bloqueantes de producción
[ ] B1  Contrato publicado intacto (Resources/rutas o props Inertia + tipos TS)
[ ] B2  Versionado y rutas en convención (API)
[ ] B3  Migraciones aditivas y seguras
[ ] B4  Autorización presente: auth, permiso sembrado, pertenencia (sin IDOR)
[ ] B5  Controller delgado, sin Eloquent ni Repository
[ ] B6  Queries solo en el Repository; sin N+1; listados paginados
[ ] B7  Escrituras en transacción; rollback en el catch; dinero sin float
[ ] B8  Excepciones: Service re-lanza; dominio en catch tipado; abort_if fuera del try
[ ] B9  Sin env() fuera de config/ ni secretos en código
[ ] B10 Sin datos sensibles en logs, errores, Resources ni modelos
[ ] B11 Cero redundancia
[ ] B12 Nombres que comunican y en convención Laravel
[ ] B13 Cero textos hardcodeados; traducciones en todos los locales
[ ] B14 Tests en el código de riesgo
[ ] B15 Reglas de negocio del proyecto respetadas
[ ] B16 Jobs: firma intacta, solo IDs, timeout < retry_after

Resto
[ ] Validaciones de negocio en withValidator(), una por método privado
[ ] DTOs final/readonly desde validated(); QueryFilter para filtros
[ ] Interfaz con #[Bind]; with() en baseQuery(); listado devuelve Builder
[ ] Modelo sin lógica, lista blanca, casts() completo
[ ] per_page solo en el servicio de paginación
[ ] Verificaciones automáticas en verde sobre las líneas del diff
```

## Tarea

<argumentos>
