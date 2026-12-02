---
name: spa-architecture
description: "Arquitectura de una SPA React + TypeScript + Vite que consume una API REST externa. Define la cadena Service → Hook → Component, la estructura de carpetas por módulo, la forma del hook CRUD (data/loading/error/refetch), las reglas de la página orquestadora, el contexto de auth y el manejo del token, la utilidad de notificaciones y el routing por grupos. Úsala al crear o refactorizar cualquier módulo, hook, página o ruta."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-spa:spa-architecture — no editar -->

# Arquitectura de una SPA React + API REST

Una SPA no comparte proceso con el backend: no hay props inyectadas por el servidor ni helpers de ruta generados. Todo dato entra por HTTP y recorre **una sola dirección**:

```
cliente HTTP → Services → hooks → componentes / páginas → router
```

Esta skill define **dónde va cada cosa**. El contrato con la API (versiones, interfaces, errores, paginación) está en `slas-spa-api-consumer`. La composición de componentes, el tipado estricto y el renderizado, en `react-composition` y `react-best-practices`. La presentación, en `ux-ui-web`.

Las rutas de esta skill son **convenciones**. Las rutas reales, los módulos de referencia y los nombres de utilidades del proyecto están en su `project-profile`; si difieren, manda el profile.

---

## 1. Capas y responsabilidades

| Capa | Responsabilidad | Prohibido |
|---|---|---|
| Cliente HTTP | instancia única, baseURL, interceptores de auth y errores | lógica de dominio |
| Service | una función por endpoint, tipada, desenvuelve el sobre | estado de React, notificaciones, navegación |
| Hook | estado del módulo (`data`, `loading`, `error`, filtros, paginación, modal, selección), handlers, mapeo wire ↔ form, notificaciones | JSX, llamadas HTTP sin service |
| Componente | presentación; recibe todo por props y emite eventos | importar el cliente HTTP o un service |
| Página | orquesta: llama al hook y compone componentes | lógica de datos, componentes definidos dentro |
| Router | grupos, layouts, guards, carga diferida | lógica de datos |

La dependencia va **siempre hacia abajo**. Un componente que importa un service, aunque sea "solo una llamada", rompe el patrón y es lo primero que se copia.

---

## 2. Estructura de carpetas (convención)

```
src/
├── api/                    ← cliente HTTP único
├── Interfaces/             ← I{Entidad}.ts, I{Entidad}Response.ts, IApi.ts
├── Services/               ← {Entidad}Service.ts
├── hooks/                  ← use{Entidad}.ts (+ hooks genéricos reutilizables)
├── context/                ← AuthContext, contexto de notificaciones, tema
├── components/
│   ├── ui/                 ← primitivos del design system (sin datos ni dominio)
│   └── {Entidad}/          ← compuestos reutilizables entre módulos
├── {Panel}/{Modulo}/       ← área autenticada: {Modulo}Page.tsx + components/
├── {Sitio}/{Pagina}/       ← área pública (marketing, perfiles indexables)
├── layout/                 ← un layout por grupo de rutas
├── routes/                 ← definición del router y guards
├── seo/                    ← configuración y componentes de SEO
└── utils/                  ← funciones puras (cleanParams, formatos, gating)
```

Dentro de un módulo:

```
{Panel}/{Modulo}/
├── {Modulo}Page.tsx        ← orquestador
└── components/
    ├── {Modulo}Table.tsx   ← listado (o {Modulo}Card.tsx si es grid)
    ├── {Modulo}Form.tsx    ← formulario (modal o panel)
    └── {Modulo}Filters.tsx
```

Capas de componentes, de genérico a específico, con dependencia en un solo sentido:

```
components/ui/  →  components/{Entidad}/  →  {Panel}/{Modulo}/  ·  {Sitio}/{Pagina}/
```

- Un **primitivo** no hace fetch, no llama hooks de dominio ni lee contextos de negocio.
- Un componente que usan **dos módulos** sube a `components/`.
- Antes de crear un input, select, modal, badge, paginador o time-picker, **busca el primitivo existente**. Si no encaja, se extiende por props; no se clona.

---

## 3. Service

Detalle completo en `slas-spa-api-consumer` (§4). Resumen: un archivo por recurso, constante `BASE` con la versión, `cleanParams` en los filtros, `signal` en las lecturas, respuesta tipada y sobre desenvuelto. Los services **propagan** los errores.

