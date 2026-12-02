---
name: rn-architecture
description: "Arquitectura de features en apps Expo + React Native + expo-router. Define las capas api → service → hook → screen, el cliente HTTP único, la navegación con route groups por rol y guards, los contextos globales y las convenciones de carpetas. Úsala al crear o refactorizar cualquier feature, pantalla, hook o service móvil."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-mobile:rn-architecture — no editar -->

# Arquitectura de features en React Native + Expo

Aplica este patrón en **toda feature** que crees o refactorices. La estructura real del proyecto, sus nombres de carpeta y su **módulo de referencia** canónico están en el `project-profile`: ábrelo e imítalo antes que los ejemplos genéricos de esta skill.

> Es React Native, no React web: no hay DOM, ni CSS, ni React Router. Si un patrón web no tiene equivalente nativo, no lo inventes.

El contrato con el backend (sobre de respuesta, versiones de la API, errores 422, paginación, query params) vive en **`slas-mobile-api-consumer`**. Esta skill dice **dónde** va cada cosa; `slas-mobile-api-consumer` dice **qué forma** tiene lo que viaja.

---

## 1. Estructura de carpetas

Estructura plana por tipo en la raíz (sin `src/`), con alias `@/*` a la raíz en `tsconfig.json`. Si el proyecto usa otra, la declara su `project-profile`.

```
app/                         ← SOLO rutas y layouts (expo-router)
├── _layout.tsx              ← providers globales + Stack raíz
├── index.tsx                ← redirección inicial según sesión y rol
├── (auth)/                  ← grupo público
└── (<rol>)/                 ← un grupo por rol, cada uno con su guard
    ├── _layout.tsx          ← guard + Stack / Tabs
    └── {Screen}.tsx         ← pantalla = orquestador puro

components/
├── {Feature}/               ← componentes de la feature
├── ui/                      ← primitivos sin dominio (botón, campo, card, diálogo)
└── forms/                   ← layout de formulario (opcional)

hooks/use{Feature}.ts        ← estado + handlers de la feature
services/{Feature}Service.ts ← llamadas HTTP puras
interfaces/I{Entidad}.ts     ← tipos wire + tipos de formulario (o types/)
api/                         ← instancia única del cliente HTTP
config/env.ts                ← único acceso a process.env
constants/                   ← tema, tokens, constantes de dominio
context/                     ← providers globales
utils/                       ← funciones puras compartidas
```

**Reglas de ubicación**

- Todo lo que está en `app/` es una ruta. Un componente auxiliar va a `components/{Feature}/`, un helper a `utils/`.
- Un archivo por pantalla; nada de sub-componentes definidos dentro del archivo de ruta.
- Imports internos siempre con el alias `@/`.
- Dependencias en un solo sentido: `components/ui` → `components/forms` → `components/{Feature}` → `app/`. Un primitivo de `ui/` no conoce dominio, ni services, ni contextos de negocio.

---

## 2. Las capas

```
api/ (cliente único)  →  services/{Feature}Service  →  hooks/use{Feature}  →  app/(grupo)/{Screen}
```

| Capa | Responsabilidad | Prohibido |
|---|---|---|
| Cliente HTTP | Una instancia con `baseURL` desde `config/env.ts` e interceptor que inyecta el token | Duplicarla; poner el header a mano |
| Types | Tipo wire, tipo form y la función pura de mapeo | Tipos de dominio inline en pantallas o componentes |
| Service | Una función por endpoint; desenvuelve el sobre; devuelve dominio tipado | Estado de React, `Alert`, navegación, mapeo wire → form |
| Hook | Estado, handlers, mapeo wire ↔ form, `loading` / `refreshing` / `error`, 422 por campo | JSX, llamar al cliente HTTP directo |
| Pantalla | Obtiene la API del hook y compone componentes | `useState` de datos, imports de services o del cliente |

### 2.1 Cliente HTTP único (no lo dupliques)

Existe **una** instancia del cliente (normalmente Axios) en `api/`. Su interceptor lee el token del almacenamiento y lo pone como `Authorization: Bearer`. Todo service la importa.

```ts
import api from "@/api/api";
// El header Authorization ya viene puesto por el interceptor.
```

- Nunca otro `axios.create()`: saldría sin token, sin `baseURL` y sin los interceptores de error.
- Nunca leas el token a mano para armar un header.
- `baseURL` sale de `config/env.ts`, el **único** archivo que lee `process.env` (Expo inlinea `EXPO_PUBLIC_*` en build: acceso estático y reinicio de Metro al cambiarlas).
- `EXPO_PUBLIC_*` no es un almacén de secretos: queda en el bundle.

### 2.2 Types: wire y form por separado

