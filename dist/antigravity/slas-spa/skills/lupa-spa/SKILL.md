---
name: lupa-spa
description: "Pack de review específico de una SPA React + TypeScript + Vite que consume una API REST externa. Audita capa de datos (Service → Hook → Component), contrato con la API versionada, routing y auth, manejo del token, SEO de páginas públicas y migración legacy → vigente. Complementa a lupa-react (composición, renderizado, tipado general). Lo usa LUPA al revisar un diff de SPA."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-spa:lupa-spa — no editar -->

# Review de SPA React + API REST

Cubre solo lo **específico de una SPA que consume una API externa**. Lo genérico de React (composición, renderizado, hooks, tipado, accesibilidad, redundancia, nombres) lo revisa `lupa-react`; no lo repitas aquí. El formato del reporte lo define `slas-review-report`.

Fuentes de autoridad para un hallazgo: `spa-architecture`, `slas-spa-api-consumer`, `seo-react-spa`, el `project-profile` y `.claude/rules/business/`. Un bloqueante debe poder citar una de ellas.

Antes de revisar, lee del `project-profile`: rutas reales (cliente HTTP, services, hooks, interfaces, primitivos), versión vigente de la API, generación legacy de UI y de feedback (si existe), almacenamiento de sesión y estructuras que **no** existen en el proyecto (para no inventar hallazgos).

**Regla de alcance:** solo cuenta lo que el diff introduce o modifica. Lo legacy que el diff no toca es deuda: va a notas, nunca bloquea.

---

## 0. Prioridad — bloqueantes de producción

Revisa esto primero. Todo hallazgo aquí va arriba del reporte.

| # | Bloqueante | Sección |
|---|---|---|
| S1 | **Llamada HTTP fuera de un service**: `fetch`/`axios` directo en un hook, componente, contexto o utilidad, o una segunda instancia del cliente HTTP. | §1 |
| S2 | **Componente o página que importa el cliente HTTP o un service** en vez de consumir su hook. | §1 |
| S3 | **Mezcla de versiones de la API en un módulo**, o código nuevo contra la versión legacy teniendo equivalente vigente. | §2 |
| S4 | **Respuesta sin tipar**: `any`, `Record<string, unknown>`, `as` forzado sobre la respuesta, o tipo de dominio/respuesta declarado inline fuera de la carpeta de interfaces. | §2 |
| S5 | **Token o secreto mal manejado**: token leído del almacenamiento fuera del módulo de sesión o del interceptor, token/credenciales en logs o en la URL, sesión no limpiada en logout/401, o secreto en una variable pública del bundler (`VITE_*`). | §3 |
| S6 | **Hook sin estados de carga y error**, error tragado (`catch {}` vacío o solo `console`), o vista que ignora `loading`/`error`/vacío. | §1 |
| S7 | **Paginación rota**: total desde `data.length`, `page` sin resetear al filtrar. | §2 |
| S8 | **Efecto de lectura sin cancelación** o con dependencias inestables que provocan bucle de peticiones. | §1 |
| S9 | **Ruta protegida sin guard**, guard que no espera la hidratación de la sesión, o acción sensible visible sin gating (además de autorizada en el backend). | §3 |
| S10 | **Página pública nueva sin meta/canonical**, o ruta privada/de auth nueva sin `noindex` y sin `Disallow` en robots. | §4 |
| S11 | **Artefacto legacy huérfano** tras migrar un módulo a la versión vigente, o patrón legacy de UI/feedback en código nuevo cuando el profile declara su reemplazo. | §5 |
| S12 | **Configuración raíz relajada**: `strict` desactivado, regla de lint apagada sin justificar, dependencia con rango abierto, cambio de `vite.config` que afecta al build sin explicar. | §6 |

Las búsquedas para orientarte están en [references/verificaciones.md](references/verificaciones.md). Léelo al empezar la revisión: da pistas, no veredictos. Todo hit se confirma leyendo el diff.

---

## 1. Capa de datos (Service → Hook → Component)

**Bloqueantes**

- Componente, página o contexto que importa el cliente HTTP o un `*Service` (S2).
- `fetch`/`axios` fuera de los services, u otra instancia del cliente (S1).
- Service con estado de React, notificaciones, navegación o mapeo wire → form.
- Service que no desenvuelve el sobre, y el desempaquetado aparece repetido en hooks.
- Query params enviados sin limpiar (`null`/`""` llegan como filtro activo).
- URL de endpoint repetida en el archivo en vez de una constante `BASE`.
- Lógica CRUD en la página en vez de en el hook.
- Hook que no expone `loading`/`error`, o vista que los ignora; error tragado; mensaje de error inventado cuando el backend envía uno (S6).
- Errores 422 mostrados como toast genérico en vez de junto a su campo.
- Formulario sin bloqueo de doble submit (`isSaving`).
- Efecto de lectura sin `AbortController` o con query recreada en cada render (S8).
- Regla de negocio que el backend ya valida, reimplementada en el cliente.
- Mutación que afecta a otro módulo sin usar el mecanismo de refresco del proyecto, o vista que debe reaccionar y no lo escucha.

**Sugerencias**

- Filtro de texto sin debounce.
- `per_page` literal repetido en vez de parámetro del hook.
- Dos hooks con el mismo ciclo de lista paginada: extraer un hook genérico.
- Peculiaridad del contrato resuelta sin comentario del porqué.

---

## 2. Contrato con la API

Nada valida este contrato en compilación. Audítalo contra la fuente (spec, Resource del backend, respuesta real). Si no hay fuente, el hallazgo es **presunto** y se dice qué falta para confirmarlo.