---

## 4. Hook CRUD

El hook es el dueño del estado del módulo. Expone una interfaz tipada y estable; la página no conoce los services.

```ts
import { useCallback, useEffect, useState } from "react";
import { listAppointments, createAppointment, updateAppointment, deleteAppointment } from "../Services/AppointmentService";
import { useNotify } from "../context/NotificationContext";
import type { ApiError, PaginationMeta } from "../Interfaces/IApi";
import type { IAppointment, IAppointmentPayload } from "../Interfaces/IAppointment";
import type { AppointmentFilters } from "../Interfaces/IAppointmentResponse";

const EMPTY_META: PaginationMeta = { total: 0, current_page: 1, last_page: 1, per_page: 15 };

export interface UseAppointmentsResult {
  appointments: IAppointment[];
  meta: PaginationMeta;
  isLoading: boolean;
  isSaving: boolean;
  error: ApiError | null;
  fieldErrors: Record<string, string[]>;
  filters: AppointmentFilters;
  selectedAppointment: IAppointment | null;
  isFormOpen: boolean;
  refetch: () => void;
  setFilters: (next: Partial<AppointmentFilters>) => void;
  setPage: (page: number) => void;
  handleNew: () => void;
  handleEdit: (appointment: IAppointment) => void;
  handleClose: () => void;
  handleSave: (payload: IAppointmentPayload) => Promise<void>;
  handleDelete: (appointment: IAppointment) => Promise<void>;
}

export const useAppointments = (perPage = 15): UseAppointmentsResult => {
  const notify = useNotify();
  const [appointments, setAppointments] = useState<IAppointment[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [filters, setFiltersState] = useState<AppointmentFilters>({ page: 1, per_page: perPage });
  const [selectedAppointment, setSelectedAppointment] = useState<IAppointment | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    listAppointments(filters, controller.signal)
      .then((page) => {
        setAppointments(page.data);
        setMeta(page.meta ?? EMPTY_META);
      })
      .catch((apiError: ApiError) => {
        if (!apiError.isCanceled) setError(apiError);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [filters, reloadToken]);

  const refetch = useCallback(() => setReloadToken((token) => token + 1), []);
  const setFilters = useCallback((next: Partial<AppointmentFilters>) => {
    setFiltersState((current) => ({ ...current, ...next, page: 1 }));
  }, []);
  const setPage = useCallback((page: number) => setFiltersState((current) => ({ ...current, page })), []);

  const handleNew = () => { setSelectedAppointment(null); setFieldErrors({}); setIsFormOpen(true); };
  const handleEdit = (appointment: IAppointment) => { setSelectedAppointment(appointment); setFieldErrors({}); setIsFormOpen(true); };
  const handleClose = () => { setIsFormOpen(false); setSelectedAppointment(null); };

  const handleSave = async (payload: IAppointmentPayload) => {
    if (isSaving) return;
    setIsSaving(true);
    setFieldErrors({});
    try {
      if (selectedAppointment) await updateAppointment(selectedAppointment.id, payload);
      else await createAppointment(payload);
      notify.success(selectedAppointment ? "Cita actualizada." : "Cita creada.");
      handleClose();
      refetch();
    } catch (caught) {
      const apiError = caught as ApiError;
      setFieldErrors(apiError.fieldErrors);
      if (Object.keys(apiError.fieldErrors).length === 0) notify.error(apiError.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (appointment: IAppointment) => {
    const confirmed = await notify.confirm("¿Eliminar esta cita?");
    if (!confirmed) return;
    try {
      await deleteAppointment(appointment.id);
      notify.success("Cita eliminada.");
      refetch();
    } catch (caught) {
      notify.error((caught as ApiError).message);
    }
  };

  return {
    appointments, meta, isLoading, isSaving, error, fieldErrors, filters,
    selectedAppointment, isFormOpen, refetch, setFilters, setPage,
    handleNew, handleEdit, handleClose, handleSave, handleDelete,
  };
};
```

Reglas del hook:

