# Notas de migración — evalia-frontend

## slas-core: skills git (origen: skills/git-commits, skills/git-comments)

- Ambas skills eran idénticas a las de todoqueso (ver `todoqueso.md`). Nada propio del proyecto que migrar.
- Borrar `skills/git-commits/` y `skills/git-comments/` al instalar slas-core; definir `taskPrefix` en `.claude/ai-infra.json`.

## slas-spa: IRIS, spa-architecture, api-consumer, seo-react-spa, lupa-spa, rules/spa (origen: agents/react-frontend-agent.md, agents/code-review.md, agents/seo-technical-expert.md, skills/react-frontend-architecture, skills/code-review-frontend, skills/seo-react-spa, CLAUDE.md)

### Al `project-profile`

- **Stack:** React 19 + TS + Vite + Tailwind v4 + Redux Toolkit + React Router v7 + Axios + PrimeReact (legacy) + Headless UI + Heroicons + AOS + Framer Motion + react-helmet-async v2.
- **Comandos:** `npm run build` (incluye `tsc -b`), `npm run lint`, type-check `npx tsc --noEmit`. **No hay suite de tests.**
- **Rutas reales:** cliente en `src/api/api.ts`; `src/Services/{Module}Service.ts`; `src/hooks/use{Module}.ts`; `src/Interfaces/I{Entidad}.ts` + `I{Entidad}Response.ts`; panel en `src/Admin/{Module}/` con `components/`; sitio público en `src/Site/`; layouts `Layout`, `AuthLayout`, `AdminPanelLayout` en `src/layout/`; router `src/routes/SiteRouter.tsx`; guard `PrivateRoute`; contexto `src/context/AuthContext.tsx`.
- **Primitivos del design system:** `src/components/uievalia/` (equivale al `components/ui/` genérico). Ajustar los greps de `lupa-spa/references/verificaciones.md` a esa ruta.
- **Módulos de referencia:** `Appointment`, `MedicalOrder`, `Dependent` (v1); para v2, los módulos `*V2` (`useAppointmentsV2`, `useConsultingRoomsV2`, `useDoctorProfileV2`). Confirmar cuál es el canónico v2.
- **Generaciones v1 / v2** (no solo de API, también de UI y feedback):
  - v1 legacy: PrimeReact (`Dropdown`, `Calendar`, `Button`, `TabMenu`, `ProgressSpinner`), SweetAlert2 en `src/utils/alerts` (`SuccessAlert`, `ErrorAlert`, `DeleteAlert`), endpoints sin prefijo, payload anidado por entidad (`data.consultingrooms`), errores ad-hoc.
  - v2 vigente: primitivos `components/uievalia/`, toasts con `useToast` (`src/context/ToastContext.tsx`), endpoints `v2/...`, `data` array plano + `meta.total`, errores con `extractApiErrorMessages` / `normalizeBackendErrors`.
  - En el profile, declarar PrimeReact y `utils/alerts` como **legacy prohibido en código nuevo** (lupa-spa S11 lo toma de ahí).
- **Sesión:** JWT en `localStorage` con claves `token` y `user`. `AuthContext` expone `login`, `logout`, `isAuthenticated`, `setUser`, `triggerRefresh` / `refreshKey` (mecanismo de refresco entre módulos).
- **Gating por plan:** `canUseModule(user, featureName, count)` en `src/utils/`.
- **Store:** solo slices `theme` y `route`; los datos viven en los hooks.
- **`/config`** renderiza `DoctorConfig` o `PatientConfig` según `user.type_user` (selector de vista por rol).
- **Clases utilitarias y tokens** (`primary_button`, `input_evalia__fom`, `evalia-*`, `evalia-dark-*`, `cursor-pointer` en controles propios, sin `.css` nuevos): van al profile (sección Diseño) o los cubre `slas-react:ux-ui-web`; no están en slas-spa.
- **Env:** `VITE_API_URL` (termina en `/api`), `VITE_REVERB_*` opcionales para tiempo real (sin key no se abre socket; con key y sin servidor, error de WebSocket inevitable en consola: no es hallazgo).
- **Sin i18n:** textos de UI hardcodeados no son hallazgo; literal repetido 3+ veces es sugerencia.
- **Specs de contrato** en `specs/`: fuente de autoridad para el §2 de lupa-spa.

