---
paths:
  - "routes/**"
---
<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-core:sync -->
# Rutas

- Tras añadir, renombrar o cambiar una ruta, sus parámetros o el controller: `php artisan wayfinder:generate`.
- Regenera antes de `types:check` y de entregar, aunque el plugin de Vite lo haga en desarrollo.
- Después de regenerar, actualiza los imports de `@/actions` y `@/routes` afectados en el frontend.
- No edites a mano los generados (`resources/js/actions/`, `routes/`, `wayfinder/`).
- Rutas que apuntan a métodos de controller; sin lógica en closures de rutas.
- Nombra las rutas según la convención del proyecto (`products.index`, `products.update`…).
- Middleware de autenticación y autorización declarado en la ruta o el grupo, no solo en la UI.
- No declares rutas de login, registro, reset, verificación ni 2FA: las registra Fortify.
- Cada ruta nueva tiene su test Feature (happy path, sin auth, sin permiso, validación).
- Detalle: `wayfinder-development` y `slas-inertia:inertia-contract`.
