# expo-router en detalle: grupos, layouts, rutas y navegación

Léelo al crear un route group, un `_layout.tsx`, una ruta nueva o al decidir dónde registrar una pantalla.

---

## 1. Layout raíz

```tsx
// app/_layout.tsx
export default function RootLayout() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </ThemeProvider>
    </AuthProvider>
  );
}
```

```tsx
// app/index.tsx — redirección inicial
export default function Index() {
  const { isAuthReady, isAuthenticated, user } = useAuth();
  if (!isAuthReady) return null;
  if (!isAuthenticated || !user) return <Redirect href="/(auth)/Login" />;
  return <Redirect href={homeHrefForRole(user.role)} />;
}
```

El mapa rol → home vive en un helper (`utils/` o `constants/`), no repetido en varias pantallas.

---

## 2. Guard por grupo

La protección real está en el `_layout.tsx` de cada grupo (ver SKILL §3.1). Puntos que se olvidan:

- `isAuthReady === false` → `null`. Devolver `<Redirect>` en ese estado pinta Login durante un instante en cada arranque.
- El guard compara el **rol esperado del grupo**, no solo `isAuthenticated`: un usuario de otro rol no debe entrar escribiendo la ruta.
- Providers que solo tienen sentido con sesión (notificaciones, tiempo real, permisos del plan) se montan **dentro** del guard, una vez por grupo.

---

## 3. Tabs, pagers y rutas fuera de la barra

- `Tabs` de expo-router admite `href: null` para una ruta que existe pero no aparece en la barra.
- Un pager deslizable (`material-top-tabs` u otro navegador personalizado) puede **no** admitir `href: null`. En ese caso una pantalla que debe ser ruta pero no entrar en el deslizamiento va:
  - como pantalla de `Stack` en una carpeta hermana (`settings/`, `{feature}/`), con su `_layout.tsx` si tiene varias pantallas;
  - y una página del pager sin botón en la barra se omite en el componente de barra personalizado (lista de rutas ocultas), no con `href: null`.
- Máximo 5 destinos en la barra; el resto, stacks.
- El patrón concreto de cada proyecto (qué grupo usa `Tabs`, cuál un pager, cómo se ocultan rutas) va en su `project-profile`.

```tsx
// app/(user)/_layout.tsx
<Stack screenOptions={{ headerShown: false }}>
  <Stack.Screen name="(tabs)" />
  <Stack.Screen name="settings" />
  <Stack.Screen name="orders" />
</Stack>
```

Un stack por feature (`orders/index.tsx`, `orders/form.tsx`, `orders/[id].tsx`) mantiene las rutas de detalle y formulario fuera de la barra.

---

## 4. Navegación tipada

```tsx
import { Link, router, useLocalSearchParams } from "expo-router";

<Link href="/(user)/settings">Ajustes</Link>;

router.push(orderDetailHref(order.id));   // helper en utils/orderRoutes.ts
router.replace("/(auth)/Login");          // tras logout: Login no queda en el stack
router.back();
router.dismissTo(orderListHref());        // vuelve a una ruta ya presente en el stack

const { id } = useLocalSearchParams<{ id: string }>();
const orderId = Number(id);               // los params SIEMPRE llegan como string
```

- `typedRoutes` valida las rutas en compilación; un helper por feature centraliza los `href` con params.
- `router.dismissTo` reemplaza los params de la ruta destino: pásalos todos de nuevo.
- `router.setParams` para estado de la pantalla que debe vivir en la URL (pestaña o tipo seleccionado), así sobrevive a la navegación y a los deep links.
- Valida el id parseado (`Number.isFinite`, `> 0`) y muestra "no encontrado" si no es válido.
- Rutas de vuelta (`?returnTo=`) con valores de una unión literal, nunca una ruta arbitraria.

---

## 5. Pantallas que no se desmontan

`Tabs` y pagers mantienen montadas las pantallas. Consecuencias:

- Un efecto de carga en el montaje solo corre una vez: si los datos deben refrescarse al volver, usa `useFocusEffect` o el `refreshKey` global.
- Las recargas silenciosas no deben sustituir la vista por un error si ya hay datos a la vista: conserva los datos y muestra un aviso.

---

## 6. Modales y navegación (Fabric en Android)

Cerrar un `Modal` (diálogo, overlay de estado, hoja) y en el mismo commit navegar (`back`, `dismissTo`, `replace`, `push`) o montar otro `Modal` puede crashear Fabric en Android (`addViewAt … The specified child already has a parent`). Cierra primero y difiere el segundo paso un frame con el helper del proyecto (`afterModalClose(fn)` o equivalente, basado en `requestAnimationFrame`).

- Si el paso diferido abre un `Modal`, protégelo con `mountedRef`.
- Si navega, protégelo contra el doble toque.

---

## 7. Deep links y notificaciones

- El `scheme` de la app (en `app.json` / `app.config.*`) define los deep links; cambiarlo es una decisión de configuración, no de una feature.
- Abrir una pantalla desde una notificación usa un helper rol → ruta y un param de origen (`?from=notification`) para que la pantalla de destino sepa adónde volver si el recurso ya no existe (404).
