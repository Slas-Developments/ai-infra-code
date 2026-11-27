---
name: react-composition
description: "Patrones de composición en React (Custom Hooks, Container/Presenter, componentes controlados y no controlados, Control Props, Render Props, Compound Components) con cuándo sí y cuándo no usar cada uno. Úsala al diseñar o refactorizar cualquier componente reutilizable, en un monolito Inertia o en una SPA."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-react:react-composition — no editar -->

# Composición en React

Antes de construir o refactorizar un componente, identifica qué patrón encaja con el caso de uso. **No apliques un patrón por costumbre**: cada sección dice cuándo sí y cuándo no.

Esta skill es neutral respecto al framework: no asume Inertia, React Router ni un cliente HTTP concreto. Dónde vive cada archivo lo define la skill de arquitectura del stack (`frontend-architecture` o la de la SPA) y el `project-profile`.

> La convención de nombres de tipos (con o sin prefijo `I`) la fija el `project-profile`. Los ejemplos de aquí usan nombres sin prefijo.

## Tabla de decisión rápida

| Patrón | Úsalo cuando | Caso típico |
|---|---|---|
| Custom Hook | Lógica de estado o efectos reutilizable, o que conviene aislar de la UI | `useDisclosure`, hook CRUD del módulo |
| Container / Presenter | Separar el origen de los datos de la presentación | Lista con carga propia + vista pura |
| Controlado | El valor es fuente de verdad externa (formularios) | Input o DatePicker dentro de un form |
| No controlado | Estado de UI efímero que el padre no necesita | Acordeón, tooltip, tab interno |
| Control Props | El componente debe soportar ambos modos sin duplicarse | Select reutilizable en contextos distintos |
| Render Props | Compartir comportamiento con renderizado libre **y anidado** | Tracker de mouse o drag, fila custom |
| Compound Components | Sub-partes con estado compartido implícito | Tabs, Accordion, Menu |
| Unión discriminada | Variantes excluyentes del mismo componente | `mode: 'create' \| 'edit' \| 'view'` |

**Síntoma → patrón:**

- Copias el mismo `useState` + `useEffect` en dos componentes → Custom Hook.
- Un componente hace fetch y además pinta tres vistas → Container / Presenter.
- El padre necesita leer o fijar el valor → Controlado (o Control Props si también hay uso standalone).
- Pasas 4+ props de coordinación entre padre e hijos → Compound Components.
- Recibes `isEdit`, `isView`, `isCompact` que se excluyen entre sí → unión discriminada.

---

## Custom Hooks

**Cuándo sí:**
- Lógica de estado o efectos que se repite en más de un componente.
- Lógica de un solo uso que ensucia el componente: aislarla deja al componente solo con el renderizado.
- Necesitas testear la lógica sin montar el árbol de UI.

**Cuándo no:**
- Lógica trivial y de un solo uso: extraerla es indirección sin beneficio.

```ts
// ✅ Reutilizable; retorna solo lo que el consumidor necesita
function useDisclosure(defaultOpen = false) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const open = () => setIsOpen(true);
  const close = () => setIsOpen(false);
  const toggle = () => setIsOpen((prev) => !prev);
  return { isOpen, open, close, toggle };
}

function Modal() {
  const { isOpen, open, close } = useDisclosure();
  return (
    <>
      <button type="button" onClick={open}>Abrir</button>
      {isOpen && (
        <div role="dialog" aria-modal="true">
          <button type="button" onClick={close}>Cerrar</button>
        </div>
      )}
    </>
  );
}
```

```ts
// ❌ Trivial y de un solo uso: no necesita ser hook
function useIsEven(n: number) {
  return n % 2 === 0;
}
```

Reglas para hooks propios:
- Empiezan por `use` y no devuelven JSX.
- Devuelven un objeto con nombre (`{ isOpen, open }`) cuando hay más de dos valores; tupla `as const` solo para pares tipo `useState`.
- El hook CRUD de un módulo posee `loading`, `error`, datos, filtros, paginación, estado de modal y los handlers (`handleNew`, `handleEdit`, `handleSave`, `handleDelete`).

---

## Container / Presenter

**Cuándo sí:**
- Quieres separar "de dónde vienen los datos y cómo se mutan" de "cómo se ven".
- El mismo dato se presenta de varias formas (tabla, tarjetas, gráfico).
- Quieres testear la UI sin simular red ni estado.

**Cuándo no:**
- Componente pequeño y de un solo uso: divide el archivo cuando crezca, no fuerces la separación desde el inicio.

