---
name: react-best-practices
description: "Buenas prácticas de React 19 + TypeScript estricto: tipado, patrones de componentes, estado y hooks, efectos, formularios, renderizado y rendimiento (React Compiler, memoización justificada, keys) y accesibilidad básica. Úsala al escribir o revisar cualquier componente, hook o página React, en un monolito Inertia o en una SPA."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-react:react-best-practices — no editar -->

# Buenas prácticas de React 19 + TypeScript

Reglas comunes a cualquier frontend React de SLAS. **No cubre** el framework de navegación ni el cliente HTTP (eso vive en `slas-inertia:*` o en la skill de arquitectura de la SPA), ni la librería de UI concreta: cuál usar (shadcn, PrimeReact, propia…) y sus componentes base los declara el `project-profile`.

Para elegir patrón de composición, carga `react-composition`. Para estilos con Tailwind, la skill de Boost `tailwindcss-development` (si está instalada) o la documentación de la versión del proyecto.

---

## 1. TypeScript estricto

- **Cero `any`**: ni `any`, ni `as any`, ni `<any>`. Si el tipo es genuinamente desconocido, `unknown` + narrowing (type guard, `in`, `typeof`).
- `tsconfig` con `strict: true`. Nunca se relaja (`strict`, `strictNullChecks`, `noImplicitAny`) ni se añade `skipLibCheck` para tapar errores.
- Props siempre con un `type`/`interface` con nombre, no tipado inline en la firma salvo props de 1–2 campos en sub-componentes privados.
- Tipa el parámetro de props directamente; evita `React.FC`.
- `type` para uniones e intersecciones; `interface` para formas de objeto que se extienden.
- **Tipos de dominio en el directorio de tipos compartido** del proyecto (ver `project-profile`), nunca inline en el componente. Tipos de formulario (`ProductFormData`) separados del modelo de dominio cuando difieren.
- Uniones literales para estados y enums del backend (`'draft' | 'published'`), no `string` suelto. Mapas tipados sobre la unión para etiquetas o colores: `Record<ProductStatus, string>`.
- Valores que el backend envía como string decimal (montos, cantidades) se conservan como string: no se operan con `Number`/`parseFloat`.
- Evita aserciones (`as Foo`) salvo en fronteras bien justificadas; nunca la doble aserción `as unknown as Foo` para silenciar al compilador.
- Constantes `as const` exportadas con `export { … }`, no con `export type`.

```ts
// ✅
type ProductCardProps = {
  product: Product;
  onEdit: (product: Product) => void;
  onDelete: (id: number) => void;
};

function isApiError(value: unknown): value is ApiError {
  return typeof value === 'object' && value !== null && 'message' in value;
}

// ❌
const ProductCard = ({ data, onSave }: any) => { /* … */ };
```

> La convención de nombres de tipos (con o sin prefijo `I`, sufijos `FormData`/`SaveValues`/`Payload`) la fija el `project-profile`. Sé consistente dentro del proyecto.

---

## 2. Componentes

- **Una responsabilidad por componente**: card visual ≠ formulario ≠ tabla ≠ página.
- **Página = orquestador**: compone y conecta hooks con componentes; no define sub-componentes inline ni contiene lógica de datos.
- **Tamaño orientativo: ≤ 150 líneas.** Si crece, extrae sub-componentes o mueve la lógica a un hook.
- **Nunca definas un componente dentro de otro**: se remonta en cada render y pierde su estado.
- Componentes en PascalCase; el nombre del archivo sigue la convención del proyecto (kebab-case o PascalCase, ver `project-profile`) y coincide con lo que exporta.
- Named exports para componentes; `default export` solo donde el framework lo exige (p. ej. páginas que resuelve el router).
- Archivos `.tsx`/`.ts` siempre. **Nunca** `.jsx`/`.js` nuevos para componentes.
- Variantes visuales con una prop `variant`/`size` tipada como unión y un helper de clases (`cn`), no con flags booleanos.
- Antes de crear un primitivo (botón, modal, select, badge), busca en los componentes base del proyecto. Si existe y no encaja, extiéndelo por props; no lo clones.

```tsx
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg';
};

export function Button({ variant = 'primary', size = 'md', className, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
```

### Nombres

- Descriptivos y honestos: nombra la entidad (`selectedProduct`, `ordersByDay`), no `data`, `item`, `tmp`, `res`, `handle2`.
- Booleanos con `is` / `has` / `can` / `should`.
- Handlers propios `handle{Acción}`; props de callback `on{Evento}`.
- Sin sufijos de versión (`New`, `Old`, `V2`, `Copy`, `Final`) ni abreviaturas opacas.

