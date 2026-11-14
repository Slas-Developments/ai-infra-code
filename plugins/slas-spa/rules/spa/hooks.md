---
paths:
  - "src/hooks/**"
---
<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-core:sync -->
# Hooks (SPA)

Detalle: `slas-spa:spa-architecture` §4.

- Consumen services; nunca el cliente HTTP ni `fetch` directo.
- Sin JSX.
- Exponen siempre los datos (con el nombre de la entidad), `isLoading`, `error` y `refetch`.
- Las mutaciones exponen `isSaving` (bloquea el doble submit) y `fieldErrors` (422 por campo).
- Todo efecto de lectura se cancela con `AbortController`; una respuesta cancelada no escribe estado.
- Dependencias estables: un objeto recreado en cada render como dependencia es un bucle de peticiones.
- Cambiar un filtro resetea `page` a 1; el total sale de `meta.total`, nunca de `data.length`.
- Ningún `catch` vacío ni solo con `console`: el error se expone o se notifica.
- Mensajes de error del backend; no se inventan ni se duplican reglas que el backend valida.
- Feedback con la utilidad de notificaciones vigente del proyecto; nunca `alert`/`confirm` nativos.
- 401 no se trata aquí: lo resuelve el interceptor.
- Mutación que afecta a otros módulos usa el mecanismo de refresco único del proyecto.
- El mapeo wire ↔ form vive aquí o en una función pura junto al hook.
- Tipa el valor de retorno con una interfaz `Use{Entidad}Result`.