```ts
// interfaces/IProduct.ts
export interface ProductWire {          // como responde el backend
  id: number;
  name: string;
  description: string | null;
  price: string;                        // decimales del backend como string
}

export interface ProductForm {          // plano, sin null
  name: string;
  description: string;
  price: string;
}

export function mapProductToForm(product: ProductWire): ProductForm {
  return {
    name: product.name,
    description: product.description ?? "",
    price: product.price,
  };
}
```

La función de mapeo es pura y vive junto a los tipos (o en `utils/{feature}Mapper.ts`). La llama el **hook**, nunca el service.

### 2.3 Service: transporte puro

```ts
// services/ProductService.ts
import api from "@/api/api";
import type { ApiResponse } from "@/interfaces/IApi";
import type { ProductWire, ProductForm } from "@/interfaces/IProduct";

const BASE = "/v2/products";

export async function getProduct(id: number): Promise<ProductWire> {
  const response = await api.get<ApiResponse<ProductWire>>(`${BASE}/${id}`);
  return response.data.data;            // el hook nunca ve el sobre
}

export async function updateProduct(id: number, form: ProductForm): Promise<void> {
  await api.put(`${BASE}/${id}`, form);
}
```

- La URL base en una constante `BASE`: cambiar de versión es una línea.
- Query params opcionales limpiados antes de enviarlos, con el helper compartido del proyecto.
- Forma del sobre, listados paginados y uploads: `slas-mobile-api-consumer` y [references/data-layer.md](references/data-layer.md).

### 2.4 Hook: el container de la feature

El hook posee todo el estado y los handlers. La pantalla no tiene ni un `useState` de datos. Expón un **tipo nombrado** del contrato (`{Feature}Api`).

Reglas:

- **422 → mapa por campo** con un accesor `getErrorMessage(field)`. Nunca un diálogo genérico para errores de validación.
- **`loading` ≠ `refreshing`.** Uno pinta la carga o bloquea; el otro alimenta el `RefreshControl`.
- **Cleanup obligatorio** en efectos con red o listeners: `mountedRef`, `AbortController` o `subscription.remove()`. En móvil la pantalla se desmonta con la petición en vuelo.
- **Guarda contra doble envío**: `if (saving) return` y botón deshabilitado.
- **Estado dependiente se resetea en el mismo setter** (país → estado → ciudad), no con un `useEffect` reactivo.
- **Estado derivado se calcula**, nunca se duplica en `useState` + `useEffect`.
- **Mutación que afecta a otras pantallas** → mecanismo de invalidación global del proyecto (sección 4).

Ejemplo completo de hook de carga + guardado, provider para formularios repartidos en varias rutas y uploads: [references/data-layer.md](references/data-layer.md).

### 2.5 Pantalla: orquestador puro

```tsx
// app/(admin)/products/[id].tsx
import { useLocalSearchParams } from "expo-router";

import { ProductFormView } from "@/components/Products/ProductFormView";
import { useProductForm } from "@/hooks/useProductForm";

export default function ProductEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useProductForm(Number(id));

  return <ProductFormView api={api} />;
}
```

- `export default` (lo exige expo-router); en `components/` named exports.
- Sin estilos ni `ScrollView` propios si existe un envoltorio de pantalla del proyecto (pantalla, formulario, listado infinito): reutilízalo.
- Si un listado depende de un permiso o feature del plan, el hook se monta **dentro** del gate, para no disparar un 403.

---

## 3. Navegación con expo-router

Resumen; el detalle (layouts, tabs, rutas fuera de la barra, navegación tipada, modales) está en [references/expo-router.md](references/expo-router.md). Léelo al crear un grupo, un layout o una ruta nueva.

### 3.1 Route groups como sandbox de rol

Un grupo por rol: `(auth)` público y `(<rol>)` para cada tipo de usuario. La redirección de `app/index.tsx` **no protege nada por sí sola**: cada `_layout.tsx` re-verifica sesión y rol.

```tsx
// app/(admin)/_layout.tsx
export default function AdminLayout() {
  const { isAuthenticated, isAuthReady, user } = useAuth();

  if (!isAuthReady) return null;                 // nunca Login: evita el flash
  if (!isAuthenticated || user?.role !== "admin") {
    return <Redirect href="/(auth)/Login" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
```

Al crear un grupo nuevo, **replica este guard**. Los nombres reales de los grupos y el campo de rol están en el `project-profile`.

### 3.2 Reglas rápidas

