---
name: slas-mobile-api-consumer
description: "Contrato del cliente con una API REST versionada (versión legacy congelada y versión vigente). Cubre cliente HTTP único con interceptores de auth y errores, services tipados, interfaces que reflejan los API Resources del backend, normalización de errores, formas de paginación, cancelación y secretos. Úsala al crear o revisar services, interfaces o cualquier código que hable con la API, en web (SPA) o móvil (React Native)."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-mobile:api-consumer — no editar -->

# Consumo de una API REST versionada

El cliente no comparte proceso con el backend: **nada valida el contrato en compilación**. Si el backend cambia una clave, el cliente falla en runtime (en web, una pantalla rota; en móvil, un crash en el dispositivo). Toda la responsabilidad del contrato vive en dos capas: **interfaces** y **services**.

Esta skill vale igual para web y móvil. Las diferencias de plataforma están marcadas con **Web** / **Móvil**. El lado servidor del contrato lo define `api-contract`.

Las rutas exactas (dónde vive el cliente, la carpeta de interfaces, el nombre del normalizador de errores), la versión vigente y la forma exacta del sobre de cada versión están en el `project-profile`.

---

## 1. Versiones: legacy y vigente

La API convive en dos generaciones (por ejemplo `v1` legacy y `v2` vigente).

| | Legacy (congelada) | Vigente (obligatoria en código nuevo) |
|---|---|---|
| Prefijo | el que declare el profile (a veces sin prefijo) | `v2/...` o el que declare el profile |
| Sobre | ad-hoc por endpoint (payload anidado por entidad) | uniforme, declarado una vez como tipo genérico |
| Errores | manejo ad-hoc | normalizador único |

Reglas:

1. **Código nuevo usa la versión vigente** si existe el endpoint. Si solo existe en legacy, úsalo y anótalo como deuda.
2. **Nunca mezcles versiones en un módulo.** Service, hook e interfaces de un módulo hablan una sola versión: los sobres difieren y mezclar produce accesos a claves que no existen.
3. **No migres llamadas legacy que la tarea no toca.** Son deuda, no un hallazgo.
4. **Migrar un módulo es migrarlo entero**: todas sus funciones del service, sus interfaces y su hook. Después, busca quién importa los artefactos legacy equivalentes; si nadie, se eliminan en el mismo cambio. Si alguien aún los usa, se dejan y se nombra quién los retiene.
5. La versión se declara **una vez** por service, en una constante `BASE`. Cambiar de versión debe ser una línea.

---

## 2. Cliente HTTP único

Hay **una sola instancia** de Axios (o del cliente que use el proyecto) para la API. Otra instancia sale sin token, sin manejo de 401 y sin baseURL correcta.

```ts
import axios, { AxiosError } from "axios";
import { getToken, clearSession } from "./sessionStorage";
import { normalizeApiError } from "./normalizeApiError";

let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler;
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { Accept: "application/json", "Content-Type": "application/json" },
});

api.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      await clearSession();
      onUnauthorized();
    }
    return Promise.reject(normalizeApiError(error));
  },
);
```

- **Interceptor de request**: es el **único** sitio que lee el token y arma `Authorization`. Ningún service ni hook lee el almacenamiento para armar headers.
- **Interceptor de response**: normaliza todo error a `ApiError` (§5) y resuelve el 401 de forma central: limpia la sesión y avisa a la capa de auth mediante un handler registrado. El cliente **no importa el router** ni el contexto de React (evita dependencias circulares y funciona igual en web y móvil).
- `API_BASE_URL` sale de la configuración de entorno. **Web (Vite)**: `import.meta.env.VITE_API_URL`. **Móvil (Expo)**: `process.env.EXPO_PUBLIC_API_URL` o `expo-constants`.
- Un `timeout` explícito: sin él, una petición colgada deja la UI en `loading` para siempre. En móvil sobre red celular es todavía más necesario.
- Si el proyecto usa refresh token, el refresco vive en el interceptor de response, con una sola petición de refresco en vuelo y cola para las que esperan. Nunca en cada hook.

### Almacenamiento de la sesión

El token se lee y escribe en **un solo módulo** (`sessionStorage`, `tokenStorage` o el que declare el profile), usado por el interceptor y por el contexto de auth.

| Plataforma | Preferente | Aceptable con condiciones |
|---|---|---|
| **Web** | Cookie `httpOnly` + `Secure` + `SameSite` emitida por el backend (el token no es legible por JS) | `localStorage`: solo si el backend no soporta cookies. Exige cero `dangerouslySetInnerHTML` sin sanitizar, CSP y limpieza en logout y 401 |
| **Móvil** | `expo-secure-store` / Keychain / Keystore | `AsyncStorage`: no está cifrado; solo si el profile lo justifica |

Con cookie `httpOnly`, el interceptor de request no adjunta header: usa `withCredentials: true` y protección CSRF según el backend.

---

## 3. Interfaces: espejo del API Resource

Las interfaces reflejan **exactamente** lo que devuelve el API Resource del backend, no lo que la UI quisiera recibir.

