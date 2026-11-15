# Verificaciones automáticas — lupa-spa

Léelo al empezar la revisión. Todo es **solo lectura**. Ajusta las carpetas a las rutas reales del `project-profile` (aquí se usan las convencionales: `src/api`, `src/Services`, `src/hooks`, `src/Interfaces`, `src/components/ui`).

**Los hits son pistas, no veredictos.** Un hit solo cuenta si la línea es nueva o modificada en el diff, y se confirma leyendo el código.

## Archivos del diff

```bash
BASE_REF=${BASE_REF:-origin/develop}   # rama base según .claude/ai-infra.json
git diff "$BASE_REF"...HEAD --name-only --diff-filter=ACM -- '*.ts' '*.tsx' > /tmp/lupa-spa-files.txt
```

## Tipos y lint (acotados al diff)

```bash
npx tsc --noEmit 2>&1 | grep -F -f /tmp/lupa-spa-files.txt
xargs -r npx eslint < /tmp/lupa-spa-files.txt
```

Usa los comandos del `project-profile` si difieren. No corras el build salvo que se pida: `tsc --noEmit` cubre el type-check. Errores en archivos que el diff no toca son ruido preexistente: dilo en el reporte y no los cuentes.

## Capa de datos (S1, S2)

```bash
# S1 — HTTP fuera de services o segunda instancia del cliente
rg -n "axios\.(get|post|put|patch|delete|create)\(|\bfetch\(" src/ --glob '!src/api/**' --glob '!src/Services/**'
rg -n "axios\.create\(" src/

# S2 — componentes/páginas/contextos que saltan el hook
rg -n "from ['\"].*(/api/api|/Services/)" src/ --glob '*.tsx'
rg -n "from ['\"].*(/api/api|/Services/)" src/context/

# Primitivos contaminados con datos o dominio
rg -n "api/api|Services/|from ['\"].*hooks/use" src/components/ui/
```

## Contrato con la API (S3, S4, S7)

```bash
# S3 — versiones por service (revisa que cada archivo use una sola)
rg -n "['\"\`]/?v[0-9]+/" src/Services/
rg -n "const BASE" src/Services/

# S4 — tipado de respuestas
rg -n ": any\b|as any|<any>" src/
rg -n "api\.(get|post|put|patch|delete)\(" src/Services/ | rg -v "<"
rg -n "Record<string, unknown>" src/Services/ src/hooks/

# S7 — paginación
rg -n "\.data\.length|\.length\s*\)\s*;?\s*//.*total|total.*\.length" src/hooks/

# Params sin limpiar
rg -n "params:\s*\{|params:\s*[a-z]+\s*[,}]" src/Services/

# Decimales operados en el cliente
rg -n "parseFloat\(|Number\(" src/ --glob '*.tsx' --glob 'src/hooks/**'
```

## Hooks (S6, S8)

```bash
# Errores tragados
rg -n "catch\s*(\(\w*\))?\s*\{\s*\}" src/
rg -n -A2 "catch" src/hooks/ | rg "console\.(log|error)" 

# Efectos de lectura sin cancelación (abre los hooks con hits y comprueba AbortController)
rg --files-without-match "AbortController|signal" $(rg -l "useEffect" src/hooks/)
```

## Sesión, auth y secretos (S5, S9)

```bash
# S5 — acceso directo al almacenamiento del token
rg -n "localStorage\.(get|set|remove)Item\(['\"](token|user|auth)" src/ --glob '!src/api/**'
rg -n "Authorization" src/ --glob '!src/api/**'
rg -n "console\.(log|info|debug).*([Tt]oken|password|credential)" src/

# Secretos en variables públicas
rg -n "VITE_[A-Z_]*(SECRET|PRIVATE|TOKEN|PASSWORD|KEY)" src/ .env.example
rg -n "dangerouslySetInnerHTML" src/

# S9 — navegación fuera del router
rg -n "window\.location\.(href|assign|replace)|<a\s+href=['\"]/" src/
```

## SEO y rutas (S10)

```bash
git diff "$BASE_REF"...HEAD -- src/routes/ public/robots.txt public/sitemap.xml index.html
# Páginas públicas tocadas sin componente de meta (ajusta el nombre del componente)
for f in $(grep -E "src/(Site|Sitio|pages/public)/" /tmp/lupa-spa-files.txt); do rg -q "SEOHead|SEOHelmet|<Helmet" "$f" || echo "sin meta: $f"; done
```

## Legacy y huérfanos (S11)

```bash
# Patrones legacy declarados en el project-profile (ejemplo: librería de UI o de alertas reemplazada)
rg -n "from ['\"]<paquete-legacy>" $(cat /tmp/lupa-spa-files.txt)

# Huérfanos: por cada artefacto legacy que la migración deja atrás
rg -n "from ['\"].*<NombreServiceLegacy>['\"]" src/
rg -n "\b<useHookLegacy>\b" src/
```

Un artefacto sin hits fuera de sí mismo es huérfano → eliminar en el PR.

Los `<…>` no se ejecutan tal cual: se sustituyen por los paquetes, services y hooks legacy que declara el `project-profile` (sección de desviaciones o deuda). Si el perfil no declara legacy, S11 queda como n/a.

## Configuración raíz (S12)

```bash
git diff "$BASE_REF"...HEAD -- package.json 'tsconfig*.json' 'eslint.config.*' 'vite.config.*' .env.example
rg -n '"\*"|"latest"|">=' package.json
rg -n "eslint-disable" $(cat /tmp/lupa-spa-files.txt)
```
