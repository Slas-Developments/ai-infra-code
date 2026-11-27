# Tests — checklist detallado

Léelo cuando el diff toque `tests/` o código de riesgo que debería venir con tests (B14). La sintaxis y las APIs de Pest de la versión instalada las cubre `pest-testing` o `testing-best-practices` (según la versión de Boost) (Boost); aquí está qué se exige.

## Exigencia por capa de riesgo

La exigencia depende de **qué toca** el código, no de cuánto código es:

| El cambio toca… | Exigencia |
|---|---|
| Autenticación, autorización, permisos, datos de usuario, dinero o pagos | 🔴 Bloqueante sin test |
| Services con reglas de negocio, DTOs, `withValidator()`, Jobs, comandos | 🔴 Bloqueante sin test |
| Endpoint nuevo o cambio de forma en un Resource o en las props de una página | 🔴 Bloqueante sin test |
| Áreas de riesgo que el `project-profile` o las rules de negocio declaren (dominio crítico) | 🔴 Bloqueante sin test |
| CRUD administrativo simple (catálogos, listados, filtros) | 🟡 Sugerencia |
| Traducciones, comentarios, formato | Sin exigencia |

## Cobertura mínima por acción

- 🔴 Happy path con verificación de resultado (respuesta **y** estado en BD cuando hay escritura).
- 🔴 **Sin autenticar** → 401 (API) o redirect a login (monolito).
- 🔴 **Sin permiso o recurso ajeno** → 403.
- 🔴 **Validación** → 422 (API) o errores de sesión (monolito), con los campos esperados.
- 🔴 Cada regla de negocio de `withValidator()` o del Service con su caso que la incumple.
- 🔴 API: `assertJsonStructure` (o `assertJson` con la forma) en todo endpoint nuevo o modificado. Sin eso nada protege el contrato.
- 🔴 Monolito: `assertInertia` con el componente y las props, y redirects con su flash.
- 🟡 Solo `assertOk()` sin verificar contenido ni estado en BD.

## Estructura y aislamiento

- 🔴 El test no sigue la estructura del proyecto. Estándar SLAS: `tests/Feature/[V{n}/]{Module}/actions/{Module}{Action}Test.php`, con `->group('{module}', '{module}:{action}')` para poder correrlo aislado. Si el perfil documenta otra estructura, manda el perfil.
- 🔴 Red real: falta `Http::fake()` + `Http::preventStrayRequests()` para servicios externos (pagos, mensajería, APIs de terceros).
- 🔴 La estrategia de BD del archivo contradice la global de `tests/Pest.php` (p. ej. `RefreshDatabase` por archivo cuando la global es otra).
- 🔴 Un archivo Pest hace `require`/`include` de otro: la agrupación se resuelve con grupos.
- 🔴 Test debilitado para pasar: aserción eliminada o relajada, `skip()`, `todo()` o comentado sobre un comportamiento que cambió sin motivo de negocio.
- 🔴 API: un `assertJsonStructure` de una versión publicada ajustado a un cambio incompatible sin que haya versión nueva (B1).
- 🟡 `Event::fake()` llamado **antes** de crear con factory: rompe los eventos `creating`/`created` del modelo. Va después.
- 🟡 Falta la factory del modelo nuevo, o no tiene estados nombrados (`->admin()`, `->confirmed()`); atributos seteados a mano cuando ya existe un estado.
- 🟡 Dependencia del orden de ejecución o de datos de otro test.
- 🟡 Tiempo real (`now()`) sin congelar en lógica que depende de fechas (`$this->travelTo()`).

## Ejecución

- Corre lo mínimo: el comando de tests del perfil con `--filter` del módulo o `--group={module}`.
- Si la BD de test no está levantada, los fallos de BD son **entorno, no código**: `⚠️ No verificable` y sigue con la revisión estática.
- Nunca ejecutes migraciones manuales para "arreglar" el entorno.

## Comandos útiles

```bash
git diff <base>...HEAD --name-only -- tests/
rg -n 'require|include' tests/ -g '*.php' | rg -v 'vendor'
rg -n 'RefreshDatabase|DatabaseTransactions|LazilyRefreshDatabase' tests/
rg -n 'Http::' tests/ | rg -c 'fake|preventStrayRequests'
rg -n '->(skip|todo)\(' tests/
```
