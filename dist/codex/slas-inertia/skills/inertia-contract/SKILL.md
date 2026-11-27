---
name: inertia-contract
description: "Contrato entre capas de un monolito Laravel + Inertia + React — props de Inertia::render ↔ PageProps en TS, shared props de HandleInertiaRequests ↔ tipos compartidos, forma de los paginadores, enums PHP ↔ uniones TS, fechas y decimales, props diferidas, errores de validación, Wayfinder (nunca URLs a mano) y autenticación vía Fortify. Úsala cada vez que un cambio toque a la vez Controller, rutas o enums y el frontend que los consume."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-inertia:inertia-contract — no editar -->

# Contrato Inertia ↔ TypeScript

En un monolito Inertia **no hay API documentada entre backend y frontend**: el contrato son las props que manda el Controller y los tipos que declara la página. TypeScript no ve el PHP, así que si un lado cambia y el otro no, falla en runtime. Esta skill define cómo mantener ambos lados sincronizados.

No repite la API de los paquetes: para Inertia usa `inertia-react-development`, para rutas `wayfinder-development`, para autenticación `fortify-development` o `developing-with-fortify` (según la versión de Boost) (skills de Boost, generadas para la versión instalada).

> **Regla de oro:** un cambio de contrato (prop, shared prop, ruta, enum, campo de formulario) se hace **en los dos lados en el mismo cambio**.

---

## 1. Props de página

El Controller es la única fuente de las props; la página las declara con un tipo con nombre.

```php
// app/Http/Controllers/ProductController.php
return Inertia::render('admin/products/index', [
    'products' => $this->productService->paginate($filter),
    'filters' => $filter->toArray(),
    'statuses' => ProductStatus::options(),
]);
```

```ts
// resources/js/pages/admin/products/index.tsx
type ProductIndexPageProps = {
  products: Paginated<Product>;
  filters: ProductFilters;
  statuses: SelectOption<ProductStatus>[];
};

export default function ProductIndex({ products, filters, statuses }: ProductIndexPageProps) { /* … */ }
```

- El nombre del componente en `Inertia::render('…')` coincide con la ruta del archivo bajo `resources/js/pages/`.
- **Toda prop enviada está declarada y toda prop declarada se envía.** Ni props fantasma en TS ni props sin tipar.
- Envía **solo lo que la página consume**: arrays explícitos o API Resources, nunca un modelo completo con atributos ocultos o relaciones innecesarias (riesgo de fuga de datos y payload inflado).
- Las claves llegan tal como las serializa el backend (normalmente `snake_case`). El tipo TS usa las mismas claves; no conviertas a `camelCase` a mano en cada página.
- Tipos de dominio en `types/{module}.ts`; el `PageProps` de cada página compone esos tipos, no los redefine inline.
- Para leer shared props dentro de componentes, `usePage<…>()` tipado (ver §2).

## 2. Shared props

Lo que `HandleInertiaRequests::share()` expone en todas las páginas (`auth`, `flash`, `name`, `sidebarOpen`, permisos, traducciones…) tiene **un único tipo compartido** en `types/`.

```php
public function share(Request $request): array
{
    return [
        ...parent::share($request),
        'auth' => ['user' => $request->user()?->only('id', 'name', 'email')],
        'flash' => ['success' => fn () => $request->session()->get('success')],
    ];
}
```

```ts
// resources/js/types/index.ts
export type Auth = { user: AuthUser | null };
export type SharedData = {
  auth: Auth;
  flash: { success: string | null };
  [key: string]: unknown;
};
```

- Añadir, quitar o renombrar una shared prop = actualizar `SharedData` en el mismo cambio. Registra el tipo con el mecanismo de la versión instalada (genérico de `usePage` o augmentation del módulo de Inertia; ver `inertia-react-development`).
- Consumir una shared prop no declarada en el tipo es un bug de contrato.
- Shared props costosas como closure (`fn () => …`) para que se evalúen solo cuando se usan.
- El usuario autenticado se comparte con los campos mínimos (`only(...)`), nunca el modelo entero.
- Permisos para la UI: el backend comparte flags o la lista de permisos ya resueltos; el frontend solo los lee. **La UI oculta, el backend autoriza** (policy, gate o `authorize` en el FormRequest).

## 3. Paginadores

El tipo TS debe reflejar **exactamente** lo que serializa el backend. Hay dos formas habituales; el proyecto elige una y define el genérico **una sola vez** en `types/`.

| Backend devuelve | Forma JSON | Tipo TS |
|---|---|---|
| `LengthAwarePaginator` directo (`->paginate()`) | `{ data, current_page, last_page, per_page, total, from, to, links, …_url }` | `Paginated<T>` plano |
| `ResourceCollection` paginada (`ProductResource::collection($paginator)`) | `{ data, links: { first, last, prev, next }, meta: { current_page, last_page, per_page, total, links, … } }` | `PaginatedResource<T>` con `meta` |

```ts
export type PaginationLink = { url: string | null; label: string; active: boolean };

export type Paginated<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
  links: PaginationLink[];
};
```

- Un listado paginado **nunca** se tipa como `T[]`.
- `simplePaginate()` y `cursorPaginate()` tienen otra forma (sin `total`/`last_page`): tipo propio si se usan.
- `->withQueryString()` en el backend para conservar filtros al cambiar de página.
- **El backend controla el tamaño de página**: el frontend solo envía `page` (y filtros), nunca `per_page`, salvo que el `project-profile` declare lo contrario.
- Al aplicar un filtro, la página vuelve a 1.