```tsx
type User = { id: string; name: string };

type UserListViewProps = {
  users: User[];
  isLoading: boolean;
  onSelect: (id: string) => void;
};

// Presenter: solo props, sin estado propio
function UserListView({ users, isLoading, onSelect }: UserListViewProps) {
  if (isLoading) return <p>Cargando…</p>;
  if (users.length === 0) return <p>No hay usuarios.</p>;
  return (
    <ul>
      {users.map((user) => (
        <li key={user.id}>
          <button type="button" onClick={() => onSelect(user.id)}>{user.name}</button>
        </li>
      ))}
    </ul>
  );
}

// Container: obtiene los datos (vía hook) y delega el render
function UserListContainer() {
  const { users, isLoading, handleSelect } = useUsers();
  return <UserListView users={users} isLoading={isLoading} onSelect={handleSelect} />;
}
```

> El container obtiene los datos a través de un hook, nunca con una llamada HTTP suelta dentro del componente. En un monolito Inertia el "container" suele ser la página que recibe props del servidor.

---

## Componentes controlados

**Cuándo sí:**
- El valor debe ser fuente de verdad del padre: formularios, wizards, cualquier campo cuyo valor se envía o valida fuera.

**Cuándo no:**
- Nadie fuera del componente necesita leer ni fijar el valor.

```tsx
type DatePickerProps = {
  value: Date | null;
  onChange: (date: Date | null) => void;
};

// ✅ Sin estado propio del valor
function DatePicker({ value, onChange }: DatePickerProps) {
  return (
    <input
      type="date"
      value={value ? value.toISOString().slice(0, 10) : ''}
      onChange={(e) => onChange(e.target.value ? new Date(e.target.value) : null)}
    />
  );
}

function BookingForm() {
  const [date, setDate] = useState<Date | null>(null);
  return <DatePicker value={date} onChange={setDate} />;
}
```

```tsx
// ❌ Duplica la fuente de verdad: queda desincronizado del padre
function DatePicker({ value, onChange }: DatePickerProps) {
  const [internal, setInternal] = useState(value);
  return <input value={internal?.toString()} onChange={(e) => setInternal(new Date(e.target.value))} />;
}
```

---

## Componentes no controlados

**Cuándo sí:**
- Estado puramente de interacción que el padre no necesita conocer: ¿está abierto el acordeón?, ¿qué vista interna se muestra?

**Cuándo no:**
- Si es previsible que el padre necesite leer o forzar ese estado, usa Control Props desde el inicio.

```tsx
type AccordionProps = {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
};

function Accordion({ title, defaultOpen = false, children }: AccordionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  return (
    <div>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen((o) => !o)}>
        {title}
      </button>
      {isOpen && <div>{children}</div>}
    </div>
  );
}
```

> Convención: un valor no controlado se inicializa con `default*` (`defaultOpen`, `defaultValue`); un valor controlado usa el nombre sin prefijo (`open`, `value`) más su `on*Change`.

---

## Control Props

Patrón "controlado opcionalmente" (estilo Radix o Downshift): el mismo componente funciona standalone con estado interno o controlado por el padre, sin duplicar la implementación.

**Cuándo sí:**
- Un componente reutilizable debe servir tanto en uso simple como integrado en un formulario controlado, y **ambos usos existen** o son inminentes.

**Cuándo no:**
- El componente siempre se usa de una sola forma: no diseñes la doble vía "por si acaso".

```tsx
function useControllableState<T>(value: T | undefined, defaultValue: T, onChange?: (v: T) => void) {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  const setValue = (next: T) => {
    if (!isControlled) setInternalValue(next);
    onChange?.(next);
  };

  return [currentValue, setValue] as const;
}

type SelectProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  options: string[];
};

function Select({ value, defaultValue = '', onChange, options }: SelectProps) {
  const [current, setCurrent] = useControllableState(value, defaultValue, onChange);
  return (
    <select value={current} onChange={(e) => setCurrent(e.target.value)}>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

// Standalone: <Select options={opts} />
// Controlado:  <Select value={selected} onChange={setSelected} options={opts} />
```

> Un componente no debe cambiar de no controlado a controlado durante su vida (`value` que pasa de `undefined` a un valor). Si el valor puede estar vacío, usa `''` o `null`, no `undefined`.

---

## Render Props

**Cuándo sí:**
- Quieres compartir comportamiento dejando el renderizado libre **y** ese JSX debe quedar anidado dentro de la estructura del propio componente (p. ej. seguir la posición del mouse dentro de un contenedor).

