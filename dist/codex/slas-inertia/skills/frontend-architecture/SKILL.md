---
name: frontend-architecture
description: "Arquitectura frontend de un monolito Laravel + Inertia + React bajo resources/js — páginas orquestadoras, layouts, capas de componentes (ui → compartidos → módulos), carpetas modules/{module}/hooks|lib|components, tipos, hook CRUD del módulo y estrategia de migración gradual. Úsala antes de crear, mover o refactorizar archivos del frontend de un monolito."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-inertia:frontend-architecture — no editar -->

# Arquitectura frontend — monolito Inertia

Define **dónde va cada archivo** del frontend de un monolito Laravel + Inertia + React. La API de Inertia de la versión instalada está en la skill de Boost `inertia-react-development`; las rutas tipadas en `wayfinder-development`; el contrato con el backend en `inertia-contract`; cómo componer en `react-composition`.

> El `project-profile` manda: su **estructura real**, sus **módulos de referencia** y su tabla de **desviaciones** prevalecen sobre esta skill. Lee el módulo de referencia antes de escribir código en un módulo existente.

---

## 1. Estructura objetivo

```
resources/js/
├── app.tsx                     ← Entrada de Inertia (y ssr.tsx si aplica)
├── pages/                      ← Una página por vista que renderiza Inertia::render()
│   └── {area}/{module}/
│       ├── index.tsx           ← Orquestador: SOLO importa y compone
│       ├── create.tsx | edit.tsx | show.tsx  (si son vistas separadas)
│       └── components/         ← Propios de esta página
│           ├── {module}-card.tsx
│           └── {module}-form-dialog.tsx
├── layouts/                    ← Layouts persistentes (app, auth, settings…)
├── components/
│   ├── ui/                     ← Primitivos de la librería de UI (sin dominio)
│   ├── modules/                ← Compartidos entre módulos (menú de acciones, diálogo base…)
│   └── *.tsx                   ← Compartidos de la app (sidebar, header, breadcrumbs…)
├── modules/{module}/
│   ├── hooks/use-{module}.ts   ← Hook CRUD del módulo: toda la lógica
│   ├── components/             ← Compartidos entre páginas del mismo módulo
│   └── lib/                    ← Helpers puros del módulo (formatos, mapeos)
├── hooks/                      ← Hooks transversales (use-mobile, use-appearance…)
├── lib/                        ← Utilidades transversales (cn, formatters)
├── types/
│   ├── index.ts                ← Barrel: re-exporta tipos compartidos y de módulo
│   ├── {module}.ts             ← Tipos de dominio y de formulario del módulo
│   └── global.d.ts             ← Solo declaraciones de ambiente
├── actions/ · routes/          ← Generados por Wayfinder: NO se editan a mano
└── wayfinder/                  ← (si existe) runtime de Wayfinder, generado
```

- Archivos en **kebab-case** (`product-card.tsx`), componentes en PascalCase, salvo que el `project-profile` declare otra convención vigente.
- `pages/` solo contiene lo que Inertia resuelve como página (más su carpeta `components/`). Nada de hooks ni helpers sueltos en `pages/`.
- El área (`admin/`, `settings/`, `auth/`…) la define el proyecto; el resto de la estructura es igual dentro de cada área.

## 2. Capas de componentes

De genérico a específico. **Un nivel nunca importa de uno más específico.**

```
components/ui/  →  components/  →  components/modules/  →  modules/{module}/components/  →  pages/{…}/components/
                                                         modules/{module}/hooks | lib  (lógica)
```

| Capa | Contiene | Puede usar |
|---|---|---|
| `components/ui/` | Primitivos (button, dialog, select…) de la librería de UI del proyecto | Nada de dominio: ni `router`, ni `usePage()`, ni `useForm`, ni tipos de dominio |
| `components/` | Piezas de la app (sidebar, header, flash) | `ui/`, shared props tipadas |
| `components/modules/` | Compartidos entre **dos o más módulos** | `ui/`, `components/` |
| `modules/{module}/components/` | Compartidos entre páginas **del mismo módulo** | capas anteriores + hook del módulo |
| `pages/{…}/components/` | Propios de **una** página | todo lo anterior |

- ¿Dónde va un componente nuevo? En la capa más específica que cubra a todos sus consumidores **actuales**. Si un segundo módulo lo necesita, se sube a `components/modules/`.
- Antes de crear un primitivo, revisa `components/ui/`: constrúyelo encima de lo que ya trae la librería, no lo reimplementes.

## 3. Componentes compartidos recomendados

Patrón habitual para módulos de administración. **No los des por existentes**: el `project-profile` dice cuáles hay y dónde. Si no existen, créalos en `components/modules/` la primera vez que un módulo los necesite, sobre los primitivos de `components/ui/`, y desde ahí son el estándar.

| Componente | Rol | Firma mínima |
|---|---|---|
| `EntityCardMenu` | Menú ⋮ de acciones de una card; controla su `open` internamente | `actions: MenuAction[]` (`key`, `label`, `icon`, `variant?`, `onClick`) |
| `ModuleDialog` | Base de todos los modales: header, body con scroll, footer con Cancelar | `open`, `onClose`, `title`, `subtitle?`, `icon?`, `footerActions`, `children` |
| `EntityCardPagination` | Paginación numérica para grids de cards | `currentPage`, `lastPage`, `onPage` |
| `FilterBar` | Barra de filtros configurable | `filters: FilterField[]`, `values`, `onChange`, `onFilter`, `onReset` |

