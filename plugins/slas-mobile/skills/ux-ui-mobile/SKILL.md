---
name: ux-ui-mobile
description: Principios de UX/UI para apps móviles nativas con React Native + Expo. Cubre tokens semánticos y modo oscuro por tema, escala tipográfica, espaciado, áreas táctiles, especificaciones de botones, inputs, cards, tab bar y hojas, feedback, estados de carga, vacío, error y éxito, y accesibilidad. Los tokens concretos de cada app viven en su project-profile. Úsala al diseñar, revisar o mejorar cualquier pantalla o componente visual.
argument-hint: "pantalla o componente a diseñar o revisar"
---

# UX/UI móvil nativa

Diseña interfaces consistentes con el sistema de diseño del proyecto, cómodas con el pulgar y correctas en iOS y Android.

> No hay Tailwind, ni clases CSS, ni `dark:`. El estilo se define con `StyleSheet.create` y los colores salen de los **tokens del tema**. Los valores reales (paleta, escalas de marca, colores de estado, fuente) están en la sección **Diseño** del `project-profile`: léela antes de elegir un color.

---

## 1. Tokens: la única fuente de color

El tema expone un objeto de tokens semánticos por modo (`light` / `dark`), leído con el hook del tema del proyecto. Patrón de estilos: `slas-mobile:rn-best-practices` §2.

### Tokens semánticos mínimos

Todo proyecto móvil SLAS debería exponer, con estos nombres u otros equivalentes declarados en su `project-profile`:

| Token | Uso |
|---|---|
| `text` | Texto principal |
| `textMuted` | Texto secundario, labels, ayudas |
| `placeholder` | Placeholder de inputs |
| `background` | Fondo de pantalla |
| `surface` | Cards, hojas, superficies elevadas |
| `surfaceSecondary` | Superficie secundaria, filas alternas, deshabilitado |
| `primary` | Acción principal, elementos activos |
| `primarySoft` | Fondo suave de acento (chips, badges) |
| `accent` / `primaryPressed` | Estado presionado del primario |
| `border` | Bordes y separadores |
| `overlay` | Fondo detrás de modales y hojas |
| `icon` | Iconos por defecto |

### Mapeo de intención → token

| Necesitas… | Usa |
|---|---|
| Fondo de pantalla | `background` |
| Card sobre el fondo | `surface` + borde `border` |
| Botón principal | fondo `primary`, texto con contraste sobre primario, presionado `accent` |
| Botón secundario | fondo `surface`, borde `border`, texto `text` |
| Chip / badge de acento | fondo `primarySoft`, texto `primary` |
| Separador de lista | `border` con `StyleSheet.hairlineWidth` |
| Label sobre input | `textMuted` |

### Colores de estado

Error, éxito, aviso e info **no** dependen del tema: viven en una constante propia del proyecto, idéntica en light y dark, con tres tonos por estado:

- **vivo** para iconos y puntos;
- **suave** para el fondo de badges y avisos;
- **fuerte** para el texto sobre ese fondo suave.

Nunca un hex de estado escrito en una pantalla.

### Escalas de marca

Si el tema expone escalas completas (50–950), úsalas solo cuando quieras **a propósito** un tono concreto en ambos modos (gradientes, ilustraciones). Para todo lo que debe cambiar con el tema, token semántico. Una escala cruda en un fondo o un texto es candidata a corregirse. Ojo con escalas invertidas en modo oscuro: el `project-profile` debe advertirlo.

---

## 2. Modo oscuro

- Todo color desde el tema. Ningún hex crudo para fondos o textos.
- Si el modo lo controla la app (persistido), se lee con el hook del proyecto, no con `useColorScheme` de `react-native`.
- `placeholderTextColor` explícito en todo `TextInput`: el por defecto es ilegible en oscuro. Es el olvido más frecuente.
- Las sombras no se ven sobre superficies oscuras: separa capas con `border`.
- El texto en oscuro no es blanco puro; respeta el token.
- Una superficie que representa algo físico (vista previa de papel o PDF) puede quedarse clara a propósito: documéntalo.
- Verifica **las dos** apariencias antes de entregar.

---

## 3. Tipografía

