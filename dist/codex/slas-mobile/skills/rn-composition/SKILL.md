---
name: rn-composition
description: "Patrones de composición de componentes en React Native (Custom Hooks, Container/Presenter, controlados y no controlados, Control Props, Render Props, Compound Components, Slots con props de tipo elemento y variantes de estilo). Explica cuándo usar cada uno y cuándo no, con ejemplos nativos. Consúltala antes de diseñar o refactorizar cualquier componente."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-mobile:rn-composition — no editar -->

# Patrones de composición en React Native

Antes de construir o refactorizar un componente, identifica qué patrón encaja. **No apliques un patrón por costumbre**: cada sección dice cuándo sí y cuándo no.

Los patrones son los de React; en React Native cambian el vocabulario y las restricciones: `View` / `Text` / `Pressable` en vez de `div` / `span` / `button`, `StyleProp<ViewStyle>` en vez de `className`, `onPress` en vez de `onClick`, sin texto suelto fuera de `<Text>` y sin CSS en cascada.

Los ejemplos largos (campo de fecha controlado, segmented control con Control Props, tabs compuestas, botón con variantes) están en [references/patterns-examples.md](references/patterns-examples.md). Léelo cuando vayas a implementar uno de esos patrones.

Los nombres de primitivos reales del proyecto (campos, botón, pantalla, listado) están en su `project-profile`: si ya existe un primitivo con el patrón que necesitas, extiéndelo.

En los ejemplos, `useStyles(makeStyles)` abrevia el patrón de `rn-best-practices`: leer el tema con el hook del proyecto y `useMemo(() => makeStyles(theme), [theme])`.

---

## 1. Custom Hooks

**Cuándo sí**
- Lógica de estado o efectos que se repite en más de un componente.
- Lógica de un solo uso que ensucia el componente: el hook de feature (`use{Feature}`) es el caso por defecto.
- Quieres probar la lógica sin montar el árbol nativo.

**Cuándo no**
- Lógica trivial y de un solo uso: extraerla es indirección sin beneficio.

```ts
export function useDisclosure(defaultOpen = false) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);
  return { isOpen, open, close, toggle };
}
```

En RN, lo que en web sería un listener de `window` es una **suscripción nativa que exige cleanup**:

```ts
export function useAppState() {
  const [state, setState] = useState(AppState.currentState);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", setState);
    return () => subscription.remove();
  }, []);
  return state;
}
```

Lo mismo con `Keyboard`, `Dimensions`, `Linking` y `NetInfo`.

---

## 2. Container / Presenter

En la arquitectura móvil SLAS el patrón está institucionalizado: **el hook es el container de datos; la pantalla de `app/` conecta hook, navegación y presentación; los componentes de `components/{Feature}/` presentan**.

**Cuándo sí**
- Separar "de dónde vienen los datos" de "cómo se ven": toda pantalla con red.
- El mismo dato se presenta de varias formas (lista y tarjetas, resumen y detalle).
- Quieres probar la UI con datos falsos sin mockear el cliente HTTP.

**Cuándo no**
- Un componente presentacional pequeño y de un solo uso: no fuerces la división desde el inicio.

```tsx
// Presenter: solo props, sin estado de datos ni red
type ProductListViewProps = {
  products: Product[];
  loading: boolean;
  onSelect: (id: number) => void;
};

export function ProductListView({ products, loading, onSelect }: ProductListViewProps) {
  const styles = useStyles(makeStyles);
  if (loading) return <LoadingState />;
  return (
    <FlatList
      data={products}
      keyExtractor={(product) => String(product.id)}
      renderItem={({ item }) => <ProductRow product={item} onPress={onSelect} />}
      ListEmptyComponent={<ListEmptyState message="No hay productos registrados." />}
      contentContainerStyle={styles.content}
    />
  );
}

// Container: la ruta conecta el hook con el presenter y decide la navegación
export default function ProductsScreen() {
  const { items, loading } = useProductList();
  const handleSelect = useCallback((id: number) => router.push(productDetailHref(id)), []);
  return <ProductListView products={items} loading={loading} onSelect={handleSelect} />;
}
```

La navegación es del container, no del hook ni del presenter.

---

## 3. Componentes controlados

