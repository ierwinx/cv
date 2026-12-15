# ierwinx.com

Portafolio y landings de las apps de Erwin (iBridge, iPlist, iJson, iCSV, iXML, Super Pets, iLegato, La Baraja, iMount, iSyntonic, iRar, WolfGit,
iTunes, iSpecter, iConverter, LiveWallpapers), sus cursos de programación (`/cursos/`) y su CV privado. Sitio **estático** en GitHub Pages
(dominio `ierwinx.com`, repo público `ierwinx/cv`).

El plan completo y su porqué están en `docs/REDISENO.md`. Este archivo es la guía de trabajo.

## Comandos

```sh
npm run dev                       # diseñar: recarga en caliente en http://localhost:4321 (sin bloque SEO)
npm start                         # ver como producción: build completo + astro preview en http://localhost:4321
npm run build                     # astro build + tools/cv_pdf.py (CV en PDF) + tools/seo.py sobre dist/
npm run check                     # astro check (tipos, TS estricto) + tools/check_site.py (URLs, local, SEO)
SITE=https://ierwinx.com npm run build   # lo que hace el deploy
```

El deploy (`.github/workflows/deploy.yml`) corre en cada push a `master`: `npm ci`, el build con
`SITE=https://ierwinx.com`, `npm run check` y publica `dist/`. Python 3.9 en local: `tools/*.py` sin sintaxis
posterior a 3.9.

## Arquitectura

Astro 7 con salida estática y **cero framework en el navegador**. Los componentes `.astro` se resuelven al
compilar; en el navegador solo corre TypeScript vanilla. `build.format: 'preserve'` mantiene las URLs exactas:
`src/pages/ibridge/index.astro` → `/ibridge/index.html` y `src/pages/superpets/privacy.astro` →
`/superpets/privacy.html`.

```
src/data/apps.json     FUENTE ÚNICA de cada app: nombre, versión, tamaño, release/App Store, título/descripción SEO,
                       ícono, tema y `home` (subtítulo del menú, ícono de la home, «Nuevo»). Su orden es el de la home
                       También `glyphs` (símbolos/emojis que flotan en el fondo) y `theme.vars` (tokens de color)
src/data/legal.json    datos REALES de cada app de Mac para /<slug>/privacy, terms y support (sacados de su repo:
                       Info.plist, entitlements, red, dónde guarda datos, licencia, FAQ). Super Pets, iLegato, iSyntonic y La Baraja tienen
                       sus propias páginas
src/data/home.json     textos de los spotlights de la home (lema, funciones, cifras, botones, colores)
src/data/cv.json       CV en es/en: la página /CV/ (`web`) y la hoja PDF (`pdf`, ver «CV en PDF»); en /CV/ los años se calculan al cargar
src/data/site.json     marca, URL de producción, base de GitHub Releases, descripción de la home
src/lib/apps.ts        getApp(slug), downloadUrl(app) · src/lib/legal.ts: getLegal(slug), legalPaths()
src/lib/contact.ts     contactAttrs(): a dónde envía el formulario de contacto y si pide reCAPTCHA (al compilar)
src/styles/            tokens.css (nombres canónicos) · base.css · document.css (en todas: .reveal, aro del cursor)
                       · effects.css (aurora, toast y keyframes fx-* de las páginas aurora)
                       · devices.css (marcos de iPhone y iPad con capturas: iSyntonic y La Baraja)
src/styles/pages/      lo que es exclusivo de una página (home.css, ilegato.css, cv.css…)
src/layouts/           BaseLayout (head, favicon, fuentes, seasonal, «saltar al contenido») · AppPage (head de una
                       app desde apps.json, banner de App Store) · AppLayout (AppPage + tema, ambiente, nav y toast)
src/components/layout  Ambient, Nav (la de Super Pets), Footer (columnas App/Legal y nombre gigante), Toast
src/components/ui      Button (el de iLegato), DownloadButton, StoreButtons (App Store y Google Play de una app, o
                       «Próximamente»), GlyphField (símbolos flotantes de iJson), Grain (ruido de fondo con props),
                       Icon (ÚNICA fuente de SVG: apple, android, google-play, flechas…), ContactForm (→ micro Backierwinx)
src/components/legal   LegalShell: documento de privacidad/términos/soporte de src/pages/[slug]/*.astro ·
                       PrivacyOwner, PrivacyClosing y SupportContact: bloques que se repiten en todas las legales
src/components/sections Hero, Section, Bento/BentoCard, Steps, Stats, CompareTable, Principles, Faq, DownloadCta
src/components/mockups Window: la ventana de macOS (variante bar de la home; hero: escenario 3D) · AppWindow = Window
                       hero + window.css (páginas aurora)
src/components/demos   <App>Demo.astro + <app>.css: demos que comparten la página de la app y la home
                       (IbridgeDemo también es la de iMount con variant="imount": las dos apps comparten interfaz)
src/components/home    Spot (spotlight genérico), menú/órbita/dock (AppIcon, BrandMark) y los visuales propios de la home
src/components/<app>   piezas de una sola app: SuperpetsShell, IlegatoShell, cv/Resume
src/scripts/init.ts    comportamiento común, activado por clases/atributos (ver abajo)
src/scripts/core/      dom ($, $$, esc), motion (sleep, reduceMotion, finePointer, coarsePointer, hoverPointer,
                       whileVisible), loop (frameLoop), ambient, reveal (initReveal, onceVisible), scroll
                       (onScrollProgress, initScrollProgress, initScrollVar, initNavScrolled), cursor (initCursorGlow),
                       counters (countUp, initCounters), pointer (tilt, initTilt, initMagnetic), celebrate (confetti,
                       toast), nav (initNav, initSectionSpy), contact (initContactForm, initContactForms)
src/scripts/demos/     <app>.ts → export function mount(root)  (ibridge, ixml, wolf, iconverter, livewallpapers) · itunes/: tema,
                       búfer de celdas, biblioteca y atajos de la TUI de iTunes (la usan /itunes/ y la home)
src/scripts/home/      visuales de la home → mount(root) (editores, iTunes, espectrograma, iRar)
src/scripts/pages/     el script de cada página con diseño propio (home.ts, itunes.ts, cv.ts…)
public/                se copia tal cual a dist/: imágenes, CNAME, verificaciones y assets/seasonal.*
tools/                 seo.py, cv_pdf.py, check_site.py, release.sh, indexnow.py, og-maker.html, og-receiver.py
```

