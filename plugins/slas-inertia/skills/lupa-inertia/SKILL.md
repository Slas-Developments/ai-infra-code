---
name: lupa-inertia
description: Pack de review específico de monolitos Laravel + Inertia + React. Bloqueantes I1–I7 (contrato de props roto, rutas sin regenerar Wayfinder, URLs a mano, shared props sin tipar, autenticación fuera de Fortify, APIs eliminadas de Inertia, fuga de datos en props) y la verificación de coherencia entre capas. Lo usa LUPA junto con lupa-laravel y lupa-react.
argument-hint: "rama, PR o rutas a revisar"
---

# LUPA — review monolito Inertia

Complementa a **`slas-react:lupa-react`** (bloqueantes F1–F8 y React genérico) y a **`slas-laravel:lupa-laravel`** (backend). Aquí solo va lo que existe porque backend y frontend viven en el mismo repo y se hablan por Inertia. El formato del reporte lo define `slas-core:review-report`.

Severidades: 🔴 **bloqueante** (no se mergea) · 🟡 **sugerencia**.

**Fuente de autoridad:** `slas-inertia:inertia-contract`, `slas-inertia:frontend-architecture`, las skills de Boost `inertia-react-development`, `wayfinder-development` y `fortify-development` o `developing-with-fortify` (según la versión de Boost), el `project-profile` y las rules. Un 🔴 debe poder citar una de ellas.

## Antes de empezar

1. Lee el `project-profile`: versión instalada de Inertia, Wayfinder y Fortify, estructura real, desviaciones. Las APIs "eliminadas" de §0 dependen de la versión: verifícala en `composer.json` / `package.json`.
2. Audita solo lo que el diff introduce o modifica; aplica la migración gradual de `frontend-architecture`.
3. Este pack **cruza capas**: cada hallazgo indica el archivo PHP y el archivo TS implicados.

---

## 0. Prioridad — bloqueantes de producción

| # | Bloqueante | Detalle |
|---|---|---|
| I1 | **Contrato de props roto**: el `PageProps` declara una prop que el Controller no envía, falta una que sí envía y se consume, o el tipo no coincide (paginador tipado como `T[]`, nullable sin `\| null`, decimal como `number`). | §1 |
| I2 | **Rutas sin regenerar Wayfinder**: el diff añade, renombra o cambia rutas, parámetros o métodos de controller y los helpers generados no se actualizaron (imports rotos o desfasados), o se editaron a mano archivos generados (`actions/`, `routes/`, `wayfinder/`). | §5 |
| I3 | **URL a mano** en `<Link>`, `<Form>`, `useForm`, `router.*` o `fetch`, o uso del helper global `route()` / Ziggy, en vez de los helpers de Wayfinder. | §5 |
| I4 | **Shared prop sin tipar**: se consume una prop compartida que no está en el tipo compartido, o se añadió o cambió en `HandleInertiaRequests::share()` sin actualizar el tipo. | §2 |
| I5 | **Autenticación fuera de Fortify**: controllers, rutas o lógica propios de login, registro, reset, verificación, 2FA o passkeys, en vez de `app/Actions/Fortify`, `FortifyServiceProvider` y `config/fortify.php`. | §6 |
| I6 | **API eliminada o renombrada de Inertia** en la versión instalada. En v3: importar `axios` (usa el cliente incorporado o `useHttp`), `Inertia::lazy()` (usa `Inertia::optional()`), `router.cancel()` (ahora `router.cancelAll()`), eventos `invalid`/`exception` (ahora `httpException`/`networkError`), configuración del namespace `future`. | §7 |
| I7 | **Fuga de datos en props**: el Controller o `share()` envía un modelo completo, atributos sensibles (hashes, tokens, secretos de 2FA, datos personales que la página no usa) o relaciones innecesarias. | §1, §2 |

---

## 1. Contrato de página

- 🔴 I1 en cualquiera de sus formas.
- 🔴 I7.
- 🔴 ¿El nombre en `Inertia::render('…')` no corresponde a un archivo existente bajo `resources/js/pages/`?
- 🔴 ¿`PageProps` sin tipar, tipadas como `any` o como `Record<string, unknown>`?
- 🟡 ¿El tipo de una prop se define inline en la página en vez de componer los tipos de `types/{module}.ts`?
- 🟡 ¿Se convierten claves `snake_case` a `camelCase` a mano en la página en vez de tipar lo que llega?
- 🟡 ¿Prop diferida (`Inertia::defer()`) u opcional tipada como obligatoria, o renderizada sin skeleton ni estado vacío?
- 🟡 ¿Recarga parcial (`only`/`except`) que pide una clave que el Controller no define?

## 2. Shared props

- 🔴 I4, I7.
- 🔴 ¿Se comparte el usuario autenticado completo en vez de los campos mínimos?
- 🟡 ¿Una shared prop costosa se evalúa en cada request en vez de ir como closure?
- 🟡 ¿Algo que solo usa una página se comparte globalmente? Va como prop de esa página.

## 3. Paginación y listados