| Archivo (convención) | Contiene |
|---|---|
| `I{Entidad}.ts` | tipo de dominio (wire), payload de escritura `I{Entidad}Payload`, uniones literales de estados |
| `I{Entidad}Response.ts` | envolturas de la API: sobre de detalle, de listado paginado |
| `IApi.ts` (uno por proyecto) | sobre genérico de la versión vigente, `ApiError`, tipos de paginación |

```ts
export type AppointmentStatus = "pending" | "confirmed" | "cancelled";

export interface IAppointment {
  id: number;
  status: AppointmentStatus;
  scheduled_at: string;
  amount: string;
  doctor: { id: number; name: string } | null;
}

export interface IAppointmentPayload {
  doctor_id: number;
  scheduled_at: string;
  notes?: string;
}
```

Reglas:

- **Nombres de campo tal cual llegan** (normalmente `snake_case`). Si el proyecto convierte a `camelCase`, lo hace en un solo sitio (el cliente o el service), nunca a mano en cada hook.
- **Nullable donde el backend puede omitir o mandar `null`.** Las relaciones cargadas condicionalmente (`whenLoaded`) son opcionales u `| null`.
- **Decimales como `string`** (montos, tasas): no se convierten con `Number`/`parseFloat` para calcular; el cálculo vive en el backend. Formatear para mostrar sí.
- **Fechas como `string` ISO** en el wire; se convierten al mostrarlas.
- **Enums como unión literal**, no `string` suelto.
- **Wire type ≠ form type.** El tipo del formulario es plano y sin `null`; la conversión wire ↔ form vive en el hook (`mapAppointmentToForm`), no en el service ni en el componente.
- **Reutiliza o deriva** (`Pick`, `Omit`, extensión) antes de declarar una interfaz nueva para el mismo endpoint. Pero dos formas parecidas de **fuentes distintas** (dos endpoints que evolucionan por separado) se mantienen separadas.
- **Si no tienes el contrato real** (spec, Resource del backend o respuesta de ejemplo), no lo inventes: márcalo como **presunto** y pide la fuente.

---

## 4. Services: transporte tipado

Un service por recurso. Funciones puras: reciben params tipados, llaman al cliente, **desenvuelven el sobre** y devuelven datos tipados. Sin estado de React, sin notificaciones, sin navegación, sin mapeo wire → form.

```ts
import { api } from "../api/api";
import { cleanParams } from "../utils/cleanParams";
import type { ApiEnvelope, Paginated } from "../Interfaces/IApi";
import type { IAppointment, IAppointmentPayload } from "../Interfaces/IAppointment";
import type { AppointmentFilters } from "../Interfaces/IAppointmentResponse";

const BASE = "v2/appointments";

export const listAppointments = async (filters: AppointmentFilters, signal?: AbortSignal) => {
  const { data } = await api.get<ApiEnvelope<Paginated<IAppointment>>>(BASE, {
    params: cleanParams(filters),
    signal,
  });
  return data.data;
};

export const createAppointment = async (payload: IAppointmentPayload) => {
  const { data } = await api.post<ApiEnvelope<IAppointment>>(BASE, payload);
  return data.data;
};

export const deleteAppointment = (id: number) => api.delete(`${BASE}/${id}`);
```

- **El service es el único que conoce la forma del sobre.** Si el desempaquetado aparece en dos hooks, es redundancia.
- **Peculiaridades del contrato** (un `show` que devuelve array de un elemento, una clave renombrada en legacy) se resuelven en el service, con un comentario corto del porqué.
- **Params limpiados** antes de enviar (`null`, `undefined`, `""` fuera): el backend los interpreta como filtro activo.

```ts
export const cleanParams = <T extends object>(params: T) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== null && value !== undefined && value !== ""),
  ) as Partial<T>;
```

- **Toda función acepta `signal`** si es una lectura que un hook puede cancelar.
- **Uploads**: `multipart/form-data` con `FormData`. **Web**: se adjunta un `File`/`Blob`. **Móvil**: se adjunta `{ uri, name, type }`. Distingue con un type guard entre "ruta ya guardada en el backend" (string) y "fichero nuevo" para no reenviar como fichero lo que ya existe. Si el backend es Laravel y el endpoint de actualización recibe ficheros, usa `POST` con `_method=PUT`.

---

## 5. Errores normalizados

Todo error sale del interceptor con una forma única:

```ts
export interface ApiError {
  status: number | null;
  message: string;
  fieldErrors: Record<string, string[]>;
  isNetworkError: boolean;
  isCanceled: boolean;
}
```

```ts
import axios from "axios";

interface BackendErrorBody {
  message?: string;
  errors?: Record<string, string[]>;
}

export const normalizeApiError = (error: unknown): ApiError => {
  if (axios.isCancel(error)) {
    return { status: null, message: "", fieldErrors: {}, isNetworkError: false, isCanceled: true };
  }
  if (axios.isAxiosError<BackendErrorBody>(error)) {
    const body = error.response?.data;
    return {
      status: error.response?.status ?? null,
      message: body?.message ?? DEFAULT_ERROR_MESSAGE,
      fieldErrors: body?.errors ?? {},
      isNetworkError: !error.response,
      isCanceled: false,
    };
  }
  return { status: null, message: DEFAULT_ERROR_MESSAGE, fieldErrors: {}, isNetworkError: false, isCanceled: false };
};
```

