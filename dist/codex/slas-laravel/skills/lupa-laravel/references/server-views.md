# Vistas de servidor (PDF, correo, notificaciones) — checklist detallado

Léelo cuando el diff toque `resources/views/**` (salvo la vista raíz de Inertia `resources/views/app.blade.php`), `app/Mail/`, `app/Notifications/` o servicios que generen PDF. Aplica **en cualquier stack**: una API Laravel no tiene Blade para pantallas, pero sí puede renderizar PDF o correos desde el backend, y eso se revisa.

Son backend aunque lleven HTML y CSS: los genera el servidor, con datos del servidor. Los packs de React no aplican.

## Motor de PDF

Mira el motor en `composer.json` (o en el argumento `pdf=` del modo PR) y en el servicio que lo envuelve (p. ej. `app/Services/**/PdfEngine`). Las reglas de CSS y recursos dependen de él:

| Motor | Qué soporta | Ojo con |
|---|---|---|
| `mpdf/mpdf` | HTML/CSS 2.1 con extensiones; tablas, `float`, `position: absolute` limitado | Sin flexbox ni grid; fuentes UTF-8 desde `fontDir`/`fontdata`; descarga recursos remotos si se le pasan |
| `dompdf/dompdf`, `barryvdh/laravel-dompdf` | CSS 2.1 parcial; tablas | Sin flexbox ni grid; `isRemoteEnabled` abre descargas remotas; fuentes con `@font-face` cargadas en el servidor |
| `spatie/browsershot`, `spatie/laravel-pdf` | Chromium: CSS moderno | Proceso pesado (siempre en cola); `--no-sandbox`; URLs remotas = el servidor navega a ellas |
| `barryvdh/laravel-snappy`, `knplabs/knp-snappy` | wkhtmltopdf (WebKit viejo) | Sin flexbox moderno; `enable-local-file-access`; binario sin mantenimiento |

## 0. Bloqueantes (se suman a los B del pack, como B10/B4/B6 según el caso)

- 🔴 **HTML sin escapar con datos externos.** `{!! $variable !!}` con datos del usuario, del paciente, de la BD o de una API, sin pasar por un saneador explícito (`strip_tags` con lista blanca, `Purifier`, Markdown seguro). Inyecta HTML en el documento; en motores que descargan recursos, también abre SSRF. Excepción: HTML generado por el propio código (un `@include` ya renderizado, un SVG estático del repo, `json_encode` de constantes). Cita la línea y de dónde viene el dato.
- 🔴 **Recursos remotos controlables.** `<img src="http…">`, `url(http…)`, `<link href="http…">` o `isRemoteEnabled`/`enable-local-file-access` activados, cuando la URL viene de datos o el motor puede alcanzar la red interna. Las imágenes van con ruta local (`public_path()`, `storage_path()`) o en base64 desde el servidor.
- 🔴 **Consultas o lógica en la vista.** `@php` con `DB::`, `Model::`, `->where(`, relaciones perezosas en bucles (`@foreach ($order->items as …)` sin `with()` previo) o cálculos de negocio. Los datos llegan preparados desde el Service/DTO (B6, `slas-laravel:service-repository`).
- 🔴 **Datos sensibles fuera de lugar.** Datos personales o de salud en el asunto del correo, en el nombre del archivo PDF, en la URL de descarga pública o en logs del render (B10). Un PDF con datos sensibles servido sin autorización o con URL adivinable es B4.
- 🔴 **Texto de usuario hardcodeado** en la plantilla cuando el proyecto tiene más de un locale (B13). Títulos, etiquetas y textos legales van con `__()`.

## Resto

- 🔴 CSS que el motor no soporta y rompe la maquetación (flexbox/grid en mPDF o dompdf). Se maqueta con tablas.
- 🟡 Fuente sin soporte UTF-8 (tildes, ñ, símbolos) o no registrada en el motor.
- 🟡 Documento largo sin control de saltos de página (`page-break-inside: avoid` en filas o bloques, encabezado y pie del motor en vez de repetirlos a mano).
- 🟡 Componente o parcial existente (`x-pdf.*`, `pdf/partials/*`) reimplementado en otra plantilla (B11, redundancia).
- 🟡 Plantilla nueva en una versión vieja cuando el proyecto ya tiene `v2` (o la versión vigente), o mezcla de versiones en el mismo documento.
- 🟡 Fechas, números y montos formateados a mano en vez de con el helper o el locale del proyecto.
- 🟡 Generación de un PDF pesado o de un lote dentro del request en vez de en un Job (ver [performance.md](performance.md)).
- 🟡 Correo: Mailable o Notification que no implementa `ShouldQueue`; CSS en `<style>` en vez de en línea (los clientes de correo lo descartan); sin versión de texto plano cuando el proyecto la usa.
- 🟡 Plantilla PDF nueva o cambiada sin un test que la renderice (un test de feature que llame al servicio de PDF con factories y verifique que no lanza y que devuelve contenido). La falta de test en un documento con datos sensibles es B14.

## Cómo revisarla

LUPA no renderiza el PDF ni envía el correo: lo revisa leyendo. Para ver el resultado, el proyecto debe tener un test de render que corra en su CI.

```bash
rg -n '\{!!' resources/views/                                  # HTML sin escapar: ¿de dónde viene cada dato?
rg -n '@php|DB::|::query\(|->where\(' resources/views/        # consultas en la vista
rg -n '(src|href)="https?://|url\(.?https?://' resources/views/ # recursos remotos
rg -n 'display:\s*(flex|grid)' resources/views/pdf/            # CSS no soportado (mPDF/dompdf)
rg -n 'isRemoteEnabled|enable-local-file-access|setOption' app/ config/
rg -n 'implements ShouldQueue' app/Mail/ app/Notifications/
```

Contrasta cada hit con el diff: solo cuenta si la línea es nueva o cambió.
