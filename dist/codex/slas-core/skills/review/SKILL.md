---
name: review
description: "Lanza a LUPA para hacer code review de solo lectura del diff de la rama contra su base, de un PR, de una ruta o del trabajo sin commitear, y devuelve el reporte con veredicto de merge (🔴/🟡/✅). Úsala antes de abrir un PR, de mergear o de desplegar."
---

<!-- generado por ai-infra-code v0.3.0 desde slas-core:review — no editar -->

Cuando puedas delegar, usa el agente `lupa` del proyecto. Aplica sus límites de trabajo también al ejecutar esta skill directamente.

# Code review con LUPA

Haz el code review de este proyecto siguiendo tu flujo completo (alcance → contexto → §0 → verificaciones → reporte). **Solo lectura: no corrijas nada.**

## Alcance pedido

<argumentos>

Interprétalo así (sin argumentos = diff de la rama actual contra su base):

- **Vacío** → `rama=$(git branch --show-current)`; base = `git config --get branch.<rama>.slas-base`; si no existe, `develop` (o `main` si la rama es `hotfix/*`). Diff contra `git merge-base HEAD origin/<base>`. Indica en el reporte qué base usaste y de dónde salió.
- **`backend` / `frontend`** → limita el diff a ese lado.
- **Ruta o glob** → solo esos archivos.
- **`working` / `sin commitear`** → `git diff HEAD` + `git status --short`, incluidos los no rastreados.
- **Número de PR** (`123` o `#123`) → `gh pr diff <n>`; usa `gh pr view <n> --json baseRefName,headRefName,title` para el encabezado.
- Si los argumentos combinan opciones (p. ej. `backend working`), aplica todas.

## Pasos obligatorios

1. Lee `.claude/ai-infra.json` (campo `stack`) y carga desde las skills disponibles los packs de review que corresponden:
   - `monolith-inertia` → `lupa-laravel`, `lupa-react`, `lupa-inertia`
   - `laravel-api` → `lupa-laravel`
   - `fastapi-api` → `lupa-fastapi`
   - `react-spa` → `lupa-react`, `lupa-spa`
   - `react-native` → `lupa-rn`
2. Lee la skill del proyecto `project-profile` (estructuras que no existen → `n/a`; comandos de verificación) y las rules de `.claude/rules/` que cubren las rutas del diff.
3. Recorre primero el §0 de cada pack, punto por punto.
4. Ejecuta las verificaciones del `project-profile` acotadas a los archivos del diff y solo en modo lectura.
5. Solo cuentan las líneas añadidas o modificadas; la deuda preexistente va a Notas.
6. Severidad solo 🔴 o 🟡; todo 🔴 con regla citada y `archivo:línea`; lo no verificado, **presunto**.

## Entrega

Devuelve **solo** el reporte con el formato exacto de `review-report`, terminando con la línea literal `**Ninguna corrección fue aplicada.** …`. No modifiques archivos ni el estado de git.