| Rol | Tamaño | Peso | Color |
|---|---|---|---|
| Título de pantalla | 24 | `"700"` | `text` |
| Título de sección | 18 | `"600"` | `text` |
| Título de card | 16 | `"600"` | `text` |
| Cuerpo | 14–16 | `"400"` | `text` |
| Label de campo | 13–14 | `"500"` | `textMuted` |
| Ayuda / caption | 12 | `"400"` | `textMuted` |
| Error de campo | 12 | `"500"` | tono de error |

- **Nunca por debajo de 12** en texto legible.
- Pesos como string (`"600"`).
- `lineHeight` ≈ 1.4× el tamaño en párrafos.
- Inputs a 16: menos provoca zoom automático en el target web.
- Sin `height` fijo en contenedores de texto: el usuario puede tener la fuente ampliada. `minHeight` + padding.
- Truncado explícito: `numberOfLines` + `ellipsizeMode="tail"`.
- No fuerces `fontFamily` si la fuente no está cargada con `expo-font` (ver `project-profile`).

---

## 4. Espaciado y layout

Escala de 4 pt: **4, 8, 12, 16, 20, 24, 32**.

| Contexto | Valor |
|---|---|
| Padding horizontal de pantalla | 16 (20 en formularios amplios) |
| Separación entre secciones | 24 |
| Separación entre campos | 16 |
| Padding interno de card | 16 |
| Gap label → input | 6 |
| Radio de input y botón | 12 |
| Radio de card | 12–16 |
| Radio de chip / badge | 999 (pill) |

- `gap` en contenedores flex en lugar de márgenes entre hermanos.
- Padding inferior de listas y scrolls: `insets.bottom` + 24, para no quedar bajo el tab bar ni el indicador de inicio.
- En tablet o web, limita el ancho del contenido (clamp) en lugar de estirar formularios a toda la pantalla.
- Contenido ancho (tablas, filas de chips) con su propio scroll horizontal.

---

## 5. Especificaciones de componentes

### Botón

| Variante | Fondo | Texto | Presionado |
|---|---|---|---|
| Primario | `primary` | contraste sobre primario | `accent` |
| Secundario | `surface` + borde `border` | `text` | `surfaceSecondary` |
| Terciario | transparente | `primary` | `primarySoft` |
| Destructivo | error vivo | contraste sobre error | error fuerte |

Base: `minHeight: 44`, `borderRadius: 12`, `paddingHorizontal: 20`. Deshabilitado: `opacity: 0.5` + `disabled`. Cargando: indicador en lugar del texto, `accessibilityState={{ busy: true }}` y botón deshabilitado (evita el doble envío).

### Input

```ts
input: {
  minHeight: 48,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: theme.border,
  backgroundColor: theme.surface,
  color: theme.text,
  paddingHorizontal: 14,
  fontSize: 16,
},
inputFocused:  { borderColor: theme.primary, borderWidth: 2 },
inputError:    { borderColor: StatusColors.error },
inputDisabled: { backgroundColor: theme.surfaceSecondary, color: theme.textMuted },
```

Label arriba, siempre visible (el placeholder no es un label). Error debajo, específico, con el mensaje del backend.

### Card

`surface`, `borderRadius: 12`, `padding: 16`, borde `hairlineWidth` con `border`. Con elevación: `shadow*` en iOS y `elevation` en Android, con `backgroundColor` explícito.

### Badge / chip

`paddingHorizontal: 10`, `paddingVertical: 4`, `borderRadius: 999`, `fontSize: 12`, `fontWeight: "500"`. Acento: `primarySoft` + `primary`. Estado: fondo suave + texto fuerte del estado, más un icono o texto (no solo color).

### Tab bar

Tinte activo `primary`, inactivo `textMuted`, fondo `surface`, borde superior `border`, label 12. Iconos de una sola familia. Máximo 5 destinos; el resto, stacks.

### Modal y hoja inferior

`Modal` `transparent` + `animationType="slide"` (hoja) o `"fade"` (diálogo), fondo `overlay`, hoja en `surface` con radios superiores de 16. Siempre `onRequestClose` (atrás de Android) y un cierre táctil visible. Cerrar y navegar en dos pasos (ver `slas-mobile:rn-best-practices`).

### Separador

`height: StyleSheet.hairlineWidth`, `backgroundColor: theme.border`.

---

## 6. Principios de UX móvil

### Ergonomía del pulgar