**Cuándo no:**
- En React moderno un custom hook casi siempre es más simple. Prefiere el hook salvo que necesites inyectar JSX dentro del árbol del componente.
- Si solo necesitas insertar contenido estático, basta con `children`.

```tsx
type MouseTrackerProps = {
  children: (position: { x: number; y: number }) => React.ReactNode;
};

function MouseTracker({ children }: MouseTrackerProps) {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  return (
    <div onMouseMove={(e) => setPosition({ x: e.clientX, y: e.clientY })}>
      {children(position)}
    </div>
  );
}

// <MouseTracker>{(pos) => <Cursor x={pos.x} y={pos.y} />}</MouseTracker>
```

```ts
// ✅ Alternativa preferida cuando no hace falta anidar JSX
function useMousePosition() {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const handler = (e: MouseEvent) => setPosition({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', handler);
    return () => window.removeEventListener('mousemove', handler);
  }, []);
  return position;
}
```

Variante habitual: una prop `renderItem` o `renderRow` en listas y tablas genéricas.

---

## Compound Components

**Cuándo sí:**
- Un componente tiene sub-partes que comparten estado implícito y se benefician de una API declarativa tipo HTML (`<Tabs><Tabs.List>…</Tabs.List></Tabs>`), evitando pasar props de coordinación a mano.

**Cuándo no:**
- Solo hay 1–2 sub-elementos sin estado compartido: eso son props normales.

```tsx
type TabsContextValue = {
  activeTab: string;
  setActiveTab: (id: string) => void;
};
const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext() {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error('Tabs.* debe usarse dentro de <Tabs>');
  return ctx;
}

function Tabs({ defaultTab, children }: { defaultTab: string; children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState(defaultTab);
  return <TabsContext value={{ activeTab, setActiveTab }}>{children}</TabsContext>;
}

Tabs.List = function TabsList({ children }: { children: React.ReactNode }) {
  return <div role="tablist">{children}</div>;
};

Tabs.Tab = function TabsTab({ id, children }: { id: string; children: React.ReactNode }) {
  const { activeTab, setActiveTab } = useTabsContext();
  return (
    <button type="button" role="tab" aria-selected={activeTab === id} onClick={() => setActiveTab(id)}>
      {children}
    </button>
  );
};

Tabs.Panel = function TabsPanel({ id, children }: { id: string; children: React.ReactNode }) {
  const { activeTab } = useTabsContext();
  return activeTab === id ? <div role="tabpanel">{children}</div> : null;
};

// <Tabs defaultTab="a">
//   <Tabs.List><Tabs.Tab id="a">A</Tabs.Tab><Tabs.Tab id="b">B</Tabs.Tab></Tabs.List>
//   <Tabs.Panel id="a">Contenido A</Tabs.Panel>
//   <Tabs.Panel id="b">Contenido B</Tabs.Panel>
// </Tabs>
```

> React 19 permite `<Context value={…}>` directamente; en versiones anteriores usa `<Context.Provider>`. Antes de crear tu propio compound, revisa si la librería de UI del proyecto (ver `project-profile`) ya trae uno (Dialog, Tabs, DropdownMenu…).

---

## Unión discriminada en lugar de flags booleanos

Una batería de booleanos que se excluyen entre sí (`isEdit`, `isView`, `isCompact`) permite estados imposibles. Modela las variantes con una unión.

```tsx
// ❌ ¿Qué pasa con isEdit && isView?
type FormProps = { isEdit?: boolean; isView?: boolean; item?: Product };

// ✅ Cada variante declara lo que necesita
type ProductFormProps =
  | { mode: 'create' }
  | { mode: 'edit'; product: Product }
  | { mode: 'view'; product: Product };
```

Si las variantes además comparten sub-partes con estado, combínalo con Compound Components.

---

## Checklist antes de entregar

- [ ] Identificaste el síntoma antes de elegir el patrón (no por costumbre).
- [ ] Si el componente maneja un valor de negocio (formulario), es controlado.
- [ ] El estado de UI efímero no se controló innecesariamente.
- [ ] No hay Control Props, Render Props ni Compound Components sin un caso de uso que lo exija.
- [ ] La lógica de estado o efectos reutilizable vive en un custom hook, no repetida en componentes.
- [ ] Páginas o contenedores separan el origen de los datos de la presentación cuando el tamaño lo justifica.
- [ ] Variantes excluyentes modeladas con unión discriminada, no con flags booleanos.
- [ ] Ningún componente se define dentro de otro componente.
