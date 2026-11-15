# Review de la capa de datos en detalle

Léelo si el diff toca `api/`, `services/`, `hooks/`, listados o pantallas que cargan datos. La dirección es única:

```
api/ (cliente único)  →  services/{Feature}Service  →  hooks/use{Feature}  →  app/(grupo)/{Screen}
```

---

## 1. Cliente HTTP

- 🔴 ¿Se creó otra instancia (`axios.create`, `fetch` con base propia)? La única instancia es la que adjunta el token por interceptor; otra sale sin token y sin manejo de errores común.
- 🔴 ¿Se lee el token del almacenamiento para armar un header a mano?
- 🔴 ¿Se cambió el interceptor de forma que un error de red cierre la sesión? Solo un 401 debe invalidarla.

## 2. Service

- 🔴 ¿Una pantalla o componente importa el cliente o un service? Sin excepción por "es solo una llamada".
- 🔴 ¿Contiene estado de React, presentación, `Alert` o navegación? Solo transporta: params tipados → cliente → sobre desenvuelto → datos tipados.
- 🔴 ¿Deja el desempaquetado al hook? El service es el único sitio que conoce la forma de la respuesta. Si el desempaquetado aparece en dos hooks, además es redundancia (M5).
- 🔴 ¿Mapea wire → form? Ese mapeo es del hook.
- 🔴 ¿Envía query params `null` / `""` que el backend interpreta como filtro presente? Se limpian en el service con el helper compartido.
- 🔴 ¿URL del endpoint dispersa en lugar de una constante `BASE`?
- 🟡 ¿Una peculiaridad del contrato (campo con otro nombre, respuesta vacía tras mutar) no está comentada donde se resuelve?

## 3. Hook

- 🔴 ¿La lógica de la feature vive en la pantalla? El hook posee datos, `loading`, `error`, filtros, paginación, formulario, mapeo wire ↔ form y handlers. Compara con el módulo de referencia del `project-profile`.
- 🔴 ¿No expone `loading` y `error`, o la pantalla los ignora?
- 🔴 ¿Traga errores o inventa mensajes? El 422 se guarda como mapa por campo y se expone con un accesor por campo; no se lanza a la pantalla.
- 🔴 ¿Reimplementa una regla de negocio que el backend ya valida? Garantiza que diverjan; la validación local es solo de obligatorios.
- 🔴 ¿Una mutación de la que dependen otras pantallas no invalida (`triggerRefresh` o equivalente)? ¿Una pantalla que debe reaccionar no tiene `refreshKey` en las dependencias?
- 🔴 ¿Efecto de red sin cleanup (`mountedRef`, `AbortController`, contador de generación)? Al cambiar de filtro rápido, una respuesta vieja puede pisar a la nueva.
- 🔴 ¿Repite el ciclo completo (carga, error, paginación, 422) que ya resuelve un hook genérico del proyecto? Es redundancia (M5).
- 🔴 ¿El hook depende de un valor que cambia en cada mutación y además lo dispara él mismo, provocando una petición paralela redundante?
- 🟡 ¿Refetch por cada tecla sin debounce?
- 🟡 ¿Objeto de query reconstruido en cada render como dependencia de un efecto?

## 4. Pantalla

- 🔴 ¿Hace fetch, arma payloads o mapea wire → form?
- 🔴 ¿Renderiza Login mientras `isAuthReady` es `false`?
- 🔴 ¿Monta un hook que pide un recurso protegido por un permiso o plan **fuera** del gate correspondiente? Dispara un 403 innecesario.

## 5. Paginación y scroll infinito

El backend define la forma; la app controla `page` y `per_page`.

- 🔴 ¿El total sale de `data.length` en lugar del `meta` del backend?
- 🔴 ¿Al aplicar un filtro no se resetea `page` a 1?
- 🔴 ¿`onEndReached` puede disparar una segunda carga mientras hay una en vuelo?
- 🔴 ¿`onEndReached` reintenta la página siguiente mientras hay un error visible en el pie? El cambio de altura vuelve a dispararlo: bucle de red. El reintento debe ser explícito (botón).
- 🔴 ¿Una recarga silenciosa que falla sustituye la lista visible por una pantalla de error?
- 🟡 ¿`per_page` hardcodeado en varios sitios?
- 🟡 ¿Tras borrar o insertar localmente, la página siguiente no compensa el corrimiento (filas saltadas o duplicadas)?

## 6. Optimismo y concurrencia

- 🔴 ¿Una actualización optimista no hace rollback si falla, o hace rollback pisando un cambio posterior del usuario?
- 🔴 ¿Dos mutaciones sobre el mismo recurso pueden cruzarse sin control (doble toque en un toggle)?
- 🟡 ¿El error de una acción optimista no se comunica (aviso flotante, anuncio de accesibilidad)?
