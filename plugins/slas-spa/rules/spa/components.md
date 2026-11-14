---
paths:
  - "src/**/*.tsx"
---
<!-- ai-infra-code: rules-infra v0.1.0 — no editar en el proyecto; se sincroniza con /slas-core:sync -->
# Componentes y páginas (SPA)

Detalle: `slas-spa:spa-architecture` §2, §5 y §8; composición en `slas-react:react-composition`.

- Nunca importan el cliente HTTP ni un service: consumen el hook del módulo.
- Cero `any`. Props con `interface` nombrada; tipos de dominio importados de la carpeta de interfaces.
- La página orquesta: llama al hook y compone. No define componentes dentro de otro componente.
- Toda vista con datos cubre los tres estados: cargando, error (con reintento) y vacío.
- Errores de validación junto a su campo; botón de guardar deshabilitado mientras `isSaving`.
- Primitivos de UI sin datos, sin services, sin hooks ni contextos de dominio: todo por props.
- Busca el primitivo existente antes de crear uno; si no encaja, se extiende por props.
- Componente usado por dos módulos sube a la carpeta compartida.
- Navegación con el router (`Link`, `useNavigate`); nunca `window.location` ni `<a href>` interno.
- El usuario y los permisos se leen del contexto de auth, nunca del almacenamiento.
- Gating de acciones sensibles con el helper del proyecto (el backend autoriza igual).
- Sin `dangerouslySetInnerHTML` con HTML no sanitizado.
- Página pública: componente de meta con title, description y canonical (`slas-spa:seo-react-spa`).
- Comentarios mínimos, máximo 100 caracteres.
