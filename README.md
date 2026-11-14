# ai-infra-code

Infraestructura de IA para el desarrollo de código de **SLAS**.

Es un **marketplace privado de plugins de Claude Code** con los agentes, skills, rules y hooks que usa el equipo en todos sus proyectos. Incluye un **espejo automático** para otros entornos de IA (Codex, Kiro, Grok, Cursor, Copilot, Factory, Gemini y Amp).

> Estado: en construcción. El diseño completo está en [docs/PROPUESTA.md](docs/PROPUESTA.md).

## Agentes

| Agente | Significado | Rol |
|---|---|---|
| **NEXO** | Núcleo EXperto Orquestador | Monolitos Laravel + Inertia + React |
| **ATLAS** | Arquitecto Técnico de Laravel API Services | APIs Laravel |
| **IRIS** | Interfaces React con Integración de Servicios | Frontends React + TS (SPA) |
| **NOVA** | Navegación, Orquestación y Vistas para Apps | Apps React Native + Expo |
| **LUPA** | Lector Unificado de Pull requests y Arquitectura | Code review según el stack |
| **THOT** | Textos de Historial, Objetivos y Trazabilidad | Commits y comments de PR |
| **HERMES** | Herramienta de Estructura de Ramas, Merges y Estrategia de Sprints | Creación de ramas |

## Plugins

| Plugin | Contenido |
|---|---|
| `slas-core` | LUPA, THOT, HERMES, git, review, hooks de seguridad, generador del espejo |
| `slas-laravel` | ATLAS y backend Laravel compartido |
| `slas-react` | React web compartido (composición, buenas prácticas, UX/UI) |
| `slas-inertia` | NEXO y el contrato Inertia ↔ TypeScript |
| `slas-spa` | IRIS y la arquitectura de SPA |
| `slas-mobile` | NOVA y la arquitectura de React Native |

## Uso en un proyecto

Requisito: acceso de lectura a este repo y credenciales de git configuradas (`gh auth login` y luego `gh auth setup-git`).

En el `.claude/settings.json` del proyecto:

```json
{
  "extraKnownMarketplaces": {
    "slas-ai-infra-code": {
      "source": { "source": "github", "repo": "Slas-Developments/ai-infra-code" },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "slas-core@slas-ai-infra-code": true
  }
}
```

Agrega los demás plugins según el tipo de proyecto (ver la sección 2.2 de la propuesta).