### Reglas para no volver a duplicar

- **Antes de escribir algo, busca si ya existe** en `components/` o `scripts/core/`. Si una página tiene algo bueno
  que otra querría (FAQ, tour, galería, comparativa…), conviértelo en componente y úsalo en las dos.
- **Colores, fuentes y radios solo con tokens** (`--bg --bg-2 --text --muted --line --surface --a1..--a4 --grad
  --panel-rgb --toast-bg --icon-stroke --confetti --font-sans --mono`). Cada app los define en
  `apps.json → theme.vars`; `AppLayout` los pone en `<html style>`. Nada de hex sueltos en componentes
  compartidos: si hace falta un tono derivado, usa `color-mix(in srgb, var(--a1) 45%, transparent)`.
- **CSS en archivos `.css` importados** desde el componente o la página, nunca en `<style>` con alcance de Astro:
  las demos generan HTML con `innerHTML`, que no lleva el atributo de alcance. Prefija las clases de cada demo
  (`.ib-demo …`) para que convivan en la home.
- **Comportamiento por atributos** en las páginas del sistema aurora (`AppLayout`), sin JS propio: `.reveal` (aparece al hacer scroll, escalonado), `.tilt`
  (inclinación 3D y brillo), `.magnetic` (botón que sigue al cursor), `[data-download]` (confeti + `#toast`),
  `[data-scroll-tilt]` (ventana del hero que se endereza), `#progress` y `#stars`. Todo respeta
  `prefers-reduced-motion`.
- **Demos:** `mount(root)` busca todo dentro de `root` (nunca en `document`) y en cada vuelta hace
  `await visible()` (`whileVisible`), así no gastan CPU fuera de pantalla; con movimiento reducido pintan un cuadro
  fijo. Si la página de la app y la home muestran lo mismo, es **una sola demo** en `components/demos` +
  `scripts/demos` (WolfGit, iConverter, LiveWallpapers); lo que solo existe en la home va en `components/home` + `scripts/home`.
- **Un script de entrada por página:** los componentes de demo de la home y los compartidos (WolfDemo,
  IconverterDemo) solo traen marcado y CSS; los monta el script de la página (`home.ts` tiene la lista `DEMOS`).
  Así una página carga 2–4 archivos JS. `scripts/core` va junto en un solo chunk `core` (`astro.config.mjs`).