**Cuándo sí**
- El valor es fuente de verdad del padre: campos de formulario, filtros, wizards cuyo valor se envía o valida fuera.

**Cuándo no**
- Nadie fuera del componente necesita leer ni fijar el valor.

Regla: el **valor** no se duplica en estado interno. El estado de UI efímero (picker abierto, foco) sí puede ser interno.

```tsx
// ❌ Duplica la fuente de verdad: se desincroniza cuando el padre resetea el formulario
export function NameField({ value, onChange }: NameFieldProps) {
  const [internal, setInternal] = useState(value);
  return <TextInput value={internal} onChangeText={setInternal} />;
}
```

Ejemplo completo de campo de fecha controlado con picker nativo: [references/patterns-examples.md §1](references/patterns-examples.md).

---

## 4. Componentes no controlados

**Cuándo sí**
- Estado puramente de interacción que el padre no necesita: acordeón expandido, tab interna, menú abierto.

**Cuándo no**
- Si es previsible que el padre necesite leer o forzar ese estado, usa Control Props desde el inicio.

```tsx
export function Collapsible({ title, defaultOpen = false, children }: CollapsibleProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const styles = useStyles(makeStyles);

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsOpen((open) => !open);
  };

  return (
    <View style={styles.container}>
      <Pressable onPress={toggle} style={styles.header}
        accessibilityRole="button" accessibilityState={{ expanded: isOpen }}>
        <Text style={styles.title}>{title}</Text>
      </Pressable>
      {isOpen && <View style={styles.body}>{children}</View>}
    </View>
  );
}
```

---

## 5. Control Props (controlado opcional)

El mismo componente funciona standalone (estado interno) o controlado por el padre, sin duplicar implementación, con un `useControllableState`.

**Cuándo sí**
- Un componente reutilizable debe servir tanto simple como integrado en un formulario controlado, y **ambos usos existen**.

**Cuándo no**
- En la práctica siempre se usa de una sola forma: no diseñes la doble vía "por si acaso".

Implementación de `useControllableState` y un `SegmentedControl`: [references/patterns-examples.md §2](references/patterns-examples.md).

---

## 6. Render Props

**Cuándo sí**
- Compartir comportamiento dejando libre el renderizado, cuando el JSX debe quedar **anidado dentro** del componente: en RN, gestos y scroll (el hijo vive dentro del `View` que mide o captura).

**Cuándo no**
- Si no hay que anidar, un custom hook es más simple. Prefiere el hook.

```tsx
type ScrollAwareProps = { children: (state: { isScrolled: boolean }) => React.ReactNode };

export function ScrollAware({ children }: ScrollAwareProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  return (
    <ScrollView
      onScroll={(event) => setIsScrolled(event.nativeEvent.contentOffset.y > 8)}
      scrollEventThrottle={16}
    >
      {children({ isScrolled })}
    </ScrollView>
  );
}
```

`FlatList` usa esta forma: `renderItem` es un render prop.

---

## 7. Compound Components

**Cuándo sí**
- Sub-partes que comparten estado implícito y se benefician de una API declarativa, sin pasar props de coordinación a mano.

**Cuándo no**
- Solo hay 1–2 sub-elementos sin estado compartido: eso son props.
- Las sub-partes son **navegación entre pantallas**: usa expo-router (Tabs, Stack), no un compound de UI.

Reglas: estado compartido por Context con `value` memoizado; cada sub-parte lanza un error claro fuera del provider. Ejemplo de `Tabs` internas de una pantalla: [references/patterns-examples.md §3](references/patterns-examples.md).

---

## 8. Slots (props de tipo elemento)

Alternativa ligera al compound cuando solo inyectas piezas fijas en un layout, sin estado compartido. Es el patrón de `FlatList` (`ListHeaderComponent`, `ListEmptyComponent`, `ListFooterComponent`) y el que deben seguir los envoltorios del proyecto: pantalla (`background`, `footer`), listado (`header`, `empty`, `floating`), barra de filtros (`extra`, `actions`).

**Cuándo sí**
- Un contenedor con huecos nombrados: cabecera, acción derecha, pie, estado vacío, zona flotante.
- Quieres extender un componente existente sin reimplementarlo: un envoltorio que mete su botón por el slot `actions` en lugar de copiar la barra.

