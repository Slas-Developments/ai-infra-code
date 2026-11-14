---
name: rn-best-practices
description: Convenciones de calidad para React Native + Expo + TypeScript estricto. Cubre tipado, StyleSheet con factory por tema, componentes y elementos táctiles, listas y rendimiento móvil, teclado y safe areas, formularios controlados, permisos e imágenes, diferencias iOS/Android y notas de la New Architecture. Aplícala al escribir o revisar cualquier componente, hook o pantalla móvil.
argument-hint: "componente, hook o pantalla a construir o revisar"
---

# Buenas prácticas de React Native + Expo + TypeScript

Complementa a `slas-mobile:rn-architecture` (dónde va cada cosa) con **cómo escribir el código**. Los nombres concretos del proyecto (hook del tema, primitivos de UI, helpers) están en su `project-profile`.

> Aquí no existe el DOM: nada de `window`, `document`, `localStorage`, `File`, `alert()`, `className`, `onClick` ni `onMouseEnter`. Si un patrón web no tiene equivalente nativo, cámbialo; no lo simules.

---

## 1. TypeScript estricto

`strict: true`. **Cero `any`** (`: any`, `as any`, `<any>`).

- Tipos de dominio en el archivo de tipos de la entidad (`interfaces/` o `types/`), nunca inline en pantallas.
- Props con `type` o `interface` nombrada; no `React.FC`, tipa el parámetro.
- `unknown` + type guard cuando el tipo es genuinamente desconocido (respuestas de error, `catch`).
- `import type { … }` para imports que solo son tipos.
- Uniones literales para estados del backend (`"active" | "inactive"`), no `string` suelto. Una tupla `as const` como fuente y el tipo derivado de ella.
- Decimales del backend (montos, tasas) se conservan como string; no los operes con `Number`/`parseFloat` si el cálculo es del backend.
- El único cast admitido es el inevitable y comentado (p. ej. `RNFile` en `FormData`).

### Wire vs. form

El backend devuelve estructuras anidadas y nullables; un formulario necesita estructuras planas y no nullables. Dos tipos distintos y una función pura de mapeo que llama el hook. Nunca pases un objeto wire a un formulario ni un objeto form a un componente de solo lectura. Detalle en `slas-mobile:rn-architecture`.

### Tipado de estilos

```ts
import type { StyleProp, TextStyle, ViewStyle } from "react-native";

type CardProps = {
  title: string;
  style?: StyleProp<ViewStyle>;       // override desde el padre
  titleStyle?: StyleProp<TextStyle>;
  onPress?: () => void;
  children?: React.ReactNode;
};
```

---

## 2. Estilos: `StyleSheet` con factory por tema

Un `makeStyles(theme)` a nivel de módulo, memoizado en el componente:

```tsx
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/hooks/useTheme";           // hook real: ver project-profile
import type { ThemeColors } from "@/constants/theme";

export function ProductCard({ name, price }: ProductCardProps) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{name}</Text>
      <Text style={styles.price}>{price}</Text>
    </View>
  );
}

const makeStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: StyleSheet.hairlineWidth,
      borderRadius: 12,
      padding: 16,
      gap: 8,
    },
    title: { color: theme.text, fontSize: 16, fontWeight: "600" },
    price: { color: theme.textMuted, fontSize: 14 },
  });
```

Reglas:

- **Sin objetos de estilo inline.** `style={{ padding: 16 }}` crea un objeto por render y rompe la memoización de los hijos. Excepción: un valor genuinamente dinámico, combinado en array: `style={[styles.bar, { width: `${pct}%` }]}`.
- **Sin hex hardcodeados.** Todo color sale de los tokens del tema; los colores de estado (error, éxito, aviso, info) de su constante propia del proyecto. Ver `slas-mobile:ux-ui-mobile`.
- **El tema se lee con el hook del proyecto.** Si el modo lo controla la app, importar `useColorScheme` de `react-native` ignora la elección del usuario.
- **`gap`** en contenedores flex en lugar de márgenes entre hermanos.
- **`StyleSheet.hairlineWidth`** para bordes finos.
- `makeStyles` al final del archivo, después del componente.
- Respeta la convención del componente vecino: algunos primitivos reciben `styles` o `theme` por props en lugar de leer el tema.

---

## 3. Componentes

- **Menos de ~200 líneas.** Si crece, extrae sub-componentes a `components/{Feature}/`.
- Una responsabilidad: card ≠ formulario ≠ lista ≠ pantalla.
- PascalCase para componente y archivo; el archivo se llama como lo que exporta.
- `export default` **solo** en archivos de `app/`; named exports en `components/`.
- **Nunca definas un componente dentro de otro**: se remonta en cada render y pierde el estado (en una lista, remonta cada fila).
- Sin mutación directa de estado (`arr.push`, `obj.x = y`): siempre valores nuevos.
- Todo texto dentro de `<Text>`; un string suelto en un `<View>` lanza error.
- Antes de crear un botón, campo, card, diálogo, hoja, skeleton o estado vacío, busca el primitivo existente en `components/ui/` y extiéndelo por props.

### Elementos táctiles