- `typedRoutes` activo: rutas validadas en compilación. Helpers de rutas por feature (`utils/{feature}Routes.ts`) en lugar de strings armados a mano.
- `router.replace` tras login y logout (no dejar Login en el stack); `router.push` para avanzar; `router.back` / `router.dismissTo` para volver.
- Los params de `useLocalSearchParams` **siempre son string**: conviértelos y valida.
- Navegación entre pantallas = rutas de expo-router, nunca un compound component de UI.
- Nunca `window.location`, `<a>`, `useNavigate` ni `navigation.navigate("string")`.

---

## 4. Contextos globales

Orden típico en `app/_layout.tsx`: `AuthProvider > (contextos de la app) > ThemeProvider > Stack`. Los nombres reales y lo que exponen están en el `project-profile`.

| Context | Expone (mínimo) | Notas |
|---|---|---|
| Auth | `user`, `token`, `login`, `logout`, `isAuthenticated`, `isAuthReady` | Valida la sesión al montar; solo un 401 cierra la sesión (sin red se conserva el usuario guardado) |
| Invalidación | `refreshKey`, `triggerRefresh()` | Puede vivir en el Auth context. `refreshKey` en las dependencias del efecto de carga; `triggerRefresh()` tras una mutación que otras pantallas leen |
| Tema | modo (`light` / `dark`), `toggleTheme` | Si el tema lo controla la app, se lee con el hook del proyecto, no con `useColorScheme` de `react-native` |

- **`isAuthReady`** distingue "sin sesión" de "verificando": renderiza `null` hasta que sea `true`.
- **Sin Redux ni store global nuevo** salvo que el `project-profile` diga otra cosa: estado de feature = hook; estado global = Context.
- El `value` de todo provider se memoiza; un hook de acceso lanza un error claro fuera del provider.
- Un contexto de feature (p. ej. un formulario repartido en varias rutas) **no es un store**: solo sostiene una instancia del hook (ver [references/data-layer.md](references/data-layer.md)).

---

## 5. Feedback al usuario

- Diálogos y avisos con los **componentes propios** del proyecto (confirmación, aviso inline, aviso flotante), no `Alert.alert`: el diálogo nativo ignora el tema y el modo oscuro.
- El estado de una confirmación (objetivo, mensaje, `deleting`) vive en el hook, no en la pantalla. Si el proyecto tiene un hook genérico de borrado confirmado, úsalo.
- Cerrar un `Modal` y navegar (o abrir otro `Modal`) se hace en **dos pasos**: ver `rn-best-practices` (Fabric en Android).

---

## 6. Workflow al implementar una feature

1. **Alcance** — entidad, endpoints de la versión vigente, rol, operaciones.
2. **Types** — wire, form y mapeo.
3. **Service** — una función por endpoint, sobre desenvuelto.
4. **Hook** — estado, handlers, mapeo, 422, cleanup.
5. **Componentes** — patrón con `rn-composition`, tokens con `ux-ui-mobile`.
6. **Pantalla** — orquestador puro.
7. **Ruta** — registro en el layout del grupo correcto (ver [references/expo-router.md](references/expo-router.md)).
8. **Verificar** — comandos del `project-profile` (tipos y lint como mínimo).

---

## 7. Checklist

**Capas**
- [ ] Service solo transporte: sin estado, sin `Alert`, sin navegación, sin mapeo wire → form
- [ ] El service desenvuelve el sobre; el hook nunca ve `.data.data`
- [ ] El hook contiene todo el estado y los handlers, con un tipo nombrado de contrato
- [ ] La pantalla solo orquesta: sin `useState` de datos, sin imports de services ni del cliente HTTP
- [ ] Componentes auxiliares en `components/{Feature}/`, nada en `app/` salvo rutas y layouts
- [ ] Primitivos de `components/ui/` sin dominio ni services

**Cliente y configuración**
- [ ] Se usa la instancia única del cliente HTTP; ningún `axios.create()` nuevo
- [ ] `process.env` solo en `config/env.ts`; ningún secreto en `EXPO_PUBLIC_*`
- [ ] Contrato (sobre, versión, 422, paginación) según `slas-mobile-api-consumer`

**Navegación**
- [ ] Grupo nuevo con guard de rol y `isAuthReady` replicado en su `_layout.tsx`
- [ ] Rutas tipadas; `replace` tras login/logout; params convertidos desde string
- [ ] Pantalla registrada en el layout correcto (tab, stack o grupo)

**Estado y efectos**
- [ ] `loading`, `refreshing` y `error` separados y consumidos por la pantalla
- [ ] Efectos con red o listeners con cleanup
- [ ] Doble envío bloqueado mientras se guarda
- [ ] `refreshKey` en las dependencias si otra pantalla puede invalidar los datos; `triggerRefresh()` tras mutaciones compartidas

**Verificación**
- [ ] Tipos y lint limpios con los comandos del `project-profile`

---

## Tarea

<argumentos>