- 🔴 ¿Listado paginado tipado como array plano, o con un genérico que no coincide con la forma real (paginador directo vs. `ResourceCollection` con `meta`)?
- 🔴 ¿El frontend envía `per_page`? El tamaño lo controla el backend (salvo desviación declarada en el `project-profile`).
- 🟡 ¿Falta `->withQueryString()` y los filtros se pierden al cambiar de página?
- 🟡 ¿Al aplicar un filtro no se vuelve a la página 1?
- 🟡 ¿Se define un segundo genérico de paginación en vez de reutilizar el del proyecto?

## 4. Enums y tipos escalares

- 🔴 ¿Un decimal o monto que llega como string se opera con `Number`/`parseFloat` en el frontend?
- 🟡 ¿Un backed enum de PHP y su unión TS divergen (case añadido o quitado en un solo lado)?
- 🟡 ¿Un estado tipado como `string` suelto, o etiquetas pintadas con strings sueltos en vez de `Record<Union, …>`?
- 🟡 ¿El frontend duplica etiquetas que el backend ya envía?
- 🟡 ¿Columna nueva nullable sin `| null` en el tipo TS?

## 5. Rutas y Wayfinder

- 🔴 I2, I3.
- 🔴 ¿El frontend llama a una ruta o acción que no existe en `routes/`?
- 🟡 ¿Se importa desde `@/routes` cuando el proyecto usa `@/actions` para controllers (o al revés), sin seguir la convención del `project-profile`?
- 🟡 ¿Ruta nueva sin nombre cuando el proyecto navega por rutas con nombre?

## 6. Autenticación y permisos

- 🔴 I5.
- 🔴 ¿Una acción protegida solo se oculta en la UI y el backend no la autoriza (policy, gate, `authorize` en el FormRequest)?
- 🔴 ¿La UI usa un permiso o rol que el backend no registra ni comparte?
- 🟡 ¿Una feature de Fortify se activa o desactiva en `config/fortify.php` sin reflejarlo en las páginas de auth (o al revés)?

## 7. APIs de Inertia

Carga `inertia-react-development` si el diff toca navegación, formularios, props diferidas, prefetch o polling.

- 🔴 I6.
- 🔴 ¿Formulario sin manejar `processing` (doble submit) o sin mostrar `errors` por campo?
- 🟡 ¿Estado manual con `useState` + `router.post` donde la API de formularios de Inertia (`useForm`/`<Form>`) lo resuelve?
- 🟡 ¿`fetch` o cliente HTTP suelto para algo que debía ser una visita Inertia? (Peticiones que no deben navegar: el mecanismo de la versión instalada, con CSRF.)
- 🟡 ¿Layout asignado de una forma distinta al mecanismo de layouts persistentes que usa el proyecto?

## 8. Coherencia entre capas

Para **cada** archivo del diff, comprueba el otro lado del contrato. Es la sección que más bugs encuentra.

| Si el diff cambia… | Verifica en el mismo diff… |
|---|---|
| Un `Inertia::render` (claves o tipos de props) | El `PageProps` de la página y los componentes que reciben esas props |
| `HandleInertiaRequests::share()` | El tipo compartido y los consumidores de esa shared prop |
| `routes/**` o la firma de un método de controller | Helpers de Wayfinder regenerados y todos los imports afectados |
| Un backed enum | La unión TS y sus `Record` de etiquetas o colores |
| `rules()` de un FormRequest | Las claves del tipo del formulario y los campos que muestran errores |
| Una migración (columna nueva, nullable, renombrada) | Cast en el modelo, tipo de dominio TS y lo que envía el Controller |
| Un API Resource o el array que envía el Controller | El tipo de dominio TS |
| Una página o hook que consume una prop nueva | Que el Controller la envía (y su test la verifica) |

- 🔴 Cualquier fila con un lado cambiado y el otro no es **I1, I2 o I4**.
- 🟡 ¿El test Feature del endpoint no comprueba el componente renderizado y las props clave (asserts de Inertia)?

```bash
# Props que envía un controller vs. las que tipa su página
rg -n "Inertia::render\('admin/products/index'" app/
rg -n "type .*PageProps|interface .*PageProps" resources/js/pages/admin/products/

# URLs a mano y helpers prohibidos
rg -n "href=[\"'\`]/|router\.(get|post|put|patch|delete)\([\"'\`]/|route\(" resources/js/ --glob '!**/{actions,routes,wayfinder}/**'

# APIs eliminadas en Inertia v3
rg -n "from ['\"]axios['\"]|router\.cancel\(|Inertia::lazy" resources/js/ app/
```

---

## Resumen rápido antes de aprobar

```
[ ] I1 PageProps = props que envía el Controller, con tipos correctos
[ ] I2 Wayfinder regenerado tras tocar rutas o controllers; generados sin editar
[ ] I3 Cero URLs a mano, sin route() ni Ziggy
[ ] I4 Shared props declaradas en el tipo compartido
[ ] I5 Autenticación solo vía Fortify
[ ] I6 Sin APIs eliminadas de la versión instalada de Inertia
[ ] I7 Sin modelos completos ni datos sensibles en props
[ ] Paginadores con el genérico correcto; el front no envía per_page
[ ] Enums PHP y uniones TS alineados; decimales como string
[ ] Formularios con processing y errores por campo; claves = FormRequest
[ ] Acciones protegidas autorizadas en el backend
[ ] Cada cambio de un lado del contrato tiene su contraparte en el diff
```