| Caso | Qué hace el cliente |
|---|---|
| 422 validación | `fieldErrors` al formulario, cada mensaje junto a su campo. No se muestra un toast genérico en su lugar |
| 401 | lo resuelve el interceptor (limpia sesión, lleva a login). El hook no lo trata |
| 403 | mensaje de permiso; la UI ya debía ocultar la acción |
| 404 | estado "no encontrado" en la vista |
| 5xx / red | mensaje genérico + opción de reintentar; en móvil, considera estado offline |
| cancelada | se ignora: no es un error para el usuario |

- **El backend es la única fuente de mensajes de validación.** No se inventan mensajes ni se duplican reglas de negocio en el cliente.
- **Nunca se traga un error** (`catch {}` vacío). Como mínimo se expone en `error` del hook.
- Los services **no** capturan errores: los propagan. El hook decide qué mostrar.

---

## 6. Paginación

El backend define la forma; el cliente controla `page` y `per_page` como params.

```ts
export interface PaginationMeta {
  total: number;
  current_page: number;
  last_page: number;
  per_page: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface CursorPaginated<T> {
  data: T[];
  meta: { next_cursor: string | null; per_page: number };
}
```

- **El total sale de `meta.total`**, nunca de `data.length`.
- **Al cambiar un filtro, `page` vuelve a 1.**
- `per_page` es un parámetro del hook, no un literal repetido.
- Accesos protegidos (`response.meta?.total ?? 0`) cuando el backend puede omitir `meta`.
- En legacy el listado puede venir anidado por entidad (`data.appointments`): el service lo adapta a `Paginated<T>` para que el hook no conozca la diferencia.
- **Scroll infinito / "cargar más"** (habitual en móvil): protege contra doble carga (no pidas la página siguiente si hay una en vuelo o si `current_page === last_page`) y **no reintentes en automático** mientras haya un error visible; el reintento es explícito.
- **Cursor**: si el endpoint usa cursor, no lo conviertas a páginas numeradas.

---

## 7. Cancelación y carreras

- Toda lectura disparada por un efecto se **cancela al desmontar** y al cambiar sus parámetros, con `AbortController` (soportado por Axios en web y en React Native).
- Si el usuario cambia filtros rápido, solo la última respuesta puede escribir estado. La cancelación lo resuelve; sin ella, una respuesta vieja pisa a la nueva.
- Una petición cancelada (`isCanceled`) no actualiza `error` ni muestra notificaciones.
- Filtros de texto con **debounce** antes de pedir.
- Si el proyecto usa una librería de caché de servidor (TanStack Query, SWR), la cancelación y el dedupe los da la librería: pasa el `signal` que entrega al service.

---

## 8. Secretos y datos sensibles

- **Nada secreto en el cliente.** Todo lo que lleva prefijo público del bundler (**Web**: `VITE_*`; **Móvil**: `EXPO_PUBLIC_*`) queda incrustado en el bundle y lo lee cualquiera. Ahí solo van URLs públicas y claves públicas por diseño (p. ej. la publishable key de un proveedor de pagos).
- Claves de terceros con permisos (API keys privadas, secretos de firma) viven en el backend, que hace de proxy.
- No se loguea el token, la respuesta de login ni datos personales (`console.log`, herramientas de error tracking sin filtrar).
- El cliente oculta acciones según permisos, pero **el backend autoriza**: ocultar no es proteger.
- **Web**: HTML remoto solo sanitizado. **Móvil**: URLs externas con esquema validado antes de abrirlas.

---

## Checklist

- [ ] Una sola instancia del cliente HTTP; ningún otro `axios.create` ni `fetch` directo a la API.
- [ ] El token solo lo lee el interceptor; ningún service o hook arma `Authorization`.
- [ ] 401 resuelto en el interceptor, sin importar router ni contexto en el cliente.
- [ ] `timeout` configurado; baseURL desde la configuración de entorno.
- [ ] Cada service declara su versión en `BASE`; el módulo no mezcla versiones.
- [ ] Código nuevo en la versión vigente; artefactos legacy huérfanos eliminados al migrar.
- [ ] Interfaces reflejan el Resource real: nullables, decimales como string, uniones literales.
- [ ] Wire type y form type separados; la conversión vive en el hook.
- [ ] Services sin estado, sin UI, sin navegación; desenvuelven el sobre; propagan errores.
- [ ] Params limpiados antes de enviarse.
- [ ] Errores normalizados a `ApiError`; 422 por campo; nada se traga.
- [ ] Listados con `meta.total`; `page` a 1 al filtrar; `per_page` parametrizado.
- [ ] Lecturas cancelables con `signal`; respuestas canceladas ignoradas.
- [ ] Sin secretos en variables públicas del bundler; sin tokens en logs.
- [ ] Supuestos de contrato sin fuente marcados como presuntos.
