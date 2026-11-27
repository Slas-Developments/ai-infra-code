# Nombres — checklist detallado

Léelo cuando el diff introduzca o renombre clases, métodos, propiedades, variables, tablas, columnas, rutas, permisos o claves de traducción. Cubre B12.

Dos auditorías distintas: la **forma** (convención de Laravel: PSR-4, plural, `snake_case`, sufijos) y si el nombre **comunica**. Un `OrderService::process()` cumple la forma y falla la segunda.

## 1. ¿El nombre comunica?

| Hallazgo | ❌ | ✅ |
|---|---|---|
| Vacío o genérico | `$data`, `$item`, `$result`, `$temp`, `$flag`, `$x` | `$scheduleRanges`, `$overlappingRoom`, `$isSubscriptionActive` |
| Método sin dominio | `process()`, `doAction()`, `execute()`, `manage()` | `cancelExpiredAppointments()`, `buildWeeklySchedule()` |
| Clase sin responsabilidad | `DataManager`, `Utils`, `UserHelper` | `UserRegistrationService`, `TimeFormatHelper` |
| Abreviatura | `$usr`, `$apptmt`, `getCRById()`, `updDoctSched()` | `$user`, `$appointment`, `findConsultingRoomById()` |
| Tipo en el nombre | `$dtoObj`, `$respArr`, `$strName` | `$storeOrderDTO`, `$response`, `$name` |
| Historia en el nombre | `OrderServiceNew`, `calcV2()`, `ReportFinal`, `tmpFix()` | Lo que hace, no cuándo se escribió |

Excepciones: firmas impuestas por el framework (`handle()` de Job/Command/Listener, `__invoke()`, `toArray()`), interfaces externas, nombres del contrato JSON ya publicado y siglas establecidas (`API`, `DTO`, `PDF`, `URL`, `ID`, `SMS`).

### El nombre miente (el más grave)

- 🔴 `get*()` / `find*()` que escribe, muta o persiste → el nombre debe declarar el efecto (`findOrCreatePatient()`).
- 🔴 `validate*()` que persiste, envía o modifica estado.
- 🔴 `is*` / `has*` / `can*` / `should*` que no devuelve `bool`; o booleano sin ese prefijo.
- 🔴 Nombre que describe una parte y oculta el resto (`updateProfile()` que además cancela la suscripción).
- 🔴 Variable que contradice su contenido (`$activeRooms` que trae todas).
- 🔴 `delete*()` que hace soft delete sin que el contexto lo indique, o al revés.

### Vocabulario del dominio

- 🔴 El mismo concepto con dos o tres nombres en el módulo (`wallet` / `receivingWallet` / `walletAddress`).
- 🔴 Término inventado cuando el proyecto ya tiene el suyo (revisa modelos, enums y helpers antes de nombrar).
- 🔴 Nombre que contradice el modelo de datos (`doctor_id` para una FK a `doctor_profiles`).

### Idioma

- 🔴 Identificadores en inglés: clases, métodos, propiedades, variables, tablas, columnas y nombres de ruta.
- 🔴 Mezcla de idiomas dentro de un identificador (`$citasList`, `getConsultorios()`).
- Comentarios, docblocks, mensajes de validación y valores de traducción, en el idioma del proyecto.

### Cómo clasificar

- 🔴 Cualquiera de los hallazgos anteriores sobre un identificador que el diff introduce o renombra.
- 🟡 Correcto pero mejorable (más preciso, más corto sin perder claridad); necesita un comentario al lado para entenderse.
- No es hallazgo: nombres preexistentes que el diff no toca (van a deuda).

> Para reportarlo debes poder decir **qué entiende mal un lector** y proponer el reemplazo. "Podría llamarse mejor" no es un hallazgo.

## 2. Forma: convención de Laravel

| Elemento | Convención | Ejemplo |
|---|---|---|
| Modelo | Singular, `StudlyCase` | `FeeConfiguration` |
| Controller | Singular + `Controller` (en `V{n}\` si es API) | `BranchController` |
| Controller invocable | `{Recurso}{Proposito}Controller` con `__invoke` | `DayWeekSearchController` |
| Form Request | Patrón del perfil (`{Module}{Action}Request` o `{Action}{Module}Request`), uno solo por proyecto | `BranchStoreRequest` |
| Resource / Collection | `{Module}Resource`, `{Module}Collection` | `BranchResource` |
| Service | `{Module}Service` | `BranchService` |
| Repository | `{Module}Repository` + `{Module}RepositoryInterface` | `BranchRepository` |
| DTO | `{Module}DTO` o `{Action}{Module}DTO`, `final` | `TransactionConfirmDTO` |
| QueryFilter | `{Module}QueryFilter` | `BranchQueryFilter` |
| Excepción | `{Module}{Condicion}Exception` | `BranchNotFoundException` |
| Job | `{Accion}{Modulo}Job` | `VerifyTransactionJob` |
| Enum | Singular + `Enum` (salvo lo que diga el perfil) | `TransactionStatusEnum` |
| Test | `{Module}{Action}Test.php` | `BranchStoreTest.php` |
| Método / variable | `camelCase` | `getPaginated()`, `$activeBranches` |
| Nombre de ruta | Puntos, `{recurso}.{accion}` (API: `v{n}.{recurso}.{accion}`) | `branches.index` |

- 🔴 Archivo que no coincide con la clase (PSR-4) o namespace que no corresponde a la carpeta.
- 🔴 Acción CRUD con nombre inventado (`getAll`, `saveNew`, `remove`) o método no CRUD llamado `index/store/show/update/destroy`.
- 🔴 Clase fuera de la convención de su capa.
- La nomenclatura de base de datos está en [migrations.md](migrations.md).

## Comandos útiles

```bash
git diff <base>...HEAD -- 'app/**/*.php' | rg -n '^\+.*\$(data|item|result|temp|arr|obj|val|value|flag|x|y)\b'
git diff <base>...HEAD -- 'app/**/*.php' | rg -n '^\+.*function (process|doAction|execute|manage|run)[A-Za-z]*\('
rg -n 'class \w*(Manager|Util|Utils)\b' app/
rg -n -P 'function (is|has|can|should)[A-Z]\w*\([^)]*\) *: *(?!bool)' app/
rg -n 'function (get|find)[A-Za-z]+' app/Services/ app/Repositories/ -A12 | rg 'save\(|create\(|update\(|delete\('
rg -n 'class \w*(New|Old|V[0-9]|Final|Copy|Temp)\b' app/
```
