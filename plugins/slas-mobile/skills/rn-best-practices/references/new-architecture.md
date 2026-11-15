# New Architecture, Expo y builds: notas prácticas

Léelo al añadir o actualizar una librería con código nativo, al tocar `app.json` / `app.config.*`, o al investigar un crash que solo pasa en un dispositivo o plataforma.

---

## 1. Qué cambia con Fabric + TurboModules

- El renderizador Fabric monta y desmonta vistas de forma síncrona y más estricta: secuencias que antes "funcionaban" (cerrar un `Modal` y montar otro en el mismo commit) ahora pueden crashear, sobre todo en Android.
- Los módulos nativos se cargan como TurboModules: una librería sin soporte puede compilar y fallar en runtime, o no compilar en absoluto.
- React 19: `ref` como prop normal en componentes de función (sin `forwardRef` en código nuevo si la versión lo permite), `use()` para leer contextos y promesas, y acciones de formulario de React no aplican a RN (no hay `<form>`).

## 2. Modal + navegación en dos pasos

Patrón obligatorio:

```ts
// utils/afterModalClose.ts
export function afterModalClose(fn: () => void): void {
  requestAnimationFrame(() => fn());   // un frame: el Modal ya se desmontó
}
```

```ts
const handleDeleted = () => {
  setConfirmVisible(false);
  afterModalClose(() => {
    if (!mountedRef.current || leavingRef.current) return;
    leavingRef.current = true;          // guarda contra el doble toque
    router.back();
  });
};
```

Aplica a cualquier `Modal`: diálogo de confirmación, overlay de resultado, hoja inferior, picker modal.

## 3. Dependencias nativas

- Instala con `npx expo install <paquete>`: elige la versión compatible con el SDK de Expo del proyecto.
- Fija versiones con `^` sobre una concreta; nunca `*`, `latest` ni `>=`.
- Comprueba en la documentación de la librería (o en React Native Directory) que soporta la New Architecture.
- Ejecuta `npx expo-doctor` tras tocar dependencias o configuración.
- Una librería nativa nueva o actualizada exige **recompilar el dev build**; el JS sigue llegando por Metro sin recompilar.
- Expo Go solo abre proyectos de su propio SDK y no incluye librerías nativas arbitrarias: el flujo normal es un dev build con `expo-dev-client`.

## 4. Módulos que pueden faltar

Si un módulo nativo puede no estar disponible (Expo Go, dev build antiguo, web):

- Encapsúlalo en **un solo archivo** de `services/` que lo cargue con `require` perezoso dentro de un `try`.
- El resto del código importa ese archivo, nunca el módulo directamente (un import estático puede lanzar al cargar el bundle).
- Sin el módulo, la feature degrada con elegancia (p. ej. tiempo real → solo REST; push → aviso dentro de la app).

## 5. Configuración y variantes

- `config/env.ts` es el único lector de `process.env`, con acceso **estático** a `process.env.EXPO_PUBLIC_X` (o Expo no lo inlinea). Cambiar una variable exige reiniciar Metro.
- Todo lo `EXPO_PUBLIC_*` queda en el bundle: solo valores ya públicos.
- Un valor de configuración nuevo se declara en `.env.example`, en el `.env` local, en cada entorno de EAS y como campo de `config/env.ts`.
- Permisos, `plugins`, `scheme`, `bundleIdentifier` / `package` e iconos se cambian en `app.json` / `app.config.*` con un motivo explícito: un permiso nuevo es una revisión de tienda y un icono nuevo exige build.
- Las variantes por entorno (dev / QA / producción) se resuelven en `app.config.*` con una variable de perfil de EAS; el detalle de cada proyecto va en su `project-profile`.

## 6. Diagnóstico

- `npx expo start --clear` cuando Metro sirve código obsoleto.
- Crash solo en Android tras cerrar un modal → sección 2.
- Pantalla roja por `undefined.x` → acceso anidado sin `?.` sobre un campo que el backend puede omitir (ver `slas-mobile:api-consumer`).
- "Invariant Violation: Text strings must be rendered within a <Text>" → string suelto o `&&` con un número `0` (`{count && …}`); usa `{count > 0 && …}`.