**Cuándo no**
- Los huecos necesitan leer estado del contenedor → compound con Context (o un render prop si basta un valor).

```tsx
type ScreenSectionProps = {
  title: string;
  headerRight?: React.ReactNode;   // slot
  footer?: React.ReactNode;        // slot
  children: React.ReactNode;
};

export function ScreenSection({ title, headerRight, footer, children }: ScreenSectionProps) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {headerRight}
      </View>
      {children}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}
```

Reglas de slots:

- Tipa el slot como `React.ReactNode` (elemento ya creado) o como `React.ComponentType` si el contenedor debe instanciarlo con props.
- Renderiza condicionalmente sin `&&` sobre valores que pueden ser `0` o `""`: usa ternario con `null`.
- Si un slot afecta al layout (zona flotante sobre una lista), el contenedor mide su alto y reserva espacio para que la última fila no quede debajo.
- Documenta cada slot con un comentario corto en el tipo de props.

---

## 9. Variantes de estilo (el "cva" nativo)

Sin clases CSS, las variantes se resuelven con un mapa de estilos y un array en `style`.

**Cuándo sí**
- Un componente con apariencias predefinidas: `primary` / `secondary` / `destructive`; `sm` / `md`.

**Cuándo no**
- Solo hay una apariencia: no añadas una prop `variant` con un único valor.
- Varios booleanos excluyentes (`isPrimary`, `isDanger`, `isGhost`) → una unión `variant`.

Reglas:

- `variant` y `size` como **uniones literales** con valor por defecto.
- Estilos de variante en el `makeStyles(theme)` con claves predecibles (`variant_primary`, `size_sm`) o mapas tipados `Record<ButtonVariant, ViewStyle>`.
- Orden del array: base → tamaño → variante → estado (`pressed`, `disabled`) → `style` del consumidor **al final**.
- Los `false` del array se ignoran: los condicionales son seguros.
- Ningún tamaño baja de 44 pt de alto táctil, aunque sea `sm`.
- Colores de variante desde tokens del tema y la constante de estados; nunca hex.

Implementación completa de un botón con variantes, tamaños y `loading`: [references/patterns-examples.md §4](references/patterns-examples.md).

---

## 10. Tabla de decisión rápida

| Patrón | Úsalo cuando | Caso típico |
|---|---|---|
| Custom Hook | Lógica de estado/efectos reutilizable o que conviene aislar | `use{Feature}`, listado infinito, `useAppState` |
| Container/Presenter | Separar origen de datos y presentación | Hook + ruta en `app/` + vista en `components/` |
| Controlado | El valor es fuente de verdad externa | Primitivos de campo del formulario |
| No controlado | Estado de UI efímero que el padre no necesita | Acordeón, menú, picker visible |
| Control Props | Debe servir standalone y controlado, y ambos usos existen | Segmented control, select reutilizable |
| Render Props | Comportamiento compartido con JSX anidado | `renderItem`, contenedores de scroll o gesto |
| Compound | Sub-partes con estado compartido, dentro de una pantalla | Tabs internas, formulario por pasos |
| Slots | Huecos fijos en un layout, sin estado compartido | Envoltorios de pantalla, listado y barra de filtros |
| Variantes | Apariencias predefinidas | Botón, badge de estado |

---

## Checklist

- [ ] Identificaste el síntoma antes de elegir el patrón
- [ ] Los valores de negocio están en componentes controlados; el estado de UI efímero no se controla sin necesidad
- [ ] Sin Control Props, Render Props ni Compound sin un caso de uso que lo exija
- [ ] La lógica reutilizable de estado/efectos está en un custom hook
- [ ] Suscripciones nativas (`Keyboard`, `AppState`, `Dimensions`) con `remove()` en el cleanup
- [ ] El `value` de todo Context memoizado; las sub-partes lanzan error fuera del provider
- [ ] Slots tipados y renderizados sin `&&` sobre valores falsy no booleanos
- [ ] Variantes como uniones literales; `style` del consumidor al final del array
- [ ] Los componentes aceptan `style?: StyleProp<ViewStyle>` como escape hatch
- [ ] La navegación entre pantallas usa expo-router, no un compound de UI
- [ ] Sin batería de booleanos excluyentes: unión discriminada o `variant`

---

## Tarea

<argumentos>
