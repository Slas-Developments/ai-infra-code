---
name: seo-react-spa
description: SEO técnico para SPAs React con Vite sin SSR. Cubre el componente de meta con react-helmet-async, meta por página, JSON-LD, sitemap y robots, y el problema de los crawlers sociales que no ejecutan JavaScript (imagen OG por página) con sus soluciones del lado servidor. Úsala al crear o modificar páginas públicas, rutas nuevas o al auditar indexación y previsualizaciones al compartir.
argument-hint: "página o problema de SEO (nueva página pública, perfil compartible, OG image)"
---

# SEO en una SPA React sin SSR

Los valores propios del proyecto (dominio, nombre del sitio, imagen OG por defecto, handle social, IDs de analítica, rutas públicas, schemas de cada página) están en el `project-profile` y en `.claude/rules/business/`. Esta skill define el patrón.

---

## 1. El problema de fondo

```
Navegador:          GET /ruta → index.html vacío → JS carga → React pinta → <meta> por página ✅
Crawler social:     GET /ruta → index.html vacío → NO ejecuta JS → lee solo el <meta> estático ❌
Googlebot:          GET /ruta → index.html → renderiza JS (en diferido) → ve el <meta> por página ✅ (con retraso)
```

- `react-helmet-async` mejora lo que ven los buscadores que ejecutan JS (Google, Bing), los títulos de pestaña y el historial.
- **No resuelve** las previsualizaciones en WhatsApp, Facebook, LinkedIn, X, Telegram, Slack o Discord: esos crawlers leen solo el `index.html`. Para ellos, toda URL comparte la imagen y el título por defecto.
- Cualquier requisito de "al compartir este enlace debe verse la imagen/título de esta página" necesita una solución **del lado servidor** (§6).

---

## 2. Arquitectura (convención)

```
index.html                    ← meta y OG por defecto del sitio (lo único que ven los crawlers sociales)
src/seo/seo.config.ts         ← fuente de verdad: siteUrl, siteName, locale, defaults, handle social
src/components/SEOHead/       ← componente de meta por página (react-helmet-async)
  └── BaseSEO.tsx             ← defaults montado una vez en la raíz de la app
src/{Sitio}/{Pagina}/         ← cada página pública monta su componente de meta
public/robots.txt
public/sitemap.xml            ← o generado (§5)
public/opengraph/default.png  ← imagen OG por defecto, 1200×630
```

- `HelmetProvider` envuelve la app una sola vez.
- **Nunca** se escribe el dominio a mano en un componente: se importa de `seoConfig`.

```ts
export const seoConfig = {
  siteName: "",
  siteUrl: "",
  htmlLang: "es",
  locale: "es_ES",
  defaultTitle: "",
  defaultDescription: "",
  defaultOgImage: "/opengraph/default.png",
  twitterHandle: "",
} as const;
```

---

## 3. Componente de meta por página

```tsx
import { Helmet } from "react-helmet-async";
import { seoConfig } from "../../seo/seo.config";

type JsonLd = Record<string, unknown>;

export interface SEOHeadProps {
  title: string;
  description: string;
  path: string;
  image?: string;
  imageAlt?: string;
  type?: "website" | "profile" | "article";
  noindex?: boolean;
  structuredData?: JsonLd | JsonLd[];
}

const toAbsoluteUrl = (url: string) => (url.startsWith("http") ? url : `${seoConfig.siteUrl}${url}`);

export const SEOHead = ({ title, description, path, image, imageAlt, type = "website", noindex = false, structuredData }: SEOHeadProps) => {
  const fullTitle = `${title} | ${seoConfig.siteName}`;
  const canonical = `${seoConfig.siteUrl}${path}`;
  const ogImage = toAbsoluteUrl(image ?? seoConfig.defaultOgImage);
  const schemas = structuredData ? (Array.isArray(structuredData) ? structuredData : [structuredData]) : [];

  return (
    <Helmet>
      <html lang={seoConfig.htmlLang} />
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      {noindex && <meta name="robots" content="noindex, nofollow" />}
      <meta property="og:type" content={type} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={ogImage} />
      {imageAlt && <meta property="og:image:alt" content={imageAlt} />}
      <meta property="og:locale" content={seoConfig.locale} />
      <meta property="og:site_name" content={seoConfig.siteName} />
      <meta name="twitter:card" content="summary_large_image" />
      {schemas.map((schema, index) => (
        <script key={index} type="application/ld+json">{JSON.stringify(schema)}</script>
      ))}
    </Helmet>
  );
};
```

Reglas por página pública:

- `title` < 60 caracteres (sin contar el sufijo del sitio); `description` ~150–160 caracteres, única por página.
- `path` es la ruta exacta del router; el canonical se construye desde `seoConfig.siteUrl`. Sin parámetros de tracking en el canonical.
- Imagen OG con **URL absoluta**, 1200×630, accesible sin autenticación.
- Páginas de auth y del panel: `noindex` además del `Disallow` en robots.
- Páginas con datos remotos (perfiles, detalle): el componente de meta se monta **cuando hay datos**; mientras carga, se usan los defaults o un título genérico. Un 404 de datos pinta `noindex`.
- `keywords` no aporta a Google; si el proyecto lo usa por costumbre, no es un hallazgo, pero no sustituye a `description`.
- HTML semántico (`<main>`, `<h1>` único, `<section>`, `<nav>`), imágenes con `alt` y `loading="lazy"` bajo el pliegue.

---

## 4. JSON-LD

