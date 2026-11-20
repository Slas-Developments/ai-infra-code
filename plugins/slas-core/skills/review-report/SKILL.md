---
name: review-report
description: Plantilla única y obligatoria del reporte de code review de LUPA — veredicto con icono, tabla de bloqueantes de producción (§0), resumen, 🔴 Bloqueantes, 🟡 Sugerencias, deuda preexistente, checklist de merge armado con el §0 de los packs cargados y línea de cierre fija. Úsala siempre que LUPA entregue un review.
user-invocable: false
---

# Reporte de review (formato único)

Todo review de LUPA termina en **este** reporte, con estas secciones, en este orden. No hay otro formato.

## Reglas del formato

- **Obligatorio y completo, siempre.** Aunque pidan algo "compacto" o "conciso", se resume **dentro** de cada sección; no se quita ninguna ni se cambia su estructura.
- **Severidad solo 🔴 o 🟡.** Nada de crítico/alto/medio/bajo, ni P0/P1, ni otros iconos.
- **Veredicto:** 🔴 si hay al menos un bloqueante; 🟡 si solo hay sugerencias; ✅ si está limpio.
- **Numeración continua** (`#1`, `#2`, …) a lo largo de bloqueantes y sugerencias, igual que la columna `#` del Resumen. La persona la usa para decidir.
- **Orden por prioridad, no por archivo:** primero los hallazgos de §0, después el resto de 🔴, después 🟡.
- Cada hallazgo lleva **`archivo:línea` verificable** y la **regla citada** (skill + sección, o rule). Sin línea, no se reporta. Sin regla citable, no es 🔴.
- Lo no verificado en ejecución se marca **presunto** y se dice qué haría falta para confirmarlo.
- Si una sección no tiene contenido: `Ninguno.` Sin relleno.
- Español; los identificadores de código quedan como están.
- **Quien invoca a LUPA muestra el reporte tal cual**, sin reformatearlo, resumirlo ni cambiar categorías o iconos.
- **Modo PR** (`slas-core:pr-review`): mismo formato con estas diferencias: la primera línea es el marcador `<!-- slas-lupa-pr-review sha=<headRefOid> rev=<n> areas=<áreas> -->`; se agregan `## Contexto del PR` y `## Seguimiento` entre el encabezado y la tabla §0 (ver abajo); la línea de Verificaciones dice `delegadas al CI del proyecto`; y en un monolito el reporte cierra con los contratos ocultos. Fuera del modo PR esas secciones no existen.
- **Solo las áreas que el PR toca.** El reporte no menciona un área que el PR no tiene, ni el stack permite: en `laravel-api` no hay filas F ni una palabra de frontend; en `react-spa`/`react-native` no hay filas B. Nada de `n/a (no hay frontend)`.

## Plantilla

````markdown
# Code Review — <rama o alcance>

## Veredicto: 🔴 BLOQUEADO | 🟡 APROBADO CON OBSERVACIONES | ✅ APROBADO

<Una o dos frases: qué hace el cambio y por qué ese veredicto.>

**Alcance:** <base…HEAD o PR #n o ruta> · N archivos (X backend, Y frontend) · **Hallazgos:** N 🔴 · N 🟡
**Packs cargados:** <p. ej. slas-laravel:lupa-laravel · slas-react:lupa-react · slas-inertia:lupa-inertia>
**Verificaciones:** <una entrada por comando del project-profile: Formato ✅/❌ · Tipos ✅/❌ · Lint ✅/❌ · Tests ✅/❌/⚠️ no verificable>
**Bloqueantes de producción (§0):** N — o `ninguno`

## Bloqueantes de producción (§0)

Recorrido completo del §0 de cada pack cargado. Ningún punto se omite.

| §0 | Punto | Estado |
|---|---|---|
| B1 | <punto del pack backend> | ✅ / 🔴 #n / n/a (<motivo>) |
| F1 | <punto del pack frontend> | ✅ / 🔴 #n / n/a (<motivo>) |
| … | … | … |

## Resumen

| # | Severidad | §0 | Ubicación | Regla violada | Hallazgo |
|---|---|---|---|---|---|
| 1 | 🔴 | B7 | `ruta/archivo.php:84` | <skill §x / rule> | <una línea> |
| 2 | 🟡 | — | `ruta/archivo.tsx:31` | <skill §x> | <una línea> |

## 🔴 Bloqueantes

### #1 — <Título del hallazgo>
**Ubicación:** `ruta/archivo:84`
**Regla:** <cita textual de la skill o rule que se viola, con su nombre>
**Por qué bloquea:** <consecuencia concreta: qué se rompe, a quién afecta>

```<lenguaje>
// Actual
<código tal como está>
```

```<lenguaje>
// Propuesto
<código corregido, listo para aplicar — sin aplicarlo>
```

## 🟡 Sugerencias

### #3 — <Título>
**Ubicación:** `ruta/archivo:31` · **Regla:** <skill §x>
<Una o dos frases. Snippet opcional.>

## Notas (deuda preexistente)

<Informativo: problemas en líneas que la rama no tocó, dentro de archivos que sí tocó. Sin severidad, sin número, no cuenta en el veredicto. Errores de verificación ajenos al diff y entorno no disponible (⚠️) también van aquí.>