- **Efectos comunes con opciones, nunca reimplementados:** `confetti(canvas, x, y, {colores, física…})`,
  `toast(mensaje, {className, ms})` y `countUp(el, {duration, power, format})` / `initCounters()` de `core`. Cada
  página pasa sus parámetros para conservar su estilo (ver WolfGit, iCSV, Super Pets).
- **Canvas animados con `frameLoop(draw, {fps, visible})`** (`core/loop`): se pausa con la pestaña oculta o el canvas
  fuera de pantalla. Los fondos que se mueven despacio van a `fps: 30`; lo que avanzaba «por fotograma» se multiplica
  por `k` para mantener la velocidad. Los degradados difusos se pintan a baja resolución (¼ o menos).
- Las animaciones CSS de los bloques fuera de pantalla se pausan solas (script inline de `BaseLayout` +
  `[data-offscreen]` en `document.css`).
- **Ganchos de las demos con prefijo** (`data-ic-*`, `data-tui`…): nunca `data-count` u otros nombres que usen
  `core` o las páginas, o los dos scripts pelean por el mismo elemento.
- **Los scripts del navegador no importan `cv.json` ni `site.json`:** el primero pesa 11 KB y el segundo trae la
  URL de producción. Si un script necesita un dato, la página lo pone en un atributo `data-*` al compilar.
- **TypeScript estricto** en todo `src/scripts` (`astro check` lo valida en `npm run check` y en el deploy). Nada
  de `$`/`$$`/`esc`/`sleep` locales: impórtalos de `scripts/core`.
- **Las páginas con diseño propio también usan `core`**, con opciones para conservar su estilo:
  `initReveal(selector, {className, stagger, group, delayVar, batchDelay, onEnter})` (aparición y lo que arranca al
  verse), `onceVisible(el, fn)`, `initScrollProgress(bar, 'scaleX'|'width')` / `onScrollProgress(fn)`,
  `initCursorGlow({el, mode, x, y, ease, fineOnly})`, `tilt(el, {deg, unit, x, y, extra, rotate})`,
  `initMagnetic(selector, {fx, fy, vars})`, `finePointer`/`reduceMotion`. `npm run check` avisa si una página vuelve
  a escribir a mano el reveal, la barra de progreso, `--mx/--my` o un `matchMedia` de puntero o movimiento.
- **Un solo `.reveal`** (en `document.css`): cada página ajusta variables (`--reveal-from`, `--reveal-filter`,
  `--reveal-dur`, `--reveal-ease`, `--reveal-filter-ease`, `--reveal-opacity`, `--d` para el retraso), no la regla.
- **`@keyframes` siempre con prefijo:** `fx-` en `effects.css`, `<página>-` en `styles/pages/<página>.css`
  (`home-float`, `itunes-blink`) y el de la demo en las demos (`ib-`, `ix-`, `tui-`). Todo el CSS es global; dos
  `@keyframes float` distintos en la misma página se pisan. `npm run check` lo verifica.
- **Hex solo en declaraciones de variables** dentro de `components/`: la paleta propia de una demo va al principio de
  su hoja (`:root { --ib-gray-95: #f2f2f4 }`) y las reglas usan `var(--ib-…)`. `npm run check` lo verifica.
- **Imágenes en WebP** con `width`/`height` reales en el `<img>` (evita saltos de diseño): capturas a lo más al
  doble de su tamaño en pantalla, íconos de página a 512 px. Los PNG grandes solo para favicon/`apple-touch-icon`
  (`apps.json → icon`, `touchIcon`) y para `tools/og-maker.html`. El ícono que se ve en las páginas es
  `apps.json → home.logo`.
- **Datos al compilar, no en el navegador:** versiones, tamaños, enlaces de tienda, años y textos repetidos salen de
  `src/data/*.json` en el `.astro`. El JS solo anima.
- **`<Bento>` sin huecos:** la cuadrícula es de 6 columnas y una tarjeta mide 2 si no lleva `span` (3 o 4). Cada
  fila debe sumar 6 (p. ej. `4+2`, `2+2+2`, `3+3`); si no, queda un espacio vacío en escritorio. `npm run check` lo
  verifica.