### A `.claude/rules/business/`

- **SEO de doctores** (de `seo-react-spa` y `seo-technical-expert`): `seoConfig` real (`siteName: EvalIA`, `siteUrl: https://evaliamed.com`, `locale es_ES`, `twitterHandle @evaliamed`, OG por defecto `/opengraph/default-og.png`); componente real `src/components/SEOHelmet/SEOHelmet.tsx` + `BaseSEO.tsx` (el genérico lo llama `SEOHead`); props propias (`keywords`, `ogTitle`, `ogDescription`, `canonical`).
- Schemas por ruta: `/` WebSite + SearchAction (`/specialists?namedoctor={search_term_string}`); `/specialists` CollectionPage; `/specialist/:slug` Physician (`medicalSpecialty`, `addressCountry` ISO, default `PE`) + BreadcrumbList; `/plans`, `/contact`, `/terms-and-conditions`, `/privacy-policy` con SEO y sin JSON-LD (pendiente).
- robots: `Disallow` de `/dashboard`, `/dependents`, `/config`, `/doctorpatients`, `/sign-in`, `/sign-out`, `/forgot-password`, `/reset-password`, `utm_*`, `gclid`, `fbclid`. Revisar que también estén `/pets`, `/appointments`, `/medicalrecords`, `/medicalprescriptions`, `/medicalorders`, `/consultingrooms` (rutas protegidas del CLAUDE.md que no aparecen en la lista).
- Sitemap estático: prioridad 0.8 perfiles de doctor, 1.0 home y directorio. **Deuda:** generarlo desde el backend (evalia_api) con los doctores activos.
- **Deuda crítica:** la foto del doctor no aparece al compartir `/specialist/:slug` en WhatsApp/Facebook. Solución recomendada: prerender de meta por User-Agent en el backend/hosting (opción A de `seo-react-spa` §6), con endpoint de datos públicos del doctor.
- IDs de analítica en `index.html` (GA4 y Meta Pixel): al profile o a business, nunca al plugin.
- Caso documentado de **dos contratos de features de plan** que comparten forma y no son intercambiables: anotarlo en business para evitar falsos positivos de redundancia.

### Decisiones y diferencias respecto al origen

- El agente `react-frontend-agent` pasa a ser **IRIS** (`slas-spa:iris`); se borra el bloque de memoria pegado y la tabla de módulos implementados (va al profile o a la memoria del agente).
- El agente `seo-technical-expert` **no se migra como agente** (PROPUESTA §9: queda fuera de la fase). Su contenido genérico está en `slas-spa:seo-react-spa`, que IRIS carga al tocar páginas públicas.
- `code-review-frontend` se reparte: lo genérico de React (composición, renderizado, hooks, accesibilidad, redundancia, nombres, componentes en su capa) → `slas-react:lupa-react`; lo específico de SPA + API → `slas-spa:lupa-spa` (§0 S1–S12 + `references/verificaciones.md`). Verificar con el autor de slas-react que redundancia y nombres (bloqueantes transversales en el origen) estén en `lupa-react`.
- **Hook CRUD más estricto que el origen:** el estándar ahora exige `error` expuesto, `refetch`, cancelación con `AbortController`, `isSaving` y `fieldErrors`. Los hooks v1 actuales (solo `loading` + alertas) no cumplen: es deuda, no se migran salvo que se toquen.
- **Token en `localStorage`:** se mantiene como aceptable con condiciones (el backend usa Bearer). La opción preferente del estándar es cookie `httpOnly`; queda como decisión pendiente con evalia_api. El interceptor actual no maneja 401 ni normaliza errores: agregar response interceptor + `setUnauthorizedHandler` al migrar.
- El cliente actual no tiene `timeout`: agregarlo.
- `cleanParams` se mantiene; el estándar lo mueve a `src/utils/cleanParams.ts` (hoy está duplicado como constante local en cada service: redundancia a consolidar).
- `api-consumer` es la misma skill en `slas-spa` y `slas-mobile` (copia idéntica). Las diferencias de EvalIA-App (AsyncStorage, `ApiV2Response<T>`, `RNFile`, `pictureURL`) van a `docs/migration-notes/EvalIA-App.md` cuando se migre esa app; el estándar recomienda SecureStore sobre AsyncStorage.
