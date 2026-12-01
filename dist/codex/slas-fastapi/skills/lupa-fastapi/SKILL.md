---
name: lupa-fastapi
description: "Pack de revisión de LUPA para fastapi-api. Verifica contrato HTTP, permisos, Service–Repository, transacciones, SQLAlchemy, migraciones y pruebas pytest."
---

<!-- generado por ai-infra-code v0.1.0 desde slas-fastapi:lupa-fastapi — no editar -->

# LUPA · FastAPI

## 0. Prioridad — bloqueantes de producción

| ID | Bloquea cuando el diff introduce |
|---|---|
| B1 | Ruta protegida sin permiso, acceso indebido al recurso o pérdida de aislamiento entre usuarios o tenants. |
| B2 | Exposición de secretos o datos sensibles en schemas, errores o logs. |
| B3 | Cambio incompatible en ruta, entrada, salida, status o paginación de una versión publicada. |
| B4 | Escritura parcial posible, confirmación de éxito antes del commit o efecto externo irreversible antes del commit. |
| B5 | SQL interpolado con entrada del usuario, sesión async compartida entre tareas o recursos que quedan abiertos ante errores. |
| B6 | Migración incompatible con los datos existentes o con las versiones que coexisten al desplegar. |
| B7 | Lectura sin límite, N+1 o I/O bloqueante dentro de un endpoint async con impacto concreto en el flujo afectado. |
| B8 | Falta de un test que cubra un cambio de riesgo en permisos, datos, dinero, concurrencia o atomicidad. |

## Revisión por capas

- Aplica el perfil y `fastapi-service-repository`. Sigue desde `include_router()` hasta la llamada al repositorio y la salida. Verifica que el router delegue y que el Service concentre las reglas.
- Verifica los nombres REST del router y sus equivalentes en Service y Repository. Comprueba que las excepciones de dominio conserven su status y que el 500 no exponga detalles internos.
- Sigue el cableado de `Depends`. Comprueba que la transacción cubra todos los repositorios implicados y que la respuesta se construya con datos disponibles al cerrar la sesión.
- Contrasta el OpenAPI afectado y la forma real de los errores. Comprueba límites y orden de listados, y carga explícita de relaciones.
- Aplica `fastapi-testing` para verificar el caso nominal y los riesgos del diff. Reporta cualquier verificación pendiente según el formato de LUPA. Cita evidencia de las líneas cambiadas y el ID del bloqueante aplicable.