Cada página pública declara al menos un schema; el tipo depende del contenido.

| Página | Schema |
|---|---|
| Home | `WebSite` (+ `SearchAction` si hay buscador interno) y `Organization` |
| Listado / directorio | `CollectionPage` (o `ItemList`) con `isPartOf` → `WebSite` |
| Detalle de una entidad | el tipo específico de schema.org (`Person`, `Product`, `LocalBusiness`, `Physician`…) + `BreadcrumbList` |
| Página informativa | `WebPage` con `isPartOf` → `WebSite` |
| FAQ | `FAQPage` |

```ts
const webPageSchema = (name: string, path: string, description: string) => ({
  "@context": "https://schema.org",
  "@type": "WebPage",
  name,
  url: `${seoConfig.siteUrl}${path}`,
  description,
  isPartOf: { "@type": "WebSite", url: seoConfig.siteUrl, name: seoConfig.siteName },
});

const breadcrumbSchema = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: `${seoConfig.siteUrl}${item.path}`,
  })),
});
```

- Los builders de schemas viven en `src/seo/` (uno por tipo), no copiados en cada página.
- El contenido del schema coincide con lo visible en la página (Google penaliza datos que no se muestran).
- Campos opcionales que el backend puede no enviar se omiten, no se rellenan con `undefined` o cadenas vacías.

---

## 5. robots.txt y sitemap

**robots.txt**

- `Disallow` para todas las rutas del panel autenticado y de auth, y para parámetros de tracking si generan duplicados.
- `Sitemap:` con la URL absoluta del sitemap.
- Al agregar una ruta: si es privada o de auth → `Disallow`; si es pública → verificar que no quede bloqueada por un patrón existente.

**sitemap.xml**

- Incluye solo rutas públicas indexables y canónicas.
- Estático: se actualiza en el mismo cambio que agrega una página pública (`<loc>`, `<lastmod>`).
- **Entidades dinámicas** (perfiles, productos, artículos): un sitemap estático se desactualiza en cuanto se crea una entidad. La solución correcta es que el **backend genere el sitemap** (endpoint `GET /sitemap.xml` o un job que lo escribe en el hosting) a partir de las entidades públicas activas. Si aún es estático, déjalo anotado como deuda.

---

## 6. Imagen y título por página para crawlers sociales

El navegador del usuario no es el problema; lo es el crawler que no ejecuta JS. Soluciones, de mayor a menor impacto:

**A. Prerender de meta en el servidor según User-Agent (recomendada)**

El servidor que entrega la SPA (o el backend detrás de un proxy) intercepta las rutas compartibles:

```
GET /perfil/{slug}
  UA de crawler social → HTML mínimo con <title>, og:*, twitter:* de esa entidad (+ redirect para humanos)
  UA de navegador      → index.html → la SPA toma el control
```

Necesita: un endpoint del backend con los datos públicos de la entidad (nombre, imagen, descripción), detección de User-Agents (`facebookexternalhit`, `Twitterbot`, `LinkedInBot`, `WhatsApp`, `TelegramBot`, `Slackbot`, `Discordbot`) y una plantilla HTML mínima. Es trabajo del backend o del hosting, no de la SPA: el frontend documenta las rutas compartibles y el formato de imagen.

**B. Inyección de meta en el edge / servidor para todas las peticiones**

Un worker (Cloudflare, Netlify, Vercel Edge) o el servidor (Nginx + backend) reescribe el `<head>` del `index.html` para las rutas dinámicas. Sirve a crawlers y humanos sin detección de UA.

**C. Servicio de prerender (Prerender.io, Rendertron)**

Proxy que sirve una versión renderizada a los crawlers. Sin cambios de código, con coste y una dependencia externa.

**D. Imagen OG generada**

Endpoint que compone una imagen 1200×630 por entidad (`/og/{tipo}/{slug}.png`). Complementa a A o B (alguien tiene que poner esa URL en el `<head>` estático); por sí sola no resuelve nada.

**E. Migrar a SSR/SSG** (framework con renderizado en servidor o prerender en build de las rutas públicas). Solo si el SEO público es central y las soluciones anteriores no alcanzan; es una decisión de arquitectura, no un ajuste.

`index.html` solo se edita para los defaults del sitio y scripts globales (analítica). El SEO por página nunca va ahí.

---

## 7. Validación

- Google Rich Results Test (JSON-LD).
- Facebook Sharing Debugger y la vista previa de LinkedIn (OG real que leen los crawlers).
- `curl -A "facebookexternalhit/1.1" https://<dominio>/<ruta>`: muestra lo que realmente recibe un crawler social.
- Google Search Console: cobertura e indexación tras publicar.

---

## Checklist

**Página pública nueva**

- [ ] Monta el componente de meta con `title`, `description` y `path`.
- [ ] `title` < 60 caracteres; `description` única de ~150–160.
- [ ] Canonical construido desde `seoConfig`; sin dominio hardcodeado.
- [ ] Al menos un schema JSON-LD adecuado; breadcrumbs en páginas de detalle.
- [ ] Imagen OG absoluta y pública.
- [ ] Ruta en el sitemap (o cubierta por el sitemap generado) y no bloqueada en robots.
- [ ] HTML semántico y `<h1>` único.

**Ruta privada o de auth nueva**

- [ ] `noindex` y `Disallow` en robots.

**Página compartible con imagen propia**

- [ ] Ruta documentada como compartible y solución del lado servidor (§6) implementada o anotada como deuda.
- [ ] Verificado con `curl` usando UA de crawler social.
