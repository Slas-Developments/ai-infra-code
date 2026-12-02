---
name: slas-comment
description: "Redacta el comment del Pull Request con la plantilla fija de 4 secciones (🎯 Objetivo, 🧩 Solución, 🧪 Cómo probar, 🚀 Cómo desplegar), con la rama y su recorrido en la cabecera y los pasos de despliegue detectados del diff contra la base de la rama. Lanza a THOT; entrega Markdown en el chat y nunca abre el PR."
---

<!-- generado por ai-infra-code v0.3.0 desde slas-core:comment — no editar -->

Delega la tarea al agente thot con el alcance y los argumentos de esta skill. Conserva sus permisos y el formato de salida.

# Comment del PR

Redacta el comentario del PR de la rama actual. **Solo redactas**: el PR lo abre una persona. Salida: Markdown en el chat, sin crear archivos.

Argumentos: <argumentos>

- Texto con el objetivo de la tarea (de la HU o del análisis técnico) → es la sección **🎯 Objetivo**.
- Un destino (`qa`, `develop`, `main`) → el PR que se quiere preparar (ver §2).

## 1. Rama, código y recorrido

```bash
rama=$(git branch --show-current)
base=$(git config --get "branch.$rama.slas-base")
```

- Interpreta la rama con `branchPattern` de `.claude/ai-infra.json`: `feature/FB-35` → tipo `feature`, código `FB-35`. Si no cumple el patrón o el código no tiene el `taskPrefix`, avisa y **pide el código**.
- **Recorrido** según el catálogo de `slas-git-flow` (con `overrides`): `feature` → `qa` → `develop`; `hotfix` → `qa` → `main`; `fix` → `qa` → `main` o `develop` (pregunta si no está claro); `docs`/`test`/`style` → `qa` o `develop` (la persona elige).

## 2. Advertencia de flujo

Si piden preparar el PR de un `feature`, `fix` o `hotfix` **directo a `develop` o `main` sin pasar por `qa`**, antes del comment escribe:

> ⚠️ Según el flujo de SLAS, `<tipo>` pasa primero por `qa`. Este PR saltaría QA.

Y redacta el comment igual, con el recorrido correcto en la cabecera.

## 3. Diff contra la base de la rama

```bash
mb=$(git merge-base HEAD "origin/${base:-develop}")   # hotfix sin slas-base: main
git diff "$mb"...HEAD --name-status
git diff "$mb"...HEAD
git status --porcelain
```

- **Nunca contra `qa`**: contiene trabajo de otras ramas.
- Sin `slas-base`: usa la base por defecto del catálogo (`develop`; `main` para `hotfix`) y dilo en una línea fuera del comment.
- Incluye cambios sin commitear si los hay, y avísalo.
- `specs/` no es entregable: no lo describas como cambio.
- Lee los archivos clave para explicar el porqué, no solo el qué.

## 4. Objetivo: lo escribe la persona

- Sale del **análisis técnico o la HU** de la tarea, que da la persona en los argumentos o en la conversación.
- Si no lo dio: **pídelo** y no entregues el comment hasta tenerlo. Puedes ofrecer el resto ya redactado con `<pendiente: objetivo de la HU>` en esa sección.
- Si existe un documento de la tarea en el repo (p. ej. un archivo en `specs/` con el código `FB-35`), puedes proponer un objetivo citándolo y pedir confirmación.
- **Nunca lo infieras del diff.**

## 5. Plantilla fija (4 secciones, nada más)

````markdown
## FB-35 · <título corto>
`feature/FB-35` → `qa` → `develop`

### 🎯 Objetivo
<1–3 líneas: qué pedía el requerimiento de la tarea.>

### 🧩 Solución
<3–6 viñetas: qué contexto se usó y qué se hizo para resolverlo. Archivos o módulos clave.>

### 🧪 Cómo probar
1. <paso concreto o ruta en la app>
2. `<comando de test del módulo>`

### 🚀 Cómo desplegar
- **Migraciones:** `php artisan migrate` (2026_11_10_add_currency_to_cash_flows)
- **Seeders:** `php artisan db:seed --class=PermissionsSeeder`
- **Comandos:** `php artisan wayfinder:generate` · `php artisan queue:restart`
- **SQL manual:** <consulta exacta>
- **Variables de entorno:** `NUEVA_VARIABLE=` (nueva, requerida)
- **Dependencias:** `composer install` · `npm ci && npm run build`
- **Configuración:** <cambios en servicios externos, cron, colas>
````

**Solo para `fix` y `hotfix`**, agrega al final:

```markdown
### 🔁 Después del merge a main
Sincronizar manualmente `main` → `develop` y `main` → `qa` (y ramas de sprint abiertas) para que la corrección no se pierda.
```

## 6. Detección automática para "Cómo desplegar"

| Si el diff contiene… | Agrega |
|---|---|
| `database/migrations/*` nuevos | `php artisan migrate` + nombres |
| `database/seeders/*` nuevos o modificados | `db:seed --class=…` |
| `app/Console/Commands/*` nuevos | Comando a ejecutar o programar |
| Claves nuevas en `.env.example` o `config/*` con `env()` | Variables de entorno |
| `composer.json` / `package.json` | `composer install` / `npm ci && npm run build` |
| `routes/*` (monolito) | `php artisan wayfinder:generate` |
| `app/Jobs/*` o cambios en colas | `php artisan queue:restart` |
| `routes/console.php` / schedule | Verificar cron / scheduler |
| `config/*` | `php artisan config:cache` |

- Si el `project-profile` describe otra forma de desplegar (contenedores, script propio, prefijo como `docker compose exec app`), adapta los comandos a ella.
- Los comandos de test de "Cómo probar" salen del `project-profile`; si no los declara, usa el runner del stack filtrando por el módulo.
- **SQL manual** y **Configuración** solo si el diff o la persona lo indican; nunca supuestos.
- Nunca propongas comandos destructivos (`migrate:fresh`, `migrate:refresh`, `db:wipe`).

## 7. Reglas

- Cada línea de despliegue que **no aplique se omite**. Si nada aplica: `Sin pasos de despliegue adicionales.`
- Si una sección no tiene contenido real, se omite (salvo 🎯 Objetivo, que siempre se pide).
- **Máximo ~40 líneas.** Sin tablas de archivos ni resumen del diff línea por línea.
- Sin secciones nuevas fuera de la plantilla.
- Nombres de clases, migraciones, comandos y variables copiados del diff, nunca inventados.

## 8. Salida

1. Advertencias, si las hay (flujo, base supuesta, cambios sin commitear), en líneas sueltas.
2. El comment completo en un bloque ```` ```markdown ```` listo para pegar en el PR.
3. `No se ejecutó ningún comando que modifique el repositorio.`
