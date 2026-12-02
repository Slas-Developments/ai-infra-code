---
trigger: glob
description: "Regla SLAS: Services. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "app/Services/**/*.php"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-laravel:backend-services.md — no editar -->

Regla SLAS: Services. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Services

Detalle: `service-repository` → "Service", "Transacciones", "Manejo de errores".

- Toda la lógica de negocio y la orquestación vive aquí.
- Nunca Eloquent, `DB::table()` ni `DB::select()`: todo pasa por un Repository (el de la tabla que corresponda).
- Inyecta **interfaces** de Repository y el servicio de paginación por constructor, `private readonly`. Nunca `new`.
- Toda escritura (create, update, delete, restore, cambio de estado) dentro de `DB::transaction()`.
- Preferido el closure `DB::transaction(fn () => ...)`. Con `DB::beginTransaction()`, el `catch` hace `DB::rollBack()` y re-lanza.
- Efectos externos (jobs, correos, eventos con side effects) después del commit (`afterCommit`).
- Nunca devuelve `null` si no encuentra: lanza `{Module}NotFoundException` (o la excepción de dominio con su status).
- No verifica permisos ni roles; si una regla depende del usuario, lo recibe como parámetro.
- Recibe DTOs, primitivos o el usuario; nunca el `Request`.
- `try/catch (Exception $exception)` en cada operación pública: loguea dos líneas y termina en `throw $exception;`.
- Nunca `Throwable`, `\Exception` con barra ni `$e`. Nunca datos sensibles ni del request en el log.
- Las búsquedas que lanzan NotFound quedan fuera del `try` genérico (o en su `catch` tipado).
- `per_page` solo lo decide el servicio de paginación del proyecto.
- `create()` y `update()` con la misma orquestación → método privado compartido.
- Método de más de ~20 líneas que mezcla persistencia, notificación y transformación → divídelo.
- Dinero: nunca `float`; `decimal`/string con bcmath o entero en unidad mínima.
- Strings de usuario con `__()`.
