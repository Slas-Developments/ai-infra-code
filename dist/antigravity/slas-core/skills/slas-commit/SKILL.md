---
name: slas-commit
description: "Redacta el mensaje de commit del trabajo en curso a partir de la rama ({tipo}/{PREFIJO-número}) y del diff en stage (o del árbol de trabajo), en dos versiones listas para copiar, inglés y español, con formato tipo(CODIGO) + asunto + viñetas. Lanza a THOT; nunca ejecuta git commit."
---

<!-- generado por ai-infra-code v0.3.0 desde slas-core:commit — no editar -->

Delega la tarea al agente thot con el alcance y los argumentos de esta skill. Conserva sus permisos y el formato de salida.

# Mensaje de commit

Redacta el mensaje de commit del trabajo actual. **Solo redactas**: no ejecutas `git add` ni `git commit`.

Argumentos (opcionales): <argumentos>

- Un código de tarea (`FB-35`) en los argumentos tiene prioridad sobre el de la rama.
- Cualquier otro texto es una nota de la persona sobre el propósito del cambio: úsala para el asunto.

## 1. Rama → tipo y código

```bash
git branch --show-current
```

- Interprétala con `git.branchPattern` de `.claude/ai-infra.json` (por defecto `{tipo}/{codigo}`): `feature/FB-35` → tipo `feature`, código `FB-35`.
- Valida el código con `^{taskPrefix}-\d+$`.
- **Si no cumple** (rama `develop`, `main`, sin código o con otro prefijo): avisa en una línea y **pide el código**. No lo inventes ni lo deduzcas del diff.

## 2. Tipo de rama → tipo de commit

Usa la columna **Commit** del catálogo de `slas-git-flow` (respetando `overrides`):

| Rama | Commit |
|---|---|
| `feature` | `feat` |
| `fix`, `bug`, `hotfix` | `fix` |
| `refactor` · `perf` · `chore` · `docs` · `test` · `style` · `ci` · `build` · `revert` | el mismo nombre |
| `release` | `chore`, con el asunto empezando por `release` (`chore(FB-40): release v1.4.0`) |
| `task` | según el diff: `refactor`, `chore`, `test`, `docs` (o `feat` si agrega funcionalidad visible) |
| `spike` | avisa que un spike no se mergea; si aun así quieren commit, usa `chore` |

## 3. Diff a analizar

```bash
git diff --staged --stat
git diff --staged
```

- Si **no hay nada en stage**, usa el árbol de trabajo (`git status --porcelain`, `git diff --stat`, `git diff`, y lee los archivos nuevos sin seguimiento) y dilo en la salida.
- **Ignora todo lo que esté bajo `specs/`.** Si al quitarlo no queda nada, dilo y no redactes commit.
- Lee los archivos clave cuando el diff solo no explique el propósito.

## 4. Formato

```
tipo(CODIGO): asunto

- viñeta
- viñeta
```

- **Asunto:** imperativo, en minúscula tras los dos puntos, sin punto final, máx. ~72 caracteres en total. Describe el **resultado** del conjunto, no un archivo.
- **Cuerpo:** 2–5 viñetas con los cambios relevantes (clase, módulo, capa) en el mismo orden en ambos idiomas. Sin listar todos los archivos.
- Mismo `tipo(CODIGO)` en las dos versiones; solo cambia el texto.
- En español: verbo en tercera persona del presente (`agrega`, `corrige`, `expone`).

## 5. Salida

Devuelve exactamente dos bloques, sin texto previo:

**English**
```
feat(FB-35): add cash flow summary by currency

- Add CashFlowSummaryService with per-currency aggregation
- Expose summary prop in CashFlowController
- Cover authorization and validation in Pest
```

**Español**
```
feat(FB-35): agrega resumen de flujo de caja por moneda

- Agrega CashFlowSummaryService con agregación por moneda
- Expone la prop summary en CashFlowController
- Cubre autorización y validación en Pest
```

Debajo, máximo 3 líneas: origen del diff (stage o árbol de trabajo) y número de archivos, rutas de `specs/` ignoradas si las hubo, y `No se ejecutó ningún comando que modifique el repositorio.`