## 4. Enums PHP ↔ uniones TS

Cada backed enum que cruza al frontend tiene su unión literal en TS con **los mismos valores**.

```php
enum ProductStatus: string
{
    case Draft = 'draft';
    case Published = 'published';
    case Archived = 'archived';
}
```

```ts
export type ProductStatus = 'draft' | 'published' | 'archived';

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  draft: 'Borrador',
  published: 'Publicado',
  archived: 'Archivado',
};
```

- Añadir o quitar un `case` = actualizar la unión y sus `Record` en el mismo cambio (`Record<Union, …>` hace que TS marque los mapas incompletos).
- El modelo castea el atributo al enum; la comparación en PHP es contra el enum, nunca contra strings.
- Si el backend envía las etiquetas (p. ej. `ProductStatus::options()` → `{ value, label }[]`), el frontend no las duplica.
- Nunca `string` suelto para un estado.

## 5. Tipos escalares que suelen romperse

| Backend | Llega como | Tipo TS |
|---|---|---|
| Columna nullable | `null` | `T \| null` (no `T?`) |
| `datetime` / `date` (cast) | string ISO 8601 | `string` (formatea en la vista) |
| `decimal:2`, montos | **string** | `string`; no se opera con `Number`/`parseFloat`. El cálculo vive en el backend |
| `boolean` (cast) | `true`/`false` | `boolean` (sin cast llega `0`/`1`: castea en el modelo) |
| `json`/`array` (cast) | objeto o array | tipo con forma explícita, no `Record<string, unknown>` |
| id | `number` (o string si es UUID/ULID) | el que corresponda, consistente en todo el proyecto |

- `?` (opcional) se reserva para props que pueden **no enviarse**: diferidas, opcionales o parciales (§6).

## 6. Props diferidas, opcionales y recargas parciales

- Una prop con `Inertia::defer()` no existe en el primer render: tipo opcional (`prop?: T`) y la página muestra skeleton o estado vacío mientras llega.
- Props que solo se cargan bajo demanda: `Inertia::optional()` (**`Inertia::lazy()` no existe en Inertia v3**). Mismo tipado opcional.
- En recargas parciales (`only`/`except`), los nombres pedidos deben existir como claves en `Inertia::render`.
- API concreta de cada mecanismo: `inertia-react-development`.

## 7. Formularios y validación

- Las claves del tipo del formulario (`ProductFormData`) coinciden con los nombres de campo de las `rules()` del FormRequest.
- Los errores de validación llegan por Inertia con esas mismas claves y se muestran junto a su campo. No se reinventan mensajes en el frontend.
- Arrays anidados (`items.0.name`): mismas claves con notación de punto en ambos lados.
- Archivos: el formulario se envía como multipart con la API de la versión instalada; el FormRequest valida tipo y tamaño.
- Las reglas de negocio se validan en el backend (FormRequest o Service). El frontend solo hace validación de UX.

## 8. Rutas: Wayfinder

- **Nunca hardcodees URLs** (`'/products'`, `` `/products/${id}` ``) en `<Link>`, `<Form>`, `useForm`, `router.*` ni `fetch`. Importa los helpers generados:
  - `@/actions/…` → métodos de controller (`ProductController.update(product)`).
  - `@/routes/…` → rutas con nombre (`products.index()`).
- Nada de helper global `route()` ni Ziggy.
- **Después de añadir, renombrar o cambiar rutas, parámetros o métodos de controller**, regenera: `php artisan wayfinder:generate` (aunque el plugin de Vite lo haga en desarrollo, regenera antes de `types:check` y de entregar).
- Los archivos generados (`actions/`, `routes/`, `wayfinder/`) **no se editan a mano**.
- Un error de tipos en un import de `@/actions` o `@/routes` suele significar rutas sin regenerar o un parámetro cambiado: regenera antes de tocar el frontend.
- Sintaxis y opciones: `wayfinder-development`.

## 9. Autenticación: Fortify

- Login, registro, logout, reset y confirmación de contraseña, verificación de email, 2FA y passkeys **pasan por Fortify**. No crees controllers, rutas ni lógica de autenticación propios.
- La personalización va en `app/Actions/Fortify/*` (crear usuario, resetear contraseña…), `FortifyServiceProvider` (vistas con `Inertia::render`, rate limiting) y `config/fortify.php` (features activas).
- Las páginas de auth reciben sus props desde las vistas registradas en `FortifyServiceProvider`; las acciones de los formularios usan los helpers de Wayfinder de las rutas de Fortify.
- Detalle por funcionalidad: `fortify-development` o `developing-with-fortify` (según la versión de Boost).

---

## Checklist del contrato

- [ ] Cada `Inertia::render` tiene un `PageProps` con nombre; props enviadas = props declaradas.
- [ ] Solo se envían los campos que la página consume (arrays explícitos o Resources).
- [ ] Shared props declaradas en el tipo compartido; usuario compartido con campos mínimos.
- [ ] Paginadores tipados con el genérico del proyecto según su forma real; el frontend no envía `per_page`.
- [ ] Enums PHP y uniones TS con los mismos valores; mapas `Record<Union, …>` completos.
- [ ] Nullables como `T | null`; decimales como `string`; fechas como `string`.
- [ ] Props diferidas u opcionales tipadas como opcionales y con skeleton o estado vacío.
- [ ] Claves del formulario = campos del FormRequest; errores del backend por campo.
- [ ] Cero URLs a mano; `wayfinder:generate` ejecutado tras cambiar rutas o controllers.
- [ ] Autenticación solo vía Fortify.
