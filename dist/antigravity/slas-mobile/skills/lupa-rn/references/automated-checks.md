# Verificaciones automáticas para el review móvil

Ejecútalas acotadas al diff y en solo lectura. Ajusta las rutas a la estructura real del `project-profile` y la rama base a la de `.claude/ai-infra.json`. Un hit solo cuenta si la línea es **nueva** y, tras leerla, viola la regla.

---

## 1. Tipos y lint sobre los archivos tocados

```bash
BASE=main   # rama base según ai-infra.json
CHANGED=$(git diff "$BASE"...HEAD --name-only --diff-filter=ACM -- '*.ts' '*.tsx')

# Tipos: comando del project-profile, filtrado por los archivos del diff
npx tsc --noEmit 2>&1 | grep -F -f <(printf '%s\n' $CHANGED)

# Lint acotado
printf '%s\n' $CHANGED | xargs -r npx eslint
```

## 2. Greps por bloqueante

```bash
# M1 — tipado
rg -n ': any\b|as any|<any>' --glob '!node_modules'

# M2 — capa de datos: pantallas o componentes que saltan el hook; segundo cliente HTTP
rg -n "from ['\"]@/(api/|services/)" app/ components/
rg -n "axios\.create" --glob '!node_modules'

# M3 — primitivos contaminados con datos o dominio
rg -n "@/api/|@/services/|@/context/|@/hooks/use[A-Z]" components/ui/ components/forms/

# M4 — lógica o componentes dentro de app/
rg -n "axios|@/services/|StyleSheet\.create|function [A-Z]\w+\(" app/

# M5 — helpers con nombres distintos y el mismo propósito
rg -n 'export (const|function) (format|parse|map|normalize|group|build|to)[A-Z]' utils/ hooks/ interfaces/

# M6 — nombres opacos y handlers numerados
rg -n '\b(const|let)\s+(data\d?|item|obj|arr|tmp|aux|res|val|x|y)\b\s*=' --glob '!node_modules'
rg -n '(function|const)\s+handle\d|doSomething' --glob '!node_modules'

# M8 — versión legacy de la API en código nuevo (ajusta el prefijo legacy)
rg -n "['\"]/?v1/" services/ hooks/

# M9 — estilos, tema y web-ismos
rg -n '#[0-9a-fA-F]{3,8}\b' --glob '*.tsx' --glob '!node_modules'
rg -n "useColorScheme.*from ['\"]react-native['\"]" --glob '!node_modules'
rg -n 'style=\{\{' --glob '*.tsx' --glob '!node_modules'
rg -n '<div|<span|className=|onClick=' --glob '*.tsx' --glob '!node_modules'

# M10 — configuración raíz
git diff "$BASE"...HEAD -- package.json tsconfig.json app.json 'app.config.*' eas.json \
  'eslint.config.*' babel.config.js metro.config.js .env.example config/env.ts
rg -n '"\*"|"latest"|">=' package.json
rg -n 'process\.env' --glob '!node_modules' --glob '!config/env.ts'
rg -n 'eslint-disable' --glob '!node_modules'

# M11 — crash o bucle en dispositivo
rg -n 'router\.(back|dismissTo|replace|push)|set\w*(Visible|Open)\(false\)' hooks/ components/ app/ -C3
rg -n 'onEndReached' --glob '*.tsx' -C3
rg -n 'data\.length' hooks/

# M12 — seguridad
rg -n 'EXPO_PUBLIC_[A-Z_]*(SECRET|PRIVATE|PASSWORD|TOKEN)' .env.example config/env.ts
rg -n 'console\.(log|info|debug)' --glob '!node_modules'
```

## 3. Patrones móviles y de contrato

```bash
rg -n 'parseFloat|Number\(' --glob '*.tsx' --glob '!node_modules'   # decimales del backend
rg -n '<TextInput' components/ app/                                  # input crudo
rg -n 'FormData|_method=|isRNFile' services/                         # uploads
rg -n 'Alert\.alert' --glob '!node_modules'                          # diálogos nativos
rg -n '<Modal' --glob '*.tsx' -A6 | rg -v onRequestClose             # atrás de Android
rg -n 'keyExtractor=.*index' --glob '*.tsx'                          # keys por índice
```

## 4. Huérfanos de migración

Por cada artefacto legacy que la migración deja atrás (service, hook, componente, tipos):

```bash
rg -n "from ['\"]@/services/LegacyProductService" . --glob '!node_modules'
rg -n "useLegacyProducts\b" . --glob '!node_modules'
```

Sin hits fuera de sí mismo → huérfano → 🔴 eliminar en el mismo PR. Con hits → pendiente, nombrando quién lo retiene.

---

Los greps de M5, M6 y `style={{` orientan; el veredicto sale de leer. Un estilo inline puntual y estático no es lo mismo que un objeto recreado en cada fila de un `renderItem`.