- **Siempre expone** `data` (con el nombre de la entidad), `isLoading`, `error` y `refetch`. Las mutaciones agregan `isSaving` y `fieldErrors`.
- **Cancelación** en todo efecto de lectura (`AbortController`); la respuesta cancelada no escribe estado.
- **Filtros**: cambiar un filtro resetea `page` a 1. Texto libre con debounce.
- **Dependencias estables**: los filtros viven en un `useState`; si la query se deriva de varias fuentes, se memoiza con `useMemo`. Un objeto recreado en cada render como dependencia es un bucle de peticiones.
- **Doble submit** bloqueado con `isSaving`.
- **Errores**: 422 a `fieldErrors` (se pintan junto al campo); el resto, notificación con el mensaje del backend. 401 no se trata aquí (lo resuelve el interceptor).
- **Mapeo wire ↔ form** (`mapAppointmentToForm`) vive en el hook o en una función pura junto a él.
- **Sin JSX.** Un hook que devuelve elementos es un componente disfrazado.
- **Hook genérico**: si dos hooks repiten el mismo ciclo de lista paginada, extrae un `usePaginatedList<T>` y que los hooks de módulo lo compongan.
- Si el proyecto usa una librería de caché de servidor (TanStack Query, SWR), el hook de módulo la envuelve con la misma interfaz pública; el `project-profile` lo indica.

### Refresco entre módulos

Cuando una mutación en un módulo afecta datos de otro (p. ej. crear una cita cambia el contador del dashboard), usa **un único mecanismo** del proyecto: un `refreshKey` + `triggerRefresh()` en un contexto, o la invalidación de la librería de caché. El hook que debe reaccionar incluye esa clave en las dependencias de su efecto de lectura. Dentro del mismo módulo basta `refetch()`.

---

## 5. Página orquestadora

```tsx
import { useAppointments } from "../../hooks/useAppointments";
import { AppointmentTable } from "./components/AppointmentTable";
import { AppointmentForm } from "./components/AppointmentForm";
import { AppointmentFilters } from "./components/AppointmentFilters";

export const AppointmentPage = () => {
  const appointmentsState = useAppointments();
  const { appointments, meta, isLoading, error, filters, isFormOpen } = appointmentsState;

  return (
    <section>
      <AppointmentFilters filters={filters} onChange={appointmentsState.setFilters} onCreate={appointmentsState.handleNew} />
      <AppointmentTable
        appointments={appointments}
        meta={meta}
        isLoading={isLoading}
        error={error}
        onRetry={appointmentsState.refetch}
        onPageChange={appointmentsState.setPage}
        onEdit={appointmentsState.handleEdit}
        onDelete={appointmentsState.handleDelete}
      />
      {isFormOpen && (
        <AppointmentForm
          appointment={appointmentsState.selectedAppointment}
          fieldErrors={appointmentsState.fieldErrors}
          isSaving={appointmentsState.isSaving}
          onSave={appointmentsState.handleSave}
          onClose={appointmentsState.handleClose}
        />
      )}
    </section>
  );
};
```

1. **No define componentes dentro** (se remontan en cada render y pierden estado): solo importa y compone.
2. **Consume el hook del módulo**; nunca importa el cliente HTTP ni un service.
3. Solo guarda estado **de página** que no pertenece a los datos (pestaña activa, panel abierto).
4. **Cubre los tres estados**: cargando, error (con reintento) y vacío. Pueden resolverse en la página o en el componente de listado, pero no se omiten.
5. Si supera ~200 líneas, falta extraer componentes o un hook.

---

## 6. Auth: contexto y token

```ts
export interface AuthContextValue {
  user: IAuthUser | null;
  isAuthenticated: boolean;
  isAuthReady: boolean;
  login: (credentials: ILoginPayload) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: IAuthUser) => void;
}
```

- **Un solo módulo de sesión** lee y escribe token y usuario (`sessionStorage`/`tokenStorage`, según profile). El contexto y el interceptor lo usan; nadie más toca el almacenamiento.
- **Hidratación al arrancar**: el contexto lee la sesión guardada (y la valida contra un endpoint `me` si existe) y solo entonces pone `isAuthReady = true`. Mientras tanto, los guards renderizan un loader, no el login (evita el parpadeo).
- **Logout** limpia token, usuario y cachés de datos del usuario, y navega a login.
- **401**: el contexto registra el handler del interceptor (`setUnauthorizedHandler`) al montarse; el handler limpia el estado y navega a login con el router.
- Dónde guardar el token (cookie `httpOnly`, `localStorage`) y sus condiciones: `slas-spa-api-consumer` §2.
- **Gating** de funcionalidades por rol o plan con un helper único del proyecto (`canUseModule`, `hasRole`…). La UI oculta o muestra el aviso de upgrade; **el backend autoriza**.
- El usuario autenticado nunca se lee del almacenamiento desde un componente: se lee del contexto.

