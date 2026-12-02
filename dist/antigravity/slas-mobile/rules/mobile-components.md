---
trigger: glob
description: "Regla SLAS: Componentes (móvil). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack."
globs: "components/**"
---

<!-- generado por ai-infra-code v0.1.0 desde slas-mobile:mobile-components.md — no editar -->

Regla SLAS: Componentes (móvil). Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.

<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-sync -->
# Componentes (móvil)

- Estilos con `makeStyles(theme)` a nivel de módulo + `useMemo`; sin objetos de estilo inline literales.
- Colores solo desde tokens del tema y la constante de estados; cero hex hardcodeados.
- Tema leído con el hook del proyecto, no con `useColorScheme` de `react-native` si la app controla el modo.
- Primitivos de `components/ui/` sin datos, services, hooks de feature ni contextos de dominio.
- Antes de crear un botón, campo, card o diálogo, reutiliza o extiende el primitivo existente.
- Datos remotos en `FlatList` (o `FlashList`) con `keyExtractor` estable; nunca `.map()` en `ScrollView`.
- Sin `FlatList` dentro de un `ScrollView` del mismo eje; `ListEmptyComponent` siempre.
- Safe areas con `useSafeAreaInsets()`; scrolls con inputs con `keyboardShouldPersistTaps="handled"`.
- `Pressable` ≥ 44 pt con `accessibilityRole`, `accessibilityLabel` y `accessibilityState`.
- `placeholderTextColor` del tema en todo `TextInput`; sombras con `shadow*` y `elevation`.
- Nunca un componente definido dentro de otro; menos de ~200 líneas; named exports.
- Patrón de composición elegido con `rn-composition`; `style` del consumidor al final.
- Cero `any`; props con tipo nombrado.