```tsx
<Pressable
  onPress={onSave}
  disabled={isSaving}
  hitSlop={8}
  accessibilityRole="button"
  accessibilityLabel="Guardar cambios"
  accessibilityState={{ disabled: isSaving, busy: isSaving }}
  style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
>
  <Text style={styles.buttonText}>Guardar</Text>
</Pressable>
```

- `Pressable` sobre `TouchableOpacity` en código nuevo; nunca `TouchableWithoutFeedback` para botones.
- Área táctil mínima **44×44 pt**; `hitSlop` en iconos pequeños.
- Feedback visual en `pressed`.

---

## 4. Listas y rendimiento móvil

Resumen; reglas completas, FlashList, paginación e imágenes en [references/lists-performance.md](references/lists-performance.md). Léelo al construir o revisar cualquier lista o al investigar jank.

- Datos remotos o que crecen → `FlatList` (o `FlashList` si el proyecto la usa). `.map()` solo para listas fijas y cortas.
- `keyExtractor` con id estable, nunca el índice si la lista se reordena, filtra o pagina.
- `renderItem` estable (`useCallback`) y fila en `React.memo` cuando la lista es larga o las filas son costosas.
- Nunca una `FlatList` dentro de un `ScrollView` del mismo eje: usa `ListHeaderComponent` / `ListFooterComponent`.
- `ListEmptyComponent` siempre; `RefreshControl` con `refreshing` propio.
- Animaciones con Reanimated (hilo de UI) o `useNativeDriver`; nunca `setState` por frame.
- `expo-image` para imágenes remotas (caché, placeholder, transición).
- Peticiones independientes en paralelo (`Promise.all`); imports de librerías por función, no completas.

### Memoización

Si el **React Compiler** está activo (ver `project-profile`), no llenes el código de `useMemo` / `useCallback` defensivos. Se justifican en:

- props pasadas a un componente en `React.memo`;
- `renderItem` / `keyExtractor`;
- `makeStyles(theme)`;
- cálculos realmente costosos (filtrar catálogos grandes);
- funciones en las dependencias de un efecto que abre algo nativo (una identidad nueva por render lo reabre en bucle).

Sin React Compiler aplica el mismo criterio: memo cuando hay un consumidor que lo aprovecha, no por costumbre.

---

## 5. Teclado, safe areas y layout

```tsx
const insets = useSafeAreaInsets();

<KeyboardAvoidingView
  style={styles.flex}
  behavior={Platform.OS === "ios" ? "padding" : undefined}
>
  <ScrollView
    contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
    keyboardShouldPersistTaps="handled"
  >
    {/* campos */}
  </ScrollView>
</KeyboardAvoidingView>
```

- Si el proyecto tiene un envoltorio de pantalla o de formulario (teclado, safe areas, footer), úsalo en vez de montar esto a mano.
- `flex: 1` equivale a "ocupar el alto disponible"; no existe `100vh`.
- Safe areas con `useSafeAreaInsets()` de `react-native-safe-area-context`. Con edge-to-edge en Android el contenido llega bajo la barra de navegación si no se compensa.
- `keyboardShouldPersistTaps="handled"` en todo scroll con inputs, o el primer toque solo cierra el teclado.
- `flexDirection` es `column` por defecto.
- No hay `position: fixed`: `position: "absolute"` dentro de un contenedor con `flex: 1`.
- Android recorta lo que sale del padre: badges y sombras que sobresalen necesitan otro layout.
- Padding inferior de listas y scrolls: `insets.bottom` + margen, para no quedar bajo el tab bar o el indicador de inicio.

---

## 6. Formularios controlados

- El estado del formulario vive en el hook de la feature; el campo es **controlado** (`value` + `onChangeText`) y sin estado propio del valor.
- Usa los **primitivos de campo** del proyecto (texto, select, fecha) en lugar de `TextInput` crudos: ya resuelven label, error por campo, `placeholderTextColor`, accesibilidad y contraseña con ojo.
- Error del 422 debajo de su campo: `error={getErrorMessage("email")}`.
- Botón de envío deshabilitado y con indicador mientras se guarda.
- Encadena el foco con refs y `returnKeyType="next"` / `onSubmitEditing`.

Configura el teclado según el dato:

| Campo | Props |
|---|---|
| Email | `keyboardType="email-address"` `autoCapitalize="none"` `autoCorrect={false}` `autoComplete="email"` `textContentType="emailAddress"` |
| Contraseña | `secureTextEntry` `autoCapitalize="none"` `textContentType="password"` (o `newPassword`) |
| Teléfono | `keyboardType="phone-pad"` `textContentType="telephoneNumber"` |
| Numérico | `keyboardType="number-pad"` (entero) o `"decimal-pad"` |
| Multilínea | `multiline` + `textAlignVertical="top"` |

- Fechas con `@react-native-community/datetimepicker` (o el primitivo del proyecto); selects con el picker o la hoja del proyecto. iOS y Android se comportan distinto: verifica ambos.
- Selects dependientes se limpian en cascada en el mismo setter y se muestran deshabilitados mientras el padre esté vacío.

---