- Acciones primarias en el tercio inferior; nada crítico solo arriba.
- Áreas táctiles ≥ **44×44 pt**; `hitSlop` en iconos pequeños.
- Nada que dependa de hover o clic derecho.
- Acciones destructivas separadas de las constructivas ("Eliminar" lejos de "Guardar") y siempre con confirmación.

### Los cuatro estados, siempre

| Estado | Implementación |
|---|---|
| Cargando | Indicador centrado con `primary`; skeleton si la estructura es conocida |
| Vacío | Mensaje claro y, si aplica, la acción para crear el primer registro |
| Error | Mensaje en pantalla con "Reintentar"; nunca un diálogo que se cierra y deja la pantalla en blanco |
| Éxito | El propio cambio visible; para una acción puntual, aviso descartable o inline. Confirmación antes de actuar con el diálogo del proyecto, nunca `Alert.alert` |

- Pull-to-refresh en toda lista, con `refreshing` propio y `tintColor` del primario.
- Una recarga en segundo plano que falla con datos a la vista no los borra: avisa y conserva.

### Feedback y movimiento

- Feedback inmediato en cada `Pressable` (estilo `pressed`).
- Hápticos en confirmaciones importantes, errores y acciones destructivas; no en cada toque.
- Duraciones: 150–250 ms en micro-interacciones, ~300 ms en hojas. Nada más lento.
- Respeta "reducir movimiento".
- Botón deshabilitado mientras se envía: el doble envío es el bug de UX móvil más común.

### Formularios

- Un campo por fila salvo dos muy cortos y relacionados.
- Teclado adecuado por tipo de dato (`slas-mobile:rn-best-practices` §6).
- Al fallar la validación, desplaza al primer campo con error y avisa si hay errores en otra sección.
- Selects dependientes se limpian en cascada y se deshabilitan mientras el padre esté vacío.

---

## 7. Accesibilidad

- `accessibilityRole` + `accessibilityLabel` en cada elemento interactivo sin texto visible.
- `accessibilityState={{ disabled, selected, busy, expanded, checked }}` con el estado real.
- `accessibilityRole="header"` en títulos de pantalla y sección.
- Contraste AA: 4.5:1 texto normal, 3:1 texto grande, en **ambos** temas. `textMuted` sobre `primary` suele fallar: usa el token de contraste sobre primario.
- Nunca comuniques información solo con color: añade icono o texto.
- Avisos dinámicos importantes anunciados al lector de pantalla, sobre todo en iOS.
- Respeta el tamaño de fuente del sistema.

---

## 8. Flujo al diseñar o revisar

1. **Contexto** — lee la pantalla actual, los componentes vecinos de la feature y la sección Diseño del `project-profile`.
2. **Diagnóstico** (si es revisión) — problemas concretos: hex hardcodeados, escalas crudas en fondos, falta de `placeholderTextColor`, estados no cubiertos, áreas táctiles chicas, sombra solo de iOS.
3. **Propuesta** — cambios con su justificación UX antes de codificar.
4. **Implementación** — tokens semánticos, `makeStyles(theme)`, primitivos existentes antes que nuevos.
5. **Verificación** — checklist en light y dark, iOS y Android.

---

## Checklist

**Color y tema**
- [ ] Todo color desde tokens; estados desde su constante; cero hex en pantallas
- [ ] Tokens semánticos antes que escalas crudas
- [ ] Tema leído con el hook del proyecto
- [ ] `placeholderTextColor` en todo `TextInput`
- [ ] Verificado en light **y** dark

**Estilos**
- [ ] `makeStyles(theme)` a nivel de módulo + `useMemo`; sin estilos inline literales
- [ ] Sombras en iOS **y** Android; capas separadas por borde en oscuro
- [ ] Espaciado en múltiplos de 4; radios consistentes

**UX móvil**
- [ ] Áreas táctiles ≥ 44 pt
- [ ] Estados cargando / vacío / error / éxito
- [ ] Pull-to-refresh con `refreshing` propio
- [ ] Botón de envío deshabilitado mientras carga
- [ ] Teclado y safe areas resueltos; padding inferior con `insets.bottom`
- [ ] Destructivas separadas y con confirmación

**Tipografía y accesibilidad**
- [ ] Nada por debajo de 12; jerarquía respetada; sin `height` fijo en texto
- [ ] Rol, label y estado de accesibilidad declarados
- [ ] Contraste AA en ambos temas; la información no depende solo del color

---

## Tarea

$ARGUMENTS