## 4. Hook del módulo — `modules/{module}/hooks/use-{module}.ts`

Toda la lógica del módulo vive aquí; la página no tiene lógica de datos.

- **Posee:** visibilidad del modal, registro seleccionado, id pendiente de borrar, estado de envío y errores, más los handlers `handleNew`, `handleEdit`, `handleCloseModal`, `handleSave`, `handleDeleteRequest`, `handleDeleteConfirm`, `handleDeleteCancel`.
- **No posee los datos del listado:** llegan como props de la página (los manda el Controller). El hook recibe lo que necesite por parámetro.
- **Mutaciones con la API de Inertia** de la versión instalada (`router`, `useForm` o `<Form>`, ver `inertia-react-development`) y siempre con helpers de Wayfinder: nunca URLs escritas a mano.
- Los errores de validación llegan del backend vía Inertia: se exponen tal cual, no se reinventan.
- Retorno tipado; tipos de formulario importados de `types/{module}.ts`.

```ts
export function useProduct() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  // handleNew, handleEdit, handleCloseModal, handleSave (router + Wayfinder),
  // handleDeleteRequest, handleDeleteConfirm, handleDeleteCancel
  return { isModalOpen, selectedProduct, pendingDeleteId, /* handlers */ };
}
```

## 5. Página orquestadora — `index.tsx`

1. Recibe props tipadas con su `PageProps` (ver `inertia-contract`).
2. **No define sub-componentes**: solo importa y compone.
3. Configuración propia del módulo (p. ej. `FILTER_FIELDS`, columnas) definida fuera del componente, o memoizada si depende de props o traducciones.
4. La navegación de filtros y paginación (`applyFilters`, `resetFilters`, `goToPage`) usa helpers de Wayfinder.
5. Renderiza los estados vacío, de error y de carga (props diferidas con skeleton).
6. Layout asignado con el mecanismo de layouts persistentes de la versión instalada.

## 6. Tipos — `types/`

- Dominio (`Product`) y formulario (`ProductFormData`, `ProductSaveValues`) en `types/{module}.ts`, re-exportados desde `types/index.ts`.
- Tipos de paginador, shared props y enums: ver `inertia-contract`.
- `global.d.ts` solo para declaraciones de ambiente.
- Nada de tipos de dominio inline en componentes ni en hooks.

## 7. Migración gradual

Los proyectos pueden no seguir aún esta estructura. Reglas:

1. **Módulo nuevo** → estructura objetivo completa. Se convierte en referencia.
2. **Módulo existente que tocas** → aplica el patrón objetivo **solo a lo que ya estabas modificando**. No conviertas el módulo entero de paso.
3. **No renombres ni muevas** archivos que la tarea no necesita: ruido en el diff y riesgo de romper imports.
4. **Nunca rompas algo que funciona por estética arquitectónica.** La migración la paga una feature real, no un refactor especulativo.
5. Archivos del starter kit (`components/ui/*`, layouts, `auth/`, `settings/`) se dejan como están salvo que la tarea sea modificarlos.
6. **Obligatorio hoy en todo código nuevo**, sea cual sea la carpeta: TS estricto sin `any`, `PageProps` tipadas, paginadores tipados, rutas por Wayfinder, tokens del tema y estados `loading`/`error`/`empty`.

La convención vigente de cada proyecto (si difiere) y su plan de migración se documentan en la tabla de desviaciones del `project-profile`.

---

## Checklist — módulo nuevo

- [ ] Hook en `modules/{module}/hooks/use-{module}.ts` con toda la lógica.
- [ ] Tipos en `types/{module}.ts`, re-exportados desde `types/index.ts`.
- [ ] `index.tsx` solo orquesta; sin componentes inline.
- [ ] Componentes en la capa correcta (página, módulo o `components/modules/`).
- [ ] Card con `EntityCardMenu`, modal con `ModuleDialog`, paginación con `EntityCardPagination`, filtros con `FilterBar` (creados si no existían).
- [ ] No existe un `columns.tsx` suelto: las columnas viven junto al componente que las usa.
- [ ] Archivos en la convención de nombres del proyecto.

## Checklist — módulo existente

- [ ] El código nuevo respeta el patrón objetivo dentro de su alcance.
- [ ] Nada renombrado ni movido sin necesidad.
- [ ] Convenciones vigentes del módulo respetadas si no se migra entero.
- [ ] Componente compartido nuevo creado en `components/modules/`, no duplicado en el módulo.

## Checklist — siempre

- [ ] Cero `any`; `PageProps` explícitas y coherentes con el Controller.
- [ ] Rutas solo por Wayfinder (`@/actions`, `@/routes`); nada editado a mano en los generados.
- [ ] Ningún nivel importa de uno más específico; `components/ui/` sin dominio.
- [ ] Estados `loading`, `error` y `empty` cubiertos.
- [ ] Colores por tokens del tema; textos según la convención de i18n del `project-profile`.
