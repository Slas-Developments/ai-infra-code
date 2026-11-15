# Review de componentes, rutas y renderizado en detalle

Léelo si el diff añade o cambia componentes, layouts de `app/` o listas.

---

## 1. Capas de componentes

De genérico a específico; la dependencia va en un solo sentido:

```
components/ui/   →  components/forms/  →  components/{Feature}/  →  app/(grupo)/{Screen}
(primitivos)        (layout de form)      (compuestos)               (rutas)
```

- 🔴 ¿Un primitivo de `ui/` recibe algo que no sea por props: fetch, service, hook de feature, contexto de dominio (auth, sesión, plan)? Los primitivos no saben de qué entidad son.
- 🔴 ¿Un componente importa de un nivel más específico (primitivo → feature, compuesto → pantalla de `app/`)?
- 🔴 ¿Componente nuevo que duplica un primitivo? Antes de aprobar un input, select, botón, card, diálogo, hoja, date picker, skeleton o estado vacío, busca en `components/ui/` y `components/forms/` (los nombres reales están en el `project-profile`). Si existe y no encaja, se extiende por props o slots; no se clona.
- 🔴 ¿`TextInput` crudo en un formulario nuevo teniendo los primitivos de campo?
- 🔴 ¿Componente reutilizable o helper dentro de `app/`?
- 🟡 ¿La pantalla define sub-componentes inline en lugar de importar y componer?
- 🟡 ¿Componente de más de ~200 líneas mezclando datos, negocio y presentación?
- 🟡 ¿Convenciones de nombres mezcladas dentro de la misma feature sin migrarla entera?
- 🟡 ¿Archivos renombrados o movidos sin necesidad (ruido y riesgo de romper imports `@/`)?

## 2. Rutas y navegación (expo-router)

- 🔴 ¿Route group nuevo sin guard de rol en su `_layout.tsx`? La redirección de `app/index.tsx` no protege el grupo.
- 🔴 ¿El guard devuelve `<Redirect>` mientras `isAuthReady` es `false`?
- 🔴 ¿Pantalla añadida a un pager o tab bar donde no debe aparecer, sin el mecanismo del proyecto (stack hermano, `href: null` si el navegador lo admite, lista de rutas ocultas)?
- 🔴 ¿Rutas como strings armados a mano en lugar de rutas tipadas o helpers de rutas?
- 🔴 ¿`router.push` tras login o logout (Login queda en el stack) donde correspondía `replace`?
- 🔴 ¿`router.dismissTo` sin repetir los params de la ruta destino (los reemplaza)?
- 🔴 ¿Params de `useLocalSearchParams` usados sin convertir ni validar?
- 🟡 ¿Pantalla nueva sin `title` u opciones de header coherentes con sus hermanas?

## 3. Composición

- 🔴 ¿Batería de booleanos excluyentes? → unión discriminada, `variant` o compound.
- 🔴 ¿Compound component sin error claro fuera del provider, o con `value` sin memoizar?
- 🔴 ¿Navegación entre pantallas resuelta con un compound de UI en lugar de rutas?
- 🟡 ¿Función de render donde bastaba `children` (o al revés)?
- 🟡 ¿Componente controlado que no admite uso no controlado (o viceversa) cuando ambos usos ya existen?
- 🟡 ¿Lógica duplicada entre hermanos que pedía un custom hook?
- 🟡 ¿Slot renderizado con `&&` sobre un valor que puede ser `0` o `""` (crash "Text strings must be rendered within a <Text>")?
- 🟡 ¿Componente con variantes que no acepta `style` del consumidor al final del array?

## 4. Listas

- 🔴 ¿Datos remotos con `.map()` en un `ScrollView`?
- 🔴 ¿`FlatList` dentro de un `ScrollView` del mismo eje?
- 🔴 ¿`keyExtractor` con índice en una lista que se reordena, filtra o pagina?
- 🔴 ¿`renderItem` inline que define un componente nuevo por render, o con objetos de estilo literales?
- 🔴 ¿Sin `ListEmptyComponent` ni estado vacío equivalente?
- 🟡 ¿Filas de altura fija sin `getItemLayout`?
- 🟡 ¿Fila costosa sin `React.memo` en una lista larga?
- 🟡 ¿Cálculo costoso dentro de `renderItem`?

## 5. Modales y overlays

- 🔴 ¿Se cierra un `Modal` (diálogo, overlay de resultado, hoja, picker modal) y en el mismo handler se navega o se abre otro `Modal` sin diferir el segundo paso con el helper del proyecto? Crash de Fabric en Android (`addViewAt … The specified child already has a parent`).
- 🔴 ¿El paso diferido abre un `Modal` sin guarda `mountedRef`, o navega sin guarda contra el doble toque?
- 🔴 ¿`Modal` sin `onRequestClose`?
- 🟡 ¿Estado de la confirmación en la pantalla en lugar del hook?