- Comentarios y textos en español, como el resto del proyecto.

### Página de una app

```astro
<AppLayout slug="ibridge" stars nav={[['#funciones', 'Funciones']]} toast="🎉 ¡Gracias por descargar…!">
  <Hero …><IbridgeDemo /></Hero>
  <main id="contenido"> <Section …><Bento>…</Bento></Section> … <DownloadCta …/> </main>
  <Footer slot="footer" app={app} note="…" tagline="…" />
</AppLayout>
```

`AppLayout` toma de `apps.json` el título, la descripción, el ícono, el `theme-color`, las fuentes de Google y los
tokens. Para una app nueva: añade su entrada en `apps.json` (con `theme`, `icon`, `title`, `description` y `home`),
crea `src/pages/<slug>/index.astro`, sus imágenes en `public/<slug>/` y su spotlight en `home.json`.

**Páginas con diseño propio** (iJson, iPlist, iCSV, iRar, WolfGit, iTunes, iSpecter, iConverter, Super Pets, iLegato,
home y CV) no usan el sistema aurora: `AppPage` (o `BaseLayout`) + `styles/pages/<slug>.css` +
`scripts/pages/<slug>.ts`. Si varias páginas de la misma app comparten estructura, va en un *shell*
(`SuperpetsShell`, `IlegatoShell`).

**Piezas comunes en TODAS las páginas de app** (aurora y propias): `Nav`, `Button`/`DownloadButton`, `Faq`,
`DownloadCta` (slots `art`, `bg`, `extra` para lo propio de cada app) y `Footer`, más `GlyphField`. El script de la
página llama a `initNav()` y `initGlyphs()` (`init.ts` ya lo hace en las aurora). Sus clases llevan prefijo `ui-` para
no chocar con el CSS propio; solo usan tokens (`apps.json → theme.vars`; `--ui-grad` si el `--grad` de la página no
sirve para texto). Todas las páginas son oscuras (sin tema claro) y todas las apps son gratis.

**Privacidad, términos y soporte** de cada app de Mac: `src/pages/[slug]/{privacy,terms,support}.astro` con
`LegalShell` y `data/legal.json`. Al añadir una app, agrega su entrada en `legal.json` con datos verificados en su
repo (no inventes permisos ni funciones). Su versión en inglés va en `data/legal.en.json` (misma forma; `check_site` lo verifica).

**iGit ya no existe en el sitio** (diciembre de 2026): la app es WolfGit y su versión de terminal es `wolf`. `/igit/` solo
redirige a `/wolfgit/` (`src/pages/igit/index.astro` con `<Redirect>`); no vuelvas a nombrar iGit en textos.

## Sitio bilingüe (es/en)

El español vive en `/` y el inglés en `/en/` con las mismas rutas (`/ibridge/` → `/en/ibridge/`). Detalle e historia en
`docs/I18N.md`. No se traducen `/cursos/` (los enlaces en inglés dicen «(Spanish)») ni `/CV/` (bilingüe en el navegador; comparte la
clave `localStorage.lang` con el botón de idioma).

- **Una sola plantilla por página:** `src/pages/en/<ruta>.astro` es un envoltorio de 3 líneas que importa la página en español; la
  página saca el idioma de la URL. Patrón: `const lang = getLang(Astro.url); const t = pick(texts, lang);` (`src/lib/i18n.ts`).
- **Textos en `src/data/i18n/<slug>.json`** con `{es, en}` de forma idéntica (`check_site` lo verifica); comunes en `ui.json`, demos
  compartidas en `demos.json`. `apps.json`, `home.json` y `site.json` llevan un bloque `en` con solo los campos traducidos → `localized(obj, lang)`.
- **Enlaces internos con `localize(href, lang)`** (manda a `/en/…` si existe esa página). Rutas relativas (`app-icon.webp`) se rompen en
  `/en/<slug>/`: usa rutas absolutas o el `rel()` de la página.
- **Scripts:** reciben los textos ya en el idioma de la página por `data-texts` (`readTexts`/`fill` de `scripts/core/texts.ts`); nunca
  detectan el idioma en el navegador.
- **Botón de idioma:** `<LangSwitch>` (el `Nav` común ya lo trae); no pinta nada si la página no tiene la otra versión. `BaseLayout` lleva a cada
  persona a su idioma: el que eligió con el botón (`localStorage.lang`, el mismo del CV) o, si nunca eligió, el de su navegador
  (los buscadores no se redirigen). Solo el botón guarda la elección; ya no hay aviso «View in English?».
