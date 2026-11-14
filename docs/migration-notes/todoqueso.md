# Notas de migración — todoqueso

## slas-core: LUPA, THOT, HERMES y skills git (origen: agents/code-review.md, agents/git-agent.md, skills/git-commits, skills/git-comments)

- **code-review → LUPA.** Llevar al `project-profile` (sección "estructuras que no existen" y "desviaciones"): no hay `app/Http/Resources/` ni API versionada (el contrato son las props de Inertia y `resources/js/types/`); no hay `app/Jobs/`; no hay Atomic Design ni alias `@/interfaces` (capas reales `components/ui/` → `components/` → `components/modules/` → `pages/admin/{module}/components/` → `modules/{module}/hooks|lib`, tipos en `@/types`); no hay `.jsx`; único CSS `resources/css/app.css`; locales `lang/es/` y `lang/en/`.
- Llevar al `project-profile` → comandos de verificación: `./vendor/bin/pint --test <archivos>`, `./vendor/bin/phpstan analyse --memory-limit=2G`, `npm run types:check`, `npm run lint:check`, `php artisan test --compact --filter={Module}`.
- Los greps propios de Inertia v3 (sin axios, sin `Inertia::lazy`, sin `router.cancel`, URLs hardcodeadas vs Wayfinder, Fortify) deben vivir en `slas-inertia:lupa-inertia` / `slas-laravel:lupa-laravel`, no en LUPA.
- `.ai/rules` era citable como bloqueante; tras migrarlas a `.claude/rules/business/` LUPA las sigue citando.
- **git-commits:** el formato viejo era una sola línea sin cuerpo, prefijo `hotfix` propio y sin tildes en español. El nuevo (PROPUESTA §5.3) es `tipo(CODIGO): asunto` + viñetas; `hotfix` → `fix`. El ámbito ya no es el módulo sino el código de tarea.
- **git-comments:** se elimina el archivo `prcomments/<rama>_prcomments.md` (THOT no escribe archivos; salida solo en el chat). Si existe la carpeta `prcomments/`, decidir si se borra o se agrega a `.gitignore`. La plantilla de tablas (Qué trae / Cómo funciona / Qué revisar) se reemplaza por las 4 secciones de §5.4.
- Borrar `agents/code-review.md`, `agents/git-agent.md`, `skills/git-commits/`, `skills/git-comments/` al instalar slas-core.

## slas-react + slas-inertia: NEXO, react-composition, react-best-practices, ux-ui-web, lupa-react, frontend-architecture, inertia-contract, lupa-inertia, rules react/inertia (origen: agents/fullstack-laravel-react.md, skills/frontend-architecture-react, skills/react-composition-patterns, skills/code-review-frontend)

- **NEXO reemplaza a `agents/fullstack-laravel-react.md`.** Borrar el agente y las skills `frontend-architecture-react` y `react-composition-patterns` al instalar slas-react + slas-inertia. `code-review-frontend` queda cubierta por `slas-react:lupa-react` + `slas-inertia:lupa-inertia`; borrarla también.
- **Al `project-profile` → Stack** (estaba pegado en el agente): PHP ^8.3 (runtime 8.5), Laravel ^13.17, `inertiajs/inertia-laravel` ^3.0, `@inertiajs/react` ^3.0 + `@inertiajs/vite` ^3.0 (SSR vía `@inertiajs/vite`), React 19 **con `babel-plugin-react-compiler`** (NEXO y lupa-react lo leen para no exigir memoización), `laravel/fortify` ^1.37 + `@laravel/passkeys`, `laravel/wayfinder` ^0.1.14 + `@laravel/vite-plugin-wayfinder`, Pest ^5.1 + `pest-plugin-laravel` ^5.0, Pint, Larastan ^3.9, ESLint + Prettier, tooling `laravel/boost`, `chisel`, `pao`, `pail`.
- **Al `project-profile` → Estructura / módulos de referencia:** el agente decía "sin módulos de dominio todavía" pero el code-review ya cita `resources/js/modules/{users,branches}/` (hooks + lib) y `pages/admin/{users,branches}/components/` como referencia. Confirmar y declarar esos como canónicos. Archivos en kebab-case; primitivos shadcn en `components/ui/`; páginas y layouts del starter kit (`auth/`, `settings/`, `welcome.tsx`, `dashboard.tsx`) no se reorganizan.
- **Al `project-profile` → Desviaciones / deuda:** `composer ci:check` rojo en HEAD (~58 errores de TS preexistentes): LUPA solo cuenta errores de líneas nuevas. Confirmar si sigue vigente.
- **Al `project-profile` → i18n:** el agente decía que no había `lang/`; el review cita `lang/es/` y `lang/en/`. Declarar la convención real para que lupa-react aplique (o no) el bloqueo por textos hardcodeados.
- **Al `project-profile` → Diseño:** tokens semánticos de shadcn (`bg-card`, `text-muted-foreground`…); único CSS `resources/css/app.css` (lupa-react F8).
- **Comandos de verificación** que NEXO toma del profile: `vendor/bin/pint --dirty --format agent`, `npm run types:check`, `npm run lint:check`, `php artisan wayfinder:generate`, `php artisan test --compact --filter=<Test>`.
- **`record-rule` / `.ai/rules`:** el agente registraba convenciones con `record-rule` en `.ai/rules`. NEXO ahora propone rules de negocio en `.claude/rules/business/` (ver PROPUESTA §4.5). `infer-conventions` sigue como disparador bajo demanda.
- El agente excluía `seo-architecture-pattern` (del agente `seo-technical-expert`): no se migra aquí; decidir su destino aparte.
- Color del agente: `red` → `purple` (NEXO).

