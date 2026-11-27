# Migraciones y jobs en cola — checklist detallado

Léelo cuando el diff toque `database/migrations/`, seeders, `app/Jobs/` o la configuración de colas. Cubre B3 y B16: cambios que se ejecutan al desplegar sobre datos reales.

> **Nunca ejecutes migraciones ni seeders durante la review** (`migrate`, `migrate:fresh`, `migrate:rollback`, `db:seed`…). Se revisa el archivo; si hace falta correrlo, se le pide a la persona.

## Migraciones

- 🔴 Se editó una migración ya mergeada o ejecutada en QA/producción en vez de crear una nueva.
- 🔴 Columna nueva `NOT NULL` sin `default()` en una tabla que ya tiene datos.
- 🔴 Rename directo de columna o tabla. Debe ser un ciclo: añadir → migrar datos → actualizar código → eliminar en un despliegue posterior. Si la columna se expone en un Resource o en props, además rompe el contrato (B1).
- 🔴 Se elimina una columna o tabla que el código actual todavía referencia.
- 🔴 Índice `unique` sobre una columna con datos sin contemplar duplicados ni `null`: la migración fallará en producción. Debe limpiar o validar antes.
- 🔴 Cambio de tipo que puede truncar o perder datos (`string` más corto, `decimal` con menos escala, `text` → `string`).
- 🔴 `down()` ausente o que no revierte realmente lo que hace `up()`.
- 🔴 Lógica de negocio o uso de modelos Eloquent dentro de la migración (los modelos cambian; la migración no). Para mover datos, Query Builder.
- 🟡 FKs sin `onDelete` explícito. Recuerda: con `SoftDeletes` el `cascade` de la BD no se dispara.
- 🟡 Columnas nuevas sin `nullable()` ni `default()` explícito.
- 🟡 Columnas que se filtran u ordenan, o FKs, sin índice.
- 🟡 Migración enorme sobre una tabla grande sin considerar bloqueo (añadir índice en caliente, lotes).

### Nomenclatura de base de datos

| Elemento | Convención | Ejemplo |
|---|---|---|
| Tabla | Plural, `snake_case` | `fee_configurations` |
| Columna | `snake_case` | `approval_method` |
| FK | `{modelo_singular}_id` | `branch_id` |
| Pivote | Dos modelos en singular, orden alfabético | `role_user` |
| Índice | `{tabla}_{columnas}_{tipo}` | `orders_user_id_index` |
| Migración | `{timestamp}_{verbo}_{objeto}_table.php` | `..._create_orders_table.php` |
| Booleano | Prefijo `is_` / `has_` | `is_active` |
| Fecha de dominio | Sufijo `_at` | `paid_at` |

- 🔴 Tabla en singular o en camelCase; columna en camelCase; FK fuera de `{singular}_id` sin declarar la clave en la relación; pivote fuera de convención sin tabla declarada; nombre de migración que no describe la operación.
- 🟡 Booleano sin prefijo; fecha de dominio sin `_at`.
- Si el perfil documenta otra convención para pivotes u otro elemento, manda el perfil.

## Seeders

- 🔴 Seeder que no es idempotente (`create` en vez de `firstOrCreate`/`updateOrCreate`) y se ejecuta en producción.
- 🔴 Permisos nuevos usados en código y ausentes del seeder de permisos (B4).
- 🔴 Datos personales o credenciales reales en seeders.

## Jobs en cola

*Aplica solo si existe `app/Jobs/` o el diff lo crea.*

- 🔴 Se cambió la firma del constructor de un Job existente: los jobs ya serializados en la cola fallarán al deserializar. Añade parámetros opcionales al final o crea un Job nuevo.
- 🔴 El Job serializa un modelo Eloquent completo con relaciones: serializa solo el ID y re-consulta en `handle()` (o `SerializesModels` sin relaciones cargadas).
- 🔴 `timeout` del job ≥ `retry_after` de la conexión de cola: el job se re-encola a mitad de ejecución y se procesa dos veces.
- 🔴 Job con efectos no idempotentes (cobros, envíos) sin protección contra doble ejecución.
- 🔴 Job despachado dentro de una transacción sin `afterCommit`: puede ejecutarse antes del commit y no encontrar los datos.
- 🟡 Se redujo `$tries` o `$backoff` sin evaluar los jobs que ya están reintentando.
- 🟡 Sin `failed()` ni registro del motivo de fallo en jobs de negocio.

## Comandos útiles

```bash
git diff <base>...HEAD --name-status -- database/migrations/        # ¿M en una migración existente?
git diff <base>...HEAD -- database/migrations/ | rg -n 'renameColumn|rename\(|dropColumn|drop\(|change\(\)'
git diff <base>...HEAD -- database/migrations/ | rg -n "unique\("
git diff <base>...HEAD -- database/migrations/ | rg -n "\\\$table->\w+\('[a-z]+[A-Z]"   # columna camelCase
rg -n 'function __construct' app/Jobs/
```