- **Nombres de botones de las apps:** si la app tiene inglés, sus nombres reales en inglés; si solo está en español, en la página en inglés
  se citan como aparecen + traducción: «“Cambiar carpeta…” (Change Folder)», y su maqueta muestra la interfaz en español con la nota
  «The app's interface is currently in Spanish.». Verifícalo en el repo de la app.
- **Página nueva:** crea su envoltorio en `src/pages/en/` y su `data/i18n/<slug>.json`. `seo.py` pone hreflang, `og:locale` y el sitemap
  con `xhtml:link`; privacidad y términos en inglés también llevan `noindex`. `check_site` revisa en `/en/`: `lang="en"`, hreflang,
  enlaces sin `localize()` y «¿»/«¡» olvidados (las citas en español van en `<span lang="es">`).

## Estado

Todo el sitio sale de Astro (`docs/REDISENO.md` §5, fases 0–7 hechas): ya no queda HTML legado en `public/`.

**Paridad visual** al rediseñar una página: compara con la etiqueta `legacy-v1` (el sitio antes del rediseño):
`git worktree add <tmp> legacy-v1`, sírvelo con `python3 -m http.server 8101 --directory <tmp>` y compara capturas a
1440 px y 390 px con movimiento reducido. El usuario valida visualmente antes de dar algo por bueno. Al terminar,
`git worktree remove <tmp>`.

## Cursos (`/cursos/`)

Cursos en línea escritos en **Markdown**: una sola plantilla genera las páginas de todos. Hoy está el de Python
(220 lecciones). Para uno nuevo (Swift, Kotlin…) no se toca código, solo `src/content/cursos/`:

```
src/content/cursos/<curso>.md                     nombre, icono, lema, primeraLeccion, orden, `colores` (paleta) y
                                                  `simbolos` (lo que flota en el fondo: GlyphField)
                                                  e `iconos` (apple, android… de lib/icons.ts, como en el CV);
                                                  el cuerpo es el texto de la portada
src/content/cursos/<curso>/<modulo>.md            titulo, icono, orden (= su número), resumen; el cuerpo es su presentación
src/content/cursos/<curso>/<modulo>/<leccion>.md  titulo, resumen, minutos, orden
```

El esquema (y qué significa cada color) está en `src/content.config.ts`. La URL sale del nombre del archivo:
`python/fundamentos/variables.md` → `/cursos/python/fundamentos/variables.html`. **No renombres lecciones publicadas:**
el progreso del lector se guarda por `<modulo>/<leccion>`. `borrador: true` en `<curso>.md` lo deja sin publicar.

En las lecciones, además de Markdown normal (GFM: tablas, listas…):
- ` ```python title="saludo.py" ` → bloque de código con su nombre en la barra y botón «Copiar» (Shiki colorea
  cualquier lenguaje; `consola` = sesión de terminal, `texto` = sin colorear).
- ` ```salida ` justo debajo → «Salida en pantalla» pegada al bloque.
- `> [!consejo] Título` + `>` + texto → aviso: `nota`, `consejo`, `aviso`, `error`, `ejercicio`, `resumen`, `objetivo`.
- Los `##`/`###` llevan id sin acentos (`para-que-sirven`) y forman el índice «En esta lección».
- En `resumen` del frontmatter, `` `código` `` se pinta como código.

Piezas: `src/lib/cursos.ts` (arma el curso: orden, URLs, anterior/siguiente), `src/lib/cursos-markdown.mjs` (plugins de
Sätteri para avisos, código, tablas y anclas; los carga `astro.config.mjs`), `layouts/CursoLayout.astro`,
`components/cursos/`, `pages/cursos/` (portada, módulo, lección, `buscar.json` del buscador e índice `/cursos/`),
`styles/pages/curso.css` (liquid glass con los tokens del curso) y `scripts/pages/curso.ts`. Tras cambiar los plugins de
Markdown, borra `node_modules/.astro/data-store.json`: Astro guarda en caché las lecciones ya procesadas.

## CV en PDF (`tools/cv_pdf.py`)