---

## 7. Notificaciones y confirmaciones

- **Una sola utilidad** de feedback para todo el proyecto (contexto de toasts, wrapper de librería de alertas…). El `project-profile` dice cuál es la vigente; si hay una legacy, no se usa en código nuevo.
- La invoca el **hook**, no el service ni el cliente HTTP.
- Expone al menos `success`, `error` y `confirm` (promesa booleana para acciones destructivas).
- **Prohibido** `alert()`, `confirm()` nativos y `console` como feedback de usuario.
- Los mensajes de error vienen del backend (`ApiError.message`); los de éxito son cortos y nombran la entidad.
- Los errores de validación **no** van en toast: van junto al campo.

---

## 8. Routing

Grupos de rutas, cada uno con su layout:

| Grupo | Layout | Guard | SEO |
|---|---|---|---|
| Público | layout del sitio | ninguno | indexable: `seo-react-spa` |
| Auth (login, registro, recuperar) | layout de auth | redirige al panel si ya hay sesión | `noindex`, en `Disallow` de robots |
| Protegido | layout del panel | `PrivateRoute`: espera `isAuthReady`, redirige a login si no hay sesión | `noindex`, en `Disallow` de robots |

```tsx
export const PrivateRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, isAuthReady } = useAuth();
  const location = useLocation();
  if (!isAuthReady) return <FullScreenLoader />;
  if (!isAuthenticated) return <Navigate to="/sign-in" replace state={{ from: location }} />;
  return children;
};
```

- **Navegación siempre con el router** (`<Link>`, `useNavigate`, `<Navigate>`); nunca `window.location` ni `<a href>` para rutas internas.
- Rutas por **rol** con un guard o un componente que elige la vista según el usuario, no con condicionales repartidos por la página.
- **Carga diferida** (`lazy` + `Suspense`) para las páginas pesadas del panel.
- Ruta comodín para 404.
- Parámetros de ruta tipados y validados (un `id` que no es número se trata como 404, no como petición rota).
- Al agregar una ruta: pública → sitemap y SEO; privada o de auth → `Disallow` en robots.

---

## 9. Estado global

- El estado global se reserva para lo **transversal de la UI**: sesión, tema, notificaciones, preferencias.
- Los **datos del servidor** viven en los hooks de módulo (o en la caché de la librería de servidor), no en el store global.
- Si el proyecto tiene un store (Redux Toolkit, Zustand), el profile lista sus slices. No se crean slices para datos de un módulo.

---

## Checklist

- [ ] Interfaces del módulo en la carpeta de interfaces; cero `any`.
- [ ] Service: una función por endpoint, `BASE` con la versión, params limpiados, `signal` en lecturas, sin estado ni UI.
- [ ] Ningún componente ni página importa el cliente HTTP ni un service.
- [ ] Hook expone datos, `isLoading`, `error`, `refetch`; mutaciones con `isSaving` y `fieldErrors`.
- [ ] Efectos de lectura cancelables; dependencias estables; sin bucles de petición.
- [ ] Filtro → `page` a 1; total desde `meta.total`.
- [ ] Doble submit bloqueado; errores 422 junto al campo; resto con la utilidad de notificaciones.
- [ ] Refresco entre módulos con el mecanismo único del proyecto.
- [ ] Página orquestadora sin componentes internos ni lógica de datos; estados cargando, error y vacío cubiertos.
- [ ] Componentes en su capa; primitivos sin datos; sin duplicar primitivos existentes.
- [ ] Sesión leída y escrita en un solo módulo; guards esperan `isAuthReady`; logout limpia todo.
- [ ] Gating en la UI con el helper del proyecto; el backend autoriza.
- [ ] Notificaciones con la utilidad vigente; sin `alert`/`confirm` nativos.
- [ ] Ruta en el grupo correcto, navegación con el router, carga diferida si es pesada.
- [ ] Ruta pública con SEO y sitemap; privada o de auth en `Disallow`.