**Bloqueantes**

- Interfaz que no coincide con el Resource o el spec (cita la fuente).
- Respuesta consumida sin tipo o con `any`/`as` forzado (S4).
- Acceso anidado sin proteger cuando el backend puede omitir el campo (`meta.total` sin `?.`).
- Mezcla de versiones en un mismo módulo o flujo (S3).
- Decimal enviado como string operado con `Number`/`parseFloat` para calcular.
- Payload de escritura sin tipar o con campos que el backend no acepta.
- Wire type usado como form type (nullables en el formulario, o mapeo en el componente).
- Total desde `data.length`; filtro que no resetea `page` (S7).
- Ruta relativa de imagen del backend usada como URL absoluta sin componerla con la base pública.

**Sugerencias**

- Enum del backend tipado como `string` en vez de unión literal.
- Tipos de dominio y de envoltura en el mismo archivo (convención: `I{Entidad}.ts` + `I{Entidad}Response.ts`).
- Sobre genérico de la versión vigente redeclarado en vez de reutilizar el tipo común.

---

## 3. Routing, auth y sesión

**Bloqueantes**

- Ruta del panel fuera del guard, o guard que redirige a login antes de que la sesión esté hidratada (parpadeo y expulsión falsa) (S9).
- Token leído o escrito fuera del módulo de sesión/interceptor; header `Authorization` armado a mano (S5).
- Token, credenciales o datos personales en `console`, en query string o en el DOM (S5).
- Logout o 401 que no limpian token, usuario y datos cacheados (S5).
- Secreto o clave privada en `VITE_*` o en el código (S5).
- `dangerouslySetInnerHTML` con HTML no sanitizado (con token en `localStorage`, un XSS roba la sesión).
- Acción destructiva o de creación sin gating de rol/plan en la UI; contenido sensible protegido solo en el cliente.
- Navegación interna con `window.location` o `<a href>` (recarga la SPA y pierde estado).

**Sugerencias**

- Página pesada del panel sin `lazy` + `Suspense`.
- Sin ruta 404.
- Lógica por rol repartida en condicionales de la página en vez de un guard o selector de vista.
- Acción irreversible sin confirmación.

---

## 4. SEO de páginas públicas

Solo si el diff toca páginas públicas, rutas, `index.html`, `robots.txt` o el sitemap. Detalle en `seo-react-spa`.

**Bloqueantes**

- Página pública nueva sin componente de meta (`title`, `description`, canonical) (S10).
- Dominio hardcodeado en vez de la configuración de SEO.
- Ruta privada o de auth nueva sin `Disallow` en robots ni `noindex` (S10).
- Ruta pública nueva bloqueada por robots o ausente del sitemap estático.
- SEO de una página concreta metido en `index.html`.

**Sugerencias**

- Página pública sin JSON-LD, o detalle sin `BreadcrumbList`.
- `title` > 60 caracteres o `description` duplicada.
- Imagen OG relativa o detrás de autenticación.
- Requisito de "imagen propia al compartir" resuelto solo con react-helmet-async (no funciona para crawlers sociales): señalar la solución del lado servidor.

---

## 5. Migración legacy → vigente

Aplica si el profile declara dos generaciones (API, UI o feedback).

- Código **nuevo** con patrón legacy (endpoint legacy con equivalente vigente, componente de UI o utilidad de feedback que el profile marca como reemplazada): bloqueante (S11).
- Si el diff migra un módulo, rastrea los imports de sus artefactos legacy (service, hook, interfaces, componentes). Sin dependientes → deben eliminarse en el mismo PR (S11). Con dependientes → se listan como pendientes nombrando quién los retiene.
- Migración parcial de un módulo (unas funciones en vigente y otras en legacy): bloqueante por S3.
- Archivos legacy no tocados: inventario informativo en el reporte, nunca bloquean.

---

## 6. Build, entorno y configuración raíz

- `tsconfig*.json` con `strict`, `strictNullChecks` o `noImplicitAny` relajados, o `skipLibCheck` agregado para tapar errores (S12).
- Regla de ESLint desactivada (global o en línea) sin justificación en el PR (S12).
- Dependencia nueva con rango abierto (`*`, `latest`, `>=`), o librería de UI/estado nueva sin aprobación (S12).
- Cambio en `vite.config.*` que afecta al build, alias o proxy sin explicarlo (S12).
- Variable de entorno nueva sin agregar al `.env.example`. Sugerencia.
- `console.log` de depuración en el diff. Sugerencia (`console.error` en un `catch` que además expone el error es aceptable).

---

## Resumen rápido

```
[ ] S1  Ninguna llamada HTTP fuera de services; una sola instancia del cliente
[ ] S2  Ningún componente/página importa cliente HTTP ni services
[ ] S3  Una versión de API por módulo; código nuevo en la vigente
[ ] S4  Respuestas y payloads tipados en la carpeta de interfaces; cero any
[ ] S5  Token solo en el módulo de sesión/interceptor; sin secretos ni tokens en logs
[ ] S6  Hooks con loading/error; vistas con cargando, error y vacío; nada tragado
[ ] S7  meta.total como total; page a 1 al filtrar
[ ] S8  Lecturas cancelables; sin bucles de petición
[ ] S9  Rutas protegidas con guard que espera la hidratación; gating en acciones sensibles
[ ] S10 Páginas públicas con meta/canonical; privadas con noindex y Disallow
[ ] S11 Sin patrones legacy nuevos; huérfanos eliminados al migrar
[ ] S12 Config raíz intacta o justificada
```