---

## 3. Estado y hooks

- **Estado lo más local posible.** Súbelo solo hasta el ancestro común que lo necesita.
- **Estado de datos de un módulo en su hook** (hook CRUD), no esparcido en `useState` por la página.
- **Deriva en el render lo que se puede calcular**: no guardes en estado algo que sale de props u otro estado.
- Actualizaciones inmutables: nunca `arr.push()`, `obj.x = y` sobre estado. Usa spread, `map`, `filter`, `toSorted`.
- Usa la forma funcional (`setCount((c) => c + 1)`) cuando el nuevo valor depende del anterior.
- Estado global (Context o store) solo para lo realmente transversal (sesión, tema, preferencias). El estado de servidor no se copia a un store global "por si acaso".
- Context con valores que cambian a menudo re-renderiza a todos sus consumidores: divide contextos por frecuencia de cambio.
- Reglas de hooks: nunca dentro de condicionales, loops ni callbacks; solo en el nivel superior de componentes o de otros hooks.
- Hooks de React 19 (`use`, `useOptimistic`, `useActionState`, `useFormStatus`, `useTransition`) cuando simplifiquen código real, no por novedad.

```ts
// ❌ Estado derivado sincronizado con un efecto
const [fullName, setFullName] = useState('');
useEffect(() => setFullName(`${first} ${last}`), [first, last]);

// ✅ Derivado en el render
const fullName = `${first} ${last}`;
```

### Efectos

- `useEffect` es para **sincronizar con algo externo** (suscripciones, timers, APIs del navegador, red). No lo uses para transformar datos ni para reaccionar a eventos del usuario: eso va en el handler.
- Dependencias completas y estables. No silencies `react-hooks/exhaustive-deps`.
- Cleanup siempre que haya suscripción, listener, timer o petición en curso.
- Un efecto que carga datos ignora o cancela la respuesta al desmontar o al cambiar de parámetros (`AbortController` o bandera `ignore`), para evitar condiciones de carrera.
- Objetos y arrays usados como dependencia deben ser estables (definidos fuera del componente, memoizados o derivados de primitivos); si no, el efecto corre en cada render y puede disparar un bucle de peticiones.

```ts
useEffect(() => {
  const controller = new AbortController();
  loadProducts(filters, controller.signal);
  return () => controller.abort();
}, [filters]);
```

---

## 4. Formularios

Reglas genéricas; la API concreta (`useForm` de Inertia, librería de formularios, estado controlado) la define la skill del stack.

- Un formulario que envía datos al servidor tiene **una sola fuente de verdad** para sus valores (el hook o helper de formulario del stack); no la dupliques en `useState` sueltos.
- Inputs controlados con `value` + `onChange`, o no controlados con `defaultValue`. Nunca mezcles ambos en el mismo input.
- **Estado de envío** (`processing`/`isSaving`) que deshabilita el submit: evita el doble envío.
- **Errores de validación del backend** mostrados junto a su campo, tal como llegan. El frontend no inventa mensajes ni reimplementa reglas de negocio que el backend ya valida (validación de UX ligera sí: requerido, formato).
- `<form onSubmit>` con `e.preventDefault()` cuando no lo maneja el framework; botón de envío `type="submit"` y el resto `type="button"`.
- Cada campo tiene `<label>` asociado (`htmlFor`/`id`) o `aria-label`; los errores se enlazan con `aria-describedby` y el campo con `aria-invalid`.
- Valores iniciales tipados (`useState<ProductFormData>(…)`), sin `any`.

```tsx
<label htmlFor="name">Nombre</label>
<input
  id="name"
  value={form.name}
  onChange={(e) => setField('name', e.target.value)}
  aria-invalid={Boolean(errors.name)}
  aria-describedby={errors.name ? 'name-error' : undefined}
/>
{errors.name && <p id="name-error" role="alert">{errors.name}</p>}
<button type="submit" disabled={processing}>Guardar</button>
```

---

## 5. Renderizado y rendimiento

### React Compiler

Revisa en el `project-profile` (o en la config de Vite/Babel) si el proyecto usa **React Compiler** (`babel-plugin-react-compiler`).