## slas-laravel: ATLAS, service-repository, api-contract, lupa-laravel, rules/backend (origen: skills/architecture-service-repository-pattern, skills/code-review-backend, agents/fullstack-laravel-react.md — parte backend)

- Borrar `skills/architecture-service-repository-pattern/` y `skills/code-review-backend/` al instalar slas-laravel. La parte backend de `fullstack-laravel-react` queda cubierta por NEXO (precarga `slas-laravel:service-repository`); ATLAS no aplica a un monolito salvo tareas solo de backend.
- **Al `project-profile` → módulo de referencia:** `users` — `app/Http/Controllers/Admin/UserController.php`, `app/Services/User/UserService.php`, `app/Repositories/User/UserRepository.php`, `app/DTOs/User/UserDTO.php`, `app/Filters/User/UserQueryFilter.php`. Modelo canónico: `app/Models/UserProfile.php`.
- **Al `project-profile` → convenciones propias:**
  - Permisos `{modulo}.{accion}`: módulo en plural, separador punto, acciones del `Route::resource` + propias en `snake_case` (`users.assign_permissions`). Seeder: `database/seeders/PermissionsSeeder.php`. (focusbusiness usa `{recurso}_{accion}`: por eso la convención salió del plugin.)
  - Flash: `Inertia::flash('toast', ['type' => 'success|error', 'message' => __('messages.*')])` + `back()`.
  - Paginación: `PaginateFilterService::paginate(Builder)`. Método de listado del Repository: `getFilteredQuery(array $filters): Builder` (el plugin usa `search()` como ejemplo; declarar el nombre real).
  - Concerns de validación compartida en `app/Concerns/` (`UserValidationRules`, `BranchValidationRules`).
  - Modelos con atributos de Eloquent de Laravel 13 (`#[Fillable]`, `#[Hidden]`) + docblock `@property` completo (PHPStan nivel 7). El plugin lo deja condicionado a la versión.
  - Comando de formato del agente: `vendor/bin/pint --dirty --format agent`.
- **Al `project-profile` → desviaciones aprobadas:**
  - Scope de dominio aceptado en el modelo: `#[Scope] inBranches()` en `User`, `AtmRegister`, `AtmSession`, `Warehouse`, `Expense` (venía de `.ai/rules/support.md`).
  - ATM: las Form Requests de mutación en `app/Http/Requests/Atm/**` autorizan `atm.operate` con el trait `App\Concerns\AuthorizesAtmOperation`; sus Controllers no repiten `abort_if`. Excepción: `SupervisedCloseAtmSessionRequest` (panel admin) no usa el trait. Las acciones ATM con `Request` plano sí llevan `abort_if`. Pasar también a `.claude/rules/business/` (venía de `.ai/rules/controllers-atm.md` y `requests-atm.md`).
  - Código del starter kit fuera de la review: `app/Actions/Fortify/`, `app/Http/Controllers/Settings/`.
- **Al `project-profile` → estructuras que no existen:** `app/Jobs/` (B16 = n/a), `app/Http/Resources/` (el contrato son las props de Inertia).
- **A `.claude/rules/business/`:**
  - Los permisos se asignan también directo al usuario: un rol sin un permiso (p. ej. `cashier` sin `atm.operate` o `natural_clients.create`) **no** es hallazgo; no proponer migraciones para heredar permisos del rol.
  - El DNI es la contraseña inicial del usuario: nunca loguear datos del request (refuerza B10).
- **Deuda conocida (al perfil):** `BranchService::getAll()` consulta `Branch::with(...)` directo; `BranchController::index()` consulta `State`/`City` inline.
- **Contradicciones resueltas en el plugin:**
  - DTOs: aquí tenían propiedades en snake_case y `fromRequest()`. El plugin fija camelCase con mapeo en `toArray()` (más estricto, PSR) y named constructor por operación si los payloads difieren. Decidir si los DTOs existentes se migran o se declara la desviación en el perfil.
  - Tests: aquí la estructura era `tests/Feature/{Module}/` sin `actions/` ni grupos. El estándar del plugin es `tests/Feature/{Module}/actions/{Module}{Action}Test.php` + `->group()`. Adoptarlo en tests nuevos o declarar la desviación.
  - `try/catch` en todas las acciones del Controller y del Service, log de dos líneas, `$exception`, `catch` tipado de NotFound antes del genérico y `abort_if` fuera del `try`: venía de aquí y se adoptó como regla general (la opción más estricta).