`npm run build` genera `dist/CV/Erwin-cv-EN.pdf` y `Erwin-cv-ES.pdf` con **WeasyPrint** (PDF vectorial: texto
seleccionable, enlaces, Poppins incrustada, una sola hoja larga; `--a4` para hojas A4). Nada se genera en el navegador
ni los PDF van a git. La hoja es `components/cv/Resume.astro` + `styles/pages/cv-pdf.css`; en `npm run dev` se ve en
`/CV/pdf/`. Tras generar los PDF, el script cambia `dist/CV/pdf/index.html` por una redirección al PDF en inglés.

- Local: `python3 -m venv .venv && .venv/bin/pip install -r tools/requirements.txt` (y `brew install pango`). El script
  usa `.venv` solo; sin WeasyPrint avisa y el build sigue. En CI (`CI=true`) falla.
- CSS de la hoja pensando en WeasyPrint: nada de `display: contents`; un `<a>` dentro de un elemento flex no se vuelve
  enlace; `font-family: Poppins` sin lista de respaldo (con ella solo encuentra los pesos 400 y 700).
- El deploy también corre cada 1 de enero (cron) para que los años que se calculan al compilar se actualicen solos.
- `robots.txt` bloquea `/CV/*.pdf` (un PDF no puede llevar `noindex`).

## Formulario de contacto

**El sitio no publica ningún correo**: el contacto es un formulario que envía al microservicio
`~/Desarrollo/Backierwinx` (función Go en Cloud Run functions + Firestore, URL en `site.json → contactApi`). Lo usan el CV (con su
propio marcado bilingüe) y, con `<ContactForm origen="…">`, el soporte de cada app (`origen` = slug), la página de
eliminar cuenta de Super Pets, iConverter y `/contacto/`. El pie de cada app y sus páginas legales enlazan a
`support.html#contacto`; la home y lo que no es de una app usan `/contacto/?app=<slug>` (muestra la app y la manda como
`origen`).

- Solo el build de producción envía y pide reCAPTCHA v2; en local el envío se simula (`console.info`).
- Probar contra el micro local: `PUBLIC_CONTACT_API=http://localhost:8080 npm run dev` (sin reCAPTCHA).
- El script de la página llama a `initContactForms()` (o `initContactForm(form, opciones)` en el CV). Al acercarse
  el formulario a la pantalla carga reCAPTCHA. La función solo acepta `POST` (ya no hay `GET /salud`).
- `origen` identifica la página en Firestore (`cv`, `ilegato`, `superpets`, `superpets-eliminar-cuenta`, `iconverter`).

## SEO (`tools/seo.py`)

- Corre **después** de `astro build` sobre `dist/`. Inserta el bloque `<!-- seo:start … seo:end -->` (canonical,
  Open Graph, Twitter, JSON-LD), genera `sitemap.xml` y `robots.txt`. **No escribas metadatos SEO a mano** en las
  páginas: solo `<title>` y `<meta name="description">` (que en las apps salen de `apps.json`).
- Todas las URLs absolutas salen de `SITE` (por defecto `http://localhost:4321`, el puerto de `astro dev`/`preview`). Si el build no es de producción,
  reescribe a `SITE` cualquier `"https://ierwinx.com…` que quede. Un build local nunca debe enlazar a producción;
  `npm run check` lo comprueba.
- `lastmod` = fecha del último commit del archivo fuente (`src/pages/…astro` o `public/…`). Por eso el workflow
  usa `fetch-depth: 0`.
- **Privacidad y términos de cada app** (`<slug>/privacy.html`, `terms.html`): `noindex, follow` y fuera del sitemap,
  para que no le ganen en buscadores a la página de la app. Siguen públicas (las tiendas piden la URL). Soporte sí se
  indexa. `lastmod` de las páginas de `src/pages/[slug]/` = último commit de la plantilla o de `legal.json`.
- **`/CV/` va en mayúsculas** (GitHub Pages distingue mayúsculas): siempre `noindex`, fuera del sitemap, y
  `robots.txt` bloquea `/CV/img/`.
- **Redirecciones** (GitHub Pages no da 301): `components/layout/Redirect.astro` (canonical a la nueva, `noindex`,
  `meta refresh`). `seo.py` y `check_site` las reconocen por el `meta refresh` y las dejan fuera del sitemap. Hoy:
  `/musica/` → `/iconverter/`, `/igit/` → `/wolfgit/` y el curso viejo `/python/…` → `/cursos/python/…`
  (`src/pages/python/`; Google y Bing aún tenían esas URLs). **Si mueves una página publicada, deja su redirección.**
