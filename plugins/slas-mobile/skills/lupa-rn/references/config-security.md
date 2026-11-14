# Review de configuración raíz y seguridad

Léelo si el diff toca `package.json`, `tsconfig.json`, `app.json` / `app.config.*`, `eas.json`, `eslint.config.*`, `babel.config.js`, `metro.config.js`, `.env*`, `config/env.ts`, el layout de un route group o el manejo de sesión.

---

## 1. Configuración raíz (M10)

- 🔴 ¿Dependencia con rango abierto (`"*"`, `"latest"`, `">=x"`)? Se fija con `^` sobre una versión concreta; con parte nativa, la que resuelve `npx expo install` para el SDK del proyecto.
- 🔴 ¿Librería con código nativo sin soporte de la New Architecture, o que obliga a un prebuild o a salir del flujo acordado (dev build / Expo Go) sin decisión explícita?
- 🔴 ¿Tipado relajado en `tsconfig` (`strict: false`, `strictNullChecks: false`, `noImplicitAny: false`, `skipLibCheck` añadido para tapar errores)?
- 🔴 ¿Regla de ESLint desactivada (global o con `eslint-disable` en línea) sin justificar en el mismo PR?
- 🔴 ¿`process.env` leído fuera de `config/env.ts`? Un valor nuevo exige el nombre `EXPO_PUBLIC_*` en `.env.example`, `.env`, cada entorno de EAS y el campo en `config/env.ts` con acceso estático. Esquemas de pares `_DEV` / `_PROD` o selectores de entorno que el proyecto retiró son 🔴.
- 🔴 ¿Permisos, `plugins`, `scheme`, `bundleIdentifier` / `package` o iconos cambiados sin explicarlo? Un permiso nuevo es una revisión de tienda; un `scheme` nuevo rompe deep links existentes.
- 🔴 ¿Archivo de servicios de Google / Firebase declarado sin que exista en todos los perfiles de build (rompe la build)?
- 🟡 ¿Cambio en `metro.config.js` o `babel.config.js` que afecta al bundle sin explicarlo?
- 🟡 ¿`npx expo-doctor` no se ejecutó tras tocar dependencias?

## 2. Seguridad y acceso (M12)

- 🔴 ¿Route group nuevo sin guard de rol que re-verifique sesión y rol en su `_layout.tsx`?
- 🔴 ¿Acción destructiva o de creación renderizada sin comprobar rol, permiso o plan?
- 🔴 ¿Contenido sensible protegido **solo** en el cliente? La UI oculta, el backend autoriza; el bundle se puede inspeccionar.
- 🔴 ¿Secreto o clave privada de terceros en `EXPO_PUBLIC_*`? Queda inlineado en el bundle y lo lee cualquiera que descargue la app. Solo van valores ya públicos.
- 🔴 ¿Token, credencial o dato personal guardado fuera del almacenamiento previsto o logueado por consola?
- 🔴 ¿URL externa abierta sin validar el esquema?
- 🔴 ¿HTML remoto en un `WebView` sin acotar (CSP restrictiva, sin navegación, sin JS si no hace falta)?
- 🔴 ¿El arranque cierra la sesión ante errores de red o 5xx? Solo un 401 debe limpiar token y usuario.
- 🟡 ¿Logout que no limpia token y usuario del almacenamiento?
- 🟡 ¿Acción irreversible sin confirmación?