- **Con compilador:** no añadas `useMemo`, `useCallback` ni `React.memo` por defecto: el compilador ya memoiza. Úsalos solo si mediste un problema que el compilador no resuelve o necesitas identidad estable para una API externa. Escribe código que cumpla las reglas de React (componentes puros, sin mutar props ni estado), o el compilador desactiva la optimización en ese componente.
- **Sin compilador:** memoiza solo cuando el costo es real y medible (cálculo caro, componente memoizado que recibe la función, dependencia de un efecto). No por defecto.

### Keys y listas

- `key` estable y única derivada del dato (`item.id`). El índice solo vale en listas estáticas que nunca se reordenan, filtran ni paginan.
- Listas largas (cientos de filas) se paginan o virtualizan.
- No uses `key` aleatoria (`Math.random()`): remonta en cada render.

### Evitar re-renders innecesarios

- Configuración estática (columnas, opciones de filtros, mapas de etiquetas) se define **fuera del componente**. Si depende de props o traducciones, se deriva con `useMemo` (o el compilador) en vez de recrearla en cada render y pasarla como dependencia.
- No crees objetos o funciones inline como prop de un componente memoizado si no hay compilador.
- Baja el estado que cambia rápido (inputs, hover) al componente más pequeño que lo usa, o pasa el contenido pesado como `children`.
- `useTransition` / `useDeferredValue` para filtrados o búsquedas que bloquean la escritura; debounce en filtros que disparan peticiones.

### Carga

- Imports con nombre de librerías grandes (`import debounce from 'lodash/debounce'`), nunca la librería completa por una función.
- Vistas pesadas o poco visitadas con `lazy` + `Suspense` cuando el framework no hace code-splitting por página.
- Imágenes con `width`/`height` (o aspect-ratio) y `loading="lazy"` fuera del primer pantallazo.

### Renderizado condicional

- Early returns para `loading` / `error` / `empty` antes del render principal.
- Máximo dos niveles de ternario; más allá, variables con nombre o sub-componentes.
- Cuidado con `{count && <X />}`: si `count` es `0` pinta un `0`. Usa `count > 0 &&`.

---

## 6. Estados de la vista

Toda vista que muestra datos cubre **los tres**: `loading`, `error` y `empty` (más `success` cuando hay una acción). Detalle visual en `ux-ui-web`.

---

## 7. Accesibilidad básica

- Elementos interactivos son `<button>` o `<a>`, nunca un `<div onClick>`. Si no hay alternativa: `role`, `tabIndex={0}` y manejo de `Enter`/`Space`.
- `<a>` para navegar, `<button>` para acciones.
- Iconos sin texto llevan `aria-label`; iconos decorativos, `aria-hidden="true"`.
- Imágenes con `alt` significativo, o `alt=""` si son decorativas.
- Foco visible siempre; no elimines el outline sin reemplazo.
- Modales: foco atrapado, cierre con `Escape`, foco devuelto al disparador (los primitivos accesibles de la librería de UI ya lo resuelven: úsalos).
- Contenido que cambia dinámicamente (toasts, resultados) con `aria-live="polite"`.
- HTML semántico: `<main>`, `<nav>`, `<section>`, `<header>`, encabezados en orden.

---

## 8. Seguridad en la UI

- Nada de `dangerouslySetInnerHTML` con contenido no sanitizado.
- Nunca loguees ni pintes tokens, credenciales o datos personales sensibles.
- La UI oculta acciones según permisos por UX; **el backend siempre autoriza**. Ambas cosas son obligatorias.
- Sin `console.log` de depuración en el código entregado (`console.error` en un `catch` es aceptable).

---

## Checklist antes de entregar

- [ ] Cero `any`; props y retornos de hooks tipados; tipos de dominio en el directorio compartido.
- [ ] Solo archivos `.tsx`/`.ts`.
- [ ] Componentes con una responsabilidad y ≤ ~150 líneas; página solo orquesta.
- [ ] Ningún componente definido dentro de otro.
- [ ] Estado derivado calculado en el render; sin mutación directa de estado.
- [ ] Efectos solo para sincronizar con lo externo, con dependencias completas y cleanup.
- [ ] Formularios con estado de envío y errores del backend junto a cada campo.
- [ ] Memoización solo justificada (y ninguna por defecto si hay React Compiler).
- [ ] Keys estables; listas largas paginadas o virtualizadas.
- [ ] Estados `loading`, `error` y `empty` cubiertos.
- [ ] Controles accesibles: `button`, `label`, teclado, `aria-label` en iconos.
- [ ] Nombres descriptivos; booleanos con `is`/`has`/`can`/`should`.