## Checklist de merge

<Un bloque por pack cargado, con un `[ ]` por cada punto de su §0 (texto corto del punto). Después, "Resto:" con los puntos transversales que apliquen.>

Bloqueantes de producción (§0) — <pack>:
[ ] <punto B1>
[ ] <punto B2>

Resto:
[ ] Cada hallazgo 🔴 resuelto o descartado por la persona
[ ] Verificaciones del project-profile en verde sobre los archivos del diff
[ ] Tests del módulo afectado en verde

---

**Ninguna corrección fue aplicada.** Indica cuáles de estos hallazgos quieres corregir (por número: `#1, #3`), cuáles descartar (`#2 no`) y cuáles prefieres resolver de otra forma.
````

## Cómo armar cada parte

- **Tabla §0:** copia los puntos del `## 0. Prioridad` de cada pack cargado, con su identificador (B1, F1, I1…). Si dos packs comparten identificador, antepone el pack (`react:F1`). `n/a` siempre con motivo breve (p. ej. "no hay `app/Jobs/` y el diff no lo crea").
- **Checklist de merge:** se arma con los mismos puntos del §0 de los packs cargados, nunca con una lista fija. Si un punto quedó `n/a`, no va al checklist.
- **Verificaciones:** solo los comandos que el `project-profile` declara. Si el perfil no declara uno, no lo inventes: omítelo de la línea.
- **Entorno no disponible** (BD de test, dependencias sin instalar): `⚠️ no verificable` en Verificaciones y una línea en Notas. Nunca como hallazgo de código.
- **Línea de cierre:** obligatoria y literal. El reporte nunca termina dando por hecho que se aplicará algo.

## Sección del modo PR

Solo en `slas-core:pr-review`. Va después del encabezado y antes de `## Bloqueantes de producción (§0)`:

````markdown
## Contexto del PR

**Comment de orientación:** encontrado en <body | comentario de @usuario> · <CODIGO> · `<rama>` → `<base>` — o `no encontrado (🟡 #n)`
**Objetivo:** <1 línea, parafraseada del 🎯 Objetivo>

| Comprobación | Estado |
|---|---|
| Objetivo ↔ implementación | ✅ / 🔴 #n / 🟡 #n / n/a (<motivo>) |
| Alcance declarado ↔ diff | ✅ / 🟡 #n |
| Cómo desplegar ↔ diff | ✅ / 🔴 #n / 🟡 #n |
| Cómo probar | ✅ / 🟡 #n / n/a |
| Flujo (rama, base, recorrido) | ✅ / 🟡 #n |

## Seguimiento · revisión <n> · `<sha anterior corto>` → `<sha actual corto>` (<k> commits)

<En la primera revisión, solo: `Primera revisión.` y nada más en esta sección.>

**Áreas:** <backend (revisada en este push) · frontend (sin cambios desde la revisión n-1)>

✅ **Corregidos desde la revisión anterior**
- #1 🔴 `app/Services/OrderService.php:42` · escritura fuera de transacción → ahora en `DB::transaction()`
- #4 🟡 `resources/js/Pages/Orders/Index.tsx:18` · ya no forma parte del PR

⏳ **Pendientes**
- #2 🔴 `resources/views/pdf/v2/documents/medical-report.blade.php:31` · `{!! !!}` con datos del paciente

🆕 **Nuevos en este push:** #7, #8
````

- **Seguimiento** es lo primero que lee quien subió las correcciones: cada ✅ dice **qué cambió**, no solo el número. Si no hay ✅: `Corregidos: ninguno.`
- Los hallazgos de Seguimiento van también en Resumen, 🔴 y 🟡 con su número, como cualquier otro. Los ⏳ Pendientes **no** se vuelven a desarrollar: aparecen en Resumen con `⏳` en la columna Hallazgo, cuentan en el veredicto y conservan su número. Los ✅ solo van en Seguimiento.
- Regla citada de los hallazgos de contexto: `slas-core:pr-review §3.x`, y además `slas-core:comment §6` para el despliegue.
- Desviaciones justificadas en 🧩 Solución y hallazgos descartados por una persona van en Notas, con quién o dónde se justificó.
- En la cabecera, la línea **Alcance** suma `· Revisión <n>` y, si hubo vistas de servidor, `· vistas de servidor: <n> (motor: <mpdf…>)`. Sus hallazgos citan `slas-laravel:lupa-laravel · server-views.md §x`.

### Contratos ocultos (solo `monolith-inertia`)

Antes de la línea de cierre, un bloque por área del PR. GitHub no lo muestra; la consolidación del próximo push lo lee para revisar la coherencia entre capas sin releer el área que no cambió. Compacto: una línea por elemento, sin snippets.

````markdown
<!-- slas-lupa-contracts area=backend
route orders.index GET /orders → Orders/Index props: orders{id,number,total,status}, filters{status}
resource OrderResource: id, number, total(string), status(enum OrderStatus)
-->
<!-- slas-lupa-contracts area=frontend
page Orders/Index reads: orders{id,number,total,status}, filters{status}
helper orders.index() · type Order{id:number,number:string,total:string,status:OrderStatus}
-->
````
