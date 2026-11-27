# Listas y rendimiento móvil en detalle

Léelo al construir o revisar una lista, un scroll infinito, o al investigar jank, arranque lento o consumo de red.

---

## 1. `FlatList` bien configurada

```tsx
const renderItem = useCallback(
  ({ item }: { item: Product }) => <ProductRow product={item} onPress={handleOpenProduct} />,
  [handleOpenProduct]
);

const keyExtractor = useCallback((item: Product) => String(item.id), []);

<FlatList
  data={products}
  renderItem={renderItem}
  keyExtractor={keyExtractor}
  ItemSeparatorComponent={ListSeparator}
  ListHeaderComponent={header}
  ListEmptyComponent={<ListEmptyState message="Aún no tienes productos." />}
  ListFooterComponent={footer}
  contentContainerStyle={styles.listContent}
  refreshControl={
    <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.primary} />
  }
  onEndReached={loadMore}
  onEndReachedThreshold={0.4}
  initialNumToRender={10}
  windowSize={7}
  removeClippedSubviews
/>
```

| Regla | Por qué |
|---|---|
| `.map()` solo para listas fijas y cortas (< ~10, no scrolleables) | Sin virtualización monta todo de golpe |
| `keyExtractor` con id estable, nunca el índice | Con índice, insertar o filtrar remonta toda la lista |
| `renderItem` y `keyExtractor` estables | Referencias nuevas invalidan la virtualización |
| Fila en `React.memo` con props estables | Evita re-render de filas no afectadas |
| `getItemLayout` si la altura de fila es fija | Elimina la medición al hacer scroll |
| Nunca `FlatList` dentro de `ScrollView` del mismo eje | Rompe la virtualización |
| `ListEmptyComponent` siempre | El estado vacío es obligatorio |
| Nada costoso dentro de `renderItem` | Formatea o deriva antes, en el hook o en un `useMemo` |
| Sin objetos de estilo literales en `renderItem` | Un objeto nuevo por fila y por render |

## 2. `FlashList`

`@shopify/flash-list` recicla celdas y rinde mejor con miles de filas o filas complejas. Úsala si el proyecto ya la tiene o si una medición lo justifica; no la añadas como dependencia sin necesidad real.

- Con FlashList no uses `key` dentro de la fila ni estado local que dependa de la identidad de la celda: se reciclan.
- Declara `getItemType` cuando hay filas heterogéneas.

## 3. Scroll infinito

- `onEndReached` se dispara varias veces por scroll: el hook ignora la llamada si ya hay una página en vuelo o si no hay más páginas.
- Un error en la página siguiente se muestra en el pie con "Reintentar". `onEndReached` **no** reintenta mientras ese error esté visible: el cambio de altura del pie vuelve a dispararlo y entra en bucle de red.
- Al cambiar un filtro, `page` vuelve a 1 y se descartan las respuestas de queries anteriores (contador de generación o `AbortController`).
- El total se lee del `meta` del backend, nunca de `data.length`.
- Tras borrar o insertar filas localmente, la página siguiente compensa el corrimiento (releer la página o recargar en silencio).
- Una recarga silenciosa que falla con filas a la vista conserva la lista y avisa; no la sustituye por una pantalla de error.

## 4. Animación y gestos

- `react-native-reanimated` para animaciones de interacción (corren en el hilo de UI); `LayoutAnimation` para expandir/colapsar simple.
- Con la API `Animated` de RN, siempre `useNativeDriver: true` cuando la propiedad lo admite.
- Respeta "reducir movimiento" (`useReducedMotion` de Reanimated o `AccessibilityInfo`) en animaciones prominentes.
- Nunca trabajo pesado en el hilo JS durante un gesto o un scroll.

## 5. Imágenes

- `expo-image` con `contentFit`, `placeholder` y `transition`; caché en disco por defecto.
- Dimensiona el contenedor; no cargues imágenes remotas a resolución mucho mayor que su caja.
- Comprime al subir (`quality` 0.7–0.8) salvo requisito explícito del backend.

## 6. Red y arranque

- Peticiones independientes en paralelo con `Promise.all`; nada de cascadas evitables.
- Debounce en búsquedas por texto (300–500 ms) y un mínimo de caracteres si el backend lo pide.
- Imports por función (`import debounce from "lodash/debounce"`), nunca la librería completa.
- Módulos pesados u opcionales con carga perezosa.
- Un efecto con dependencias inestables (objeto de query recreado en cada render) es un bucle de peticiones sobre datos móviles: memoiza la query o depende de sus campos primitivos.