- **Cursos** (`/cursos/…`): `seo.py` lee el frontmatter de `src/content/cursos` y pone `Course` en la portada de cada
  curso, `LearningResource` en cada lección y migas de pan (ierwinx › Cursos › Curso › Módulo › Lección); `/cursos/` es
  un `CollectionPage`. La imagen es `assets/og/<curso>.jpg` (si falta, la de la home): dibújala con
  `tools/og-maker.html?solo=<curso>.png` tras añadir su tarjeta en `CARDS`. El `lastmod` sale del Markdown de la página.
- `tools/indexnow.py --send` avisa a Bing; exige un `dist/` compilado con `SITE=https://ierwinx.com`.
- **CSP:** al final, `seo.py` pone en cada página un `<meta http-equiv="Content-Security-Policy">` (GitHub Pages no
  deja cabeceras) con la huella SHA-256 de sus scripts en línea, calculada sola. Si agregas algo de **otro dominio**
  (script, fuente, API, iframe), súmalo en `csp_policy()` o el navegador lo bloquea. `npm run check` verifica que cada
  página tenga su CSP y que ningún script en línea quede fuera.

## Descargas (.dmg / .pkg / .zip)

**Nunca van en git.** Viven en **GitHub Releases** de `ierwinx/descargas` (`~/Desarrollo/Descargas`), un repo público con
solo un README, con un tag por app y versión (`ibridge-v1.0`, `wolfgit-v1.2.0`…). **Nunca en `ierwinx/cv`**: GitHub agrega a
cada release un «Source code (zip)» con el código del repo, y aquí traería el sitio (y `cv.json`). El enlace sale de
`site.json → releases` + `apps.json → release {tag, file}`.

```sh
tools/release.sh ibridge-v1.1 ~/Desarrollo/iBridge/build/iBridge-1.1.dmg   # requiere gh (brew install gh)
```

Después actualiza `release`, `version` y `size` en `apps.json`.

**La Baraja** tiene varios instaladores de escritorio (DMG de Mac, MSI de Windows, DEB y RPM de Linux): sus URL van en
`apps.json → desktop {mac, windows, deb, rpm}`; mientras falte una, su botón de `/labaraja/#plataformas` dice
«Próximamente». Sus enlaces de tienda, en `install` (App Store) y `play` (Google Play).

**WolfGit se actualiza solo con Sparkle**: además del release, cada versión se agrega a su aviso de versiones
`public/wolfgit/appcast.xml` con `python3 tools/appcast.py X.Y.Z <dmg> --firma '…' --notas "…"` (la firma la imprime
`./build.sh` de WolfGit). Versiones siempre `X.Y.Z`; ver `~/Desarrollo/Git/WolfGit/docs/RELEASING.md`.

**Música de prueba de iLegato** (`musicdemo.zip`, ~79 MB): la usan los revisores de Apple para probar iLegato.
Va en el release `ilegato-musicdemo` →
`https://github.com/ierwinx/descargas/releases/download/ilegato-musicdemo/musicdemo.zip`. Esa es la URL que va en las
notas de revisión de App Store Connect (y de Google Play). Es *The Slip* de Nine Inch Nails (Creative Commons
BY-NC-SA, la licencia va dentro del zip). La copia local está en `releases/musicdemo.zip`.
Para cambiar el contenido: `tools/release.sh ilegato-musicdemo musicdemo.zip` (reemplaza el archivo, misma URL).

`releases/` (ignorada por git) es solo una carpeta
local de paso. `public/ispecter/downloads/latest.json` sí está en el repo: la página de iSpecter lo lee para
mostrar versión, tamaño y SHA-256.

## Otros repos que apuntan aquí

`~/Desarrollo/iGit/CLAUDE.md` y `docs/RELEASING.md`, `~/Desarrollo/iRar/.claude/launch.json` e
`~/Desarrollo/iLegato/iLegato-iOS/docs/REUSE.md` mencionan rutas viejas como `~/Desarrollo/cv/igit`. Ahora esas
páginas están en `src/pages/<app>/` (imágenes en `public/<app>/`) y sus instaladores van a GitHub Releases con
`tools/release.sh`.