## 7. Permisos, imágenes y media

```ts
const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
if (!granted) {
  setLocalError("Habilita el acceso a tus fotos para cambiar la imagen.");
  return;
}

const result = await ImagePicker.launchImageLibraryAsync({
  mediaTypes: ["images"],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.8,                         // la red móvil es el cuello de botella
});
if (result.canceled) return;
```

- Nunca asumas el permiso; el rechazo se muestra en pantalla junto al campo, con un mensaje accionable (y, si aplica, un enlace a Ajustes con `Linking.openSettings()`).
- iOS pregunta una sola vez: no repitas el diálogo en cada pantalla tras un "No".
- Un flag `isPicking` evita el doble toque que abre dos pickers.
- Convierte el asset a `RNFile` antes de pasarlo al service.
- Rutas relativas de imágenes del backend se componen con la base de imágenes de `config/env.ts` o del contexto que la exponga.
- Compartir archivos con `expo-sharing`; descargas a la caché de `expo-file-system`, limpiando lo anterior.
- HTML remoto en un `WebView` es contenido no confiable: CSP restrictiva y sin navegación.
- Módulos nativos opcionales (notificaciones, sockets) que pueden faltar en Expo Go o en un dev build antiguo se cargan con `require` perezoso en **un solo** archivo que los encapsula.

---

## 8. Diferencias de plataforma

```ts
const elevated = Platform.select({
  ios: { shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  android: { elevation: 4 },
  default: {},
});
```

- Sombras: `shadow*` en iOS **y** `elevation` en Android (con `backgroundColor` explícito, o no se dibuja). En modo oscuro, separa capas con borde.
- Sufijos de archivo (`.ios.tsx`, `.android.tsx`, `.web.tsx`) cuando diverge la implementación, no solo un valor.
- Si existe target web, evita APIs solo nativas sin fallback en componentes compartidos.
- Botón atrás de Android: todo `Modal` define `onRequestClose`.
- Pickers, teclado y ripple se comportan distinto: verifica en ambos.

---

## 9. New Architecture (Fabric + TurboModules)

Resumen; detalle en [references/new-architecture.md](references/new-architecture.md). Léelo al añadir una librería nativa o al ver un crash solo en Android.

- Toda dependencia con código nativo debe soportar la New Architecture y se instala con `npx expo install` (versión compatible con el SDK), no con la última de npm.
- **Cerrar un `Modal` y navegar o abrir otro `Modal` en el mismo commit** crashea Fabric en Android: cierra primero y difiere el segundo paso un frame con el helper del proyecto.
- Una librería nativa nueva exige un dev build nuevo; Expo Go solo abre proyectos de su propio SDK.

---

## 10. Accesibilidad

- `accessibilityRole` + `accessibilityLabel` en todo elemento interactivo sin texto visible.
- `accessibilityState={{ disabled, selected, checked, busy, expanded }}` con el estado real.
- `accessibilityRole="header"` en títulos de pantalla y sección.
- Respeta el escalado de fuente: `minHeight` + padding, nunca `height` fijo en contenedores de texto.
- Avisos dinámicos importantes anunciados al lector de pantalla (`AccessibilityInfo.announceForAccessibility`).

---

## 11. Errores y logging

- Errores de red y validación se manejan en el hook, nunca en el componente.
- Un `catch` que solo hace `console.log` deja al usuario sin feedback: siempre un estado de error en pantalla con los componentes de aviso del proyecto. `Alert.alert` ignora el tema.
- `finally { setLoading(false) }` sin excepciones.
- Sin `console.log` en código entregado; nunca loguees tokens, usuarios ni payloads con datos personales.

---

## Checklist

**TypeScript**
- [ ] Cero `any`; props con tipo nombrado; uniones literales para estados
- [ ] Wire y form separados, mapeo en el hook
- [ ] Tipos limpios (`tsc --noEmit` o el comando del `project-profile`)

**Estilos y componentes**
- [ ] `makeStyles(theme)` + `useMemo`; sin estilos inline literales ni hex hardcodeados
- [ ] Tema leído con el hook del proyecto
- [ ] Sin componentes definidos dentro de otros; menos de ~200 líneas
- [ ] Textos en `<Text>`; `Pressable` ≥ 44 pt con feedback
- [ ] Primitivos existentes reutilizados

**Rendimiento**
- [ ] Listas virtualizadas con `keyExtractor` estable; sin `FlatList` en `ScrollView` del mismo eje
- [ ] Memo solo donde hay un consumidor que lo aprovecha
- [ ] Animaciones en el hilo de UI; imágenes con caché y comprimidas al subir

**UX móvil**
- [ ] Teclado (`KeyboardAvoidingView`, `keyboardShouldPersistTaps`, `keyboardType` por campo)
- [ ] Safe areas e inset inferior
- [ ] Estados loading / vacío / error / éxito
- [ ] Permisos solicitados y rechazo manejado en pantalla
- [ ] Accesibilidad declarada (rol, label, estado)
- [ ] Sombras y comportamiento verificados en iOS y Android; Modal + navegación en dos pasos

---

## Tarea

$ARGUMENTS
