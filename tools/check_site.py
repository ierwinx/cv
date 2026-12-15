#!/usr/bin/env python3
"""Verifica dist/ antes de publicar: `npm run check` (después de `npm run build`).

  1. Paridad de URLs: todo lo que publicaba el sitio en la etiqueta legacy-v1 sigue
     existiendo en dist/, con las mismas mayúsculas (GitHub Pages las distingue).
  2. Sin producción en local: si se compiló para otro SITE, no queda ninguna
     URL de producción en dist/.
  3. SEO: un solo bloque seo por página pública, con canonical, og:image y JSON-LD
     válido; /CV/ con noindex y fuera del sitemap.
  4. CSP: todas las páginas llevan su Content-Security-Policy antes de cualquier script o
     estilo, y la huella de cada script en línea está en ella (si no, el navegador lo bloquea).
  5. Inglés (/en/): cada página tiene su versión en español, <html lang="en">, hreflang, enlaces internos
     hacia lo ya traducido (localize()) y nada de «¿» o «¡» en el texto; los JSON de src/data/i18n tienen las
     mismas claves en es y en; /cursos/ y /CV/ no se traducen.

Sale con código 1 si algo falla, así que sirve igual en local y en CI.
"""
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from seo import script_hashes  # noqa: E402  (la misma regla con la que se generan)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
LEGACY = 'legacy-v1'
with open(os.path.join(ROOT, 'src', 'data', 'site.json'), encoding='utf-8') as f:
    PRODUCTION = json.load(f)['production']

# Lo que había en el repo de legacy-v1 y no es parte del sitio publicado.
NOT_PUBLISHED = re.compile(
    r'^(\.|build\.js$|package(-lock)?\.json$|tools/|CV/lang/|irar/README\.md$)'
    r'|\.(dmg|pkg|zip)$'          # binarios: ahora viven en GitHub Releases
    r'|(^|/)\.DS_Store$'
    # CSS/JS propios de cada página: Astro los empaqueta en /_astro/. Se conservan los que
    # enlaza algo de fuera del build (el seasonal).
    r'|^(?!assets/seasonal\.).*\.(js|css)$'
    # Retirados a propósito: lo que quedaba de la ruta /igit/ (ahora redirige a /wolfgit/).
    r'|^igit/favicon\.svg$|^assets/og/igit\.jpg$')
TEXT = ('.html', '.js', '.css', '.json', '.xml', '.txt')

errors = []


def dist_files():
    files = set()
    for dirpath, _, names in os.walk(DIST):
        for name in names:
            files.add(os.path.relpath(os.path.join(dirpath, name), DIST).replace(os.sep, '/'))
    return files


def legacy_files():
    try:
        out = subprocess.run(['git', 'ls-tree', '-r', '--name-only', LEGACY], cwd=ROOT,
                             capture_output=True, text=True, check=True).stdout
    except subprocess.CalledProcessError:
        sys.exit(f'No existe la etiqueta {LEGACY} en este repo.')
    return [p for p in out.splitlines() if not NOT_PUBLISHED.search(p)]


def read(rel):
    with open(os.path.join(DIST, rel), encoding='utf-8') as f:
        return f.read()


IMAGES = re.compile(r'\.(png|jpe?g)$', re.I)


def converted(p, files):
    """Imagen pasada a WebP en la misma carpeta (nombre en minúsculas y sin espacios): foto6.PNG → foto6.webp."""
    if not IMAGES.search(p):
        return False
    folder, name = os.path.split(p)
    stem = re.sub(r'\s+', '-', os.path.splitext(name)[0].lower())
    return f'{folder}/{stem}.webp'.lstrip('/') in files


def check_parity(files):
    # Toda URL que publicaba legacy-v1 debe seguir respondiendo, aunque sea con una redirección
    # (components/layout/Redirect.astro). Antes se perdonaba una sección entera que faltara y así el curso viejo
    # /python/ quedó en 404 en Google y Bing.
    for p in legacy_files():
        if p in files or converted(p, files):
            continue
        errors.append(f'Falta en dist/ (existía en {LEGACY}): /{p}')


def check_local_urls(files):
    match = re.search(r'^Sitemap: (.*)/sitemap\.xml$', read('robots.txt'), re.M)
    if not match:
        sys.exit('dist/robots.txt no tiene la línea Sitemap: ¿se corrió tools/seo.py?')
    site = match.group(1)
    if site == PRODUCTION:
        return site
    for rel in sorted(files):
        if rel.endswith(TEXT) and rel != 'CNAME' and PRODUCTION in read(rel):
            errors.append(f'URL de producción en un build para {site}: /{rel}')
    return site


def check_seo(files):
    sitemap = read('sitemap.xml')
    for rel in sorted(f for f in files if f.endswith('.html')):
        text = read(rel)
        if not rel.startswith('CV/') and re.search(r'<meta\s+http-equiv="refresh"', text, re.I):
            # redirección (components/layout/Redirect.astro): lleva su propio canonical y noindex
            if 'noindex' not in text or 'rel="canonical"' not in text:
                errors.append(f'/{rel}: una redirección debe llevar canonical y noindex')
            if re.search(r'<loc>https?://[^/<]+/' + re.escape(rel.replace('index.html', '')) + '</loc>', sitemap):
                errors.append(f'/{rel} es una redirección y no debe estar en el sitemap')
            continue
        if rel.startswith('CV/'):
            if 'noindex' not in text:
                errors.append(f'/{rel} debe llevar noindex')
            if f'/{rel}'.replace('index.html', '') in sitemap:
                errors.append(f'/{rel} no debe estar en el sitemap')
            continue
        if re.fullmatch(r'(?:en/)?[^/]+/(?:privacy|terms)\.html', rel):
            if 'content="noindex, follow"' not in text:
                errors.append(f'/{rel} debe llevar noindex, follow (privacidad y términos no compiten con la app)')
            if f'/{rel}<' in sitemap:
                errors.append(f'/{rel} no debe estar en el sitemap')
        blocks = text.count('<!-- seo:start')
        if blocks != 1:
            errors.append(f'/{rel}: {blocks} bloques seo (debe haber 1)')
            continue
        for needed in ('rel="canonical"', 'property="og:image"', 'name="twitter:card"'):
            if needed not in text:
                errors.append(f'/{rel}: falta {needed}')
        for payload in re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S):
            try:
                json.loads(payload)
            except ValueError:
                errors.append(f'/{rel}: JSON-LD inválido')


def check_csp(files):
    for rel in sorted(f for f in files if f.endswith('.html')):
        text = read(rel)
        if text.count('<!-- csp:start') != 1:
            errors.append(f'/{rel}: debe haber 1 bloque csp')
            continue
        policy = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)"', text)
        first = re.search(r'<(script|link|style)\b', text)
        if not policy or (first and first.start() < policy.start()):
            errors.append(f'/{rel}: la CSP debe ir antes de cualquier script o estilo')
            continue
        for h in script_hashes(text):
            if h not in policy.group(1):
                errors.append(f'/{rel}: un script en línea no está en la CSP ({h})')


def page_file(href):
    """Enlace interno → archivo de dist/: /x/ → x/index.html, /x/y.html → x/y.html, / → index.html."""
    path = re.split(r'[?#]', href, maxsplit=1)[0].lstrip('/')
    return path + 'index.html' if path == '' or path.endswith('/') else path


def shape(value):
    """Forma de un JSON (claves y largo de listas) para comparar los textos en es y en."""
    if isinstance(value, dict):
        return {k: shape(v) for k, v in value.items()}
    if isinstance(value, list):
        return [shape(v) for v in value]
    return type(value).__name__


def check_i18n(files):
    folder = os.path.join(SRC, 'data', 'i18n')
    for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        if not name.endswith('.json'):
            continue
        with open(os.path.join(folder, name), encoding='utf-8') as f:
            data = json.load(f)
        if set(data) != {'es', 'en'}:
            errors.append(f'src/data/i18n/{name}: debe tener solo «es» y «en»')
        elif shape(data['es']) != shape(data['en']):
            errors.append(f'src/data/i18n/{name}: «es» y «en» no tienen las mismas claves (o el mismo largo de listas)')

    # legal.en.json es legal.json traducido: debe tener exactamente la misma forma (apps, claves y largo de listas)
    legal_es, legal_en = (json.load(open(os.path.join(SRC, 'data', n), encoding='utf-8')) for n in ('legal.json', 'legal.en.json'))
    if set(legal_es['apps']) != set(legal_en['apps']):
        errors.append('src/data/legal.en.json: debe tener las mismas apps que legal.json')
    for slug, data in legal_es['apps'].items():
        if slug in legal_en['apps'] and shape(data) != shape(legal_en['apps'][slug]):
            errors.append(f'src/data/legal.en.json: «{slug}» no tiene la misma forma que en legal.json')

    # Traducciones dentro de los datos (bloque `en` de apps.json, home.json…): cada campo de `en` existe en el
    # español con la misma forma (lib/i18n.ts → localized reemplaza campo por campo).
    def walk(node, where):
        if isinstance(node, list):
            for i, item in enumerate(node):
                walk(item, f'{where}[{i}]')
        elif isinstance(node, dict):
            # {es, en} lado a lado (cv.json, data/i18n) no es un bloque de reemplazo: eso lo revisa shape()
            overrides = {} if 'es' in node else (node.get('en') or {})
            for key, value in overrides.items():
                if key not in node:
                    errors.append(f'{where}.en.{key}: no existe «{key}» en español')
                elif not isinstance(value, type(node[key])):
                    errors.append(f'{where}.en.{key}: no tiene la misma forma que en español')
            for key, value in node.items():
                if key != 'en':
                    walk(value, f'{where}.{key}')
    for name in sorted(os.listdir(os.path.join(SRC, 'data'))):
        if name.endswith('.json'):
            with open(os.path.join(SRC, 'data', name), encoding='utf-8') as f:
                walk(json.load(f), f'src/data/{name}')

    for rel in sorted(f for f in files if f.startswith('en/') and f.endswith('.html')):
        base = rel[len('en/'):]
        if base.lower().startswith(('cursos/', 'cv/')):
            errors.append(f'/{rel}: /cursos/ y /CV/ no se traducen')
        if base not in files:
            errors.append(f'/{rel}: no existe su versión en español /{base}')
        text = read(rel)
        if not re.search(r'<html[^>]*\blang="en"', text):
            errors.append(f'/{rel}: debe llevar <html lang="en">')
        if 'hreflang="es"' not in text:
            errors.append(f'/{rel}: le falta el hreflang a su versión en español')
        # Enlaces <a> internos; los que llevan hreflang son el botón y el aviso de idioma (van al español a propósito).
        hrefs = {m.group(1) for tag in re.findall(r'<a\b[^>]*>', text) if 'hreflang=' not in tag
                 for m in [re.search(r'\shref="(/[^"]*)"', tag)] if m}
        for href in sorted(hrefs):
            if not href.startswith(('/en/', '/_astro/')) and f'en/{page_file(href)}' in files:
                errors.append(f'/{rel}: el enlace {href} lleva al español y ya existe /en{href} (usa localize())')
        visible = re.sub(r'<(script|style)\b.*?</\1>|<!--.*?-->', '', text, flags=re.S)
        visible = re.sub(r'<[^>]*\blang="es"[^>]*>.*?</(a|div|span)>', '', visible, flags=re.S)   # botón y aviso de idioma
        for m in re.finditer(r'[¿¡]', visible):
            line = visible.count('\n', 0, m.start()) + 1
            snippet = re.sub(r'<[^>]+>', ' ', visible[max(0, m.start() - 30):m.start() + 60]).split()
            errors.append(f'/{rel}: texto en español («{" ".join(snippet)[:70]}», línea ~{line} sin scripts)')
            break


SRC = os.path.join(ROOT, 'src')
KEYFRAMES = re.compile(r'@keyframes\s+([\w-]+)')
HEX = re.compile(r'#[0-9a-fA-F]{3,8}\b')
# Lo que ya resuelve scripts/core y no debe volver a escribirse en una página (ver CLAUDE.md).
REIMPLEMENTED = [
    (re.compile(r"new IntersectionObserver\([^;]{0,300}?classList\.add\(\s*['\"](in|visible|is-in)['\"]", re.S), 'reveal a mano: usa initReveal / onceVisible (core/reveal)'),
    (re.compile(r'scrollHeight\s*-\s*(innerHeight|\w+\.clientHeight)'), 'progreso de lectura a mano: usa onScrollProgress / initScrollProgress (core/scroll)'),
    (re.compile(r"documentElement\.style\.setProperty\(\s*['\"]--m[xy]|root\.style\.setProperty\(\s*['\"]--m[xy]"), 'foco del cursor a mano: usa initCursorGlow (core/cursor)'),
    (re.compile(r"matchMedia\(\s*['\"]\((pointer|hover|prefers-reduced-motion)"), 'matchMedia de puntero o movimiento: usa finePointer / reduceMotion (core/motion)'),
    (re.compile(r'^\s*const (\$|\$\$|esc|sleep) = ', re.M), 'helper local: impórtalo de core/dom o core/motion'),
]


def src_files(folder, ext):
    for dirpath, _, names in os.walk(os.path.join(SRC, folder)):
        for name in names:
            if name.endswith(ext):
                path = os.path.join(dirpath, name)
                yield os.path.relpath(path, ROOT), open(path, encoding='utf-8').read()


def check_source():
    """Reglas para no volver a duplicar (CLAUDE.md): keyframes con prefijo, colores de componentes con tokens,
    nada de reimplementar lo que ya está en scripts/core y ningún <Bento> con filas incompletas."""
    for rel, css in src_files('', '.css'):
        for name in KEYFRAMES.findall(css):
            if '-' not in name:
                errors.append(f'{rel}: @keyframes {name} sin prefijo (fx- en effects.css, <página>- o <demo>- en las demás)')
    for rel, css in src_files('components', '.css'):
        for n, line in enumerate(css.splitlines(), 1):
            # Se permiten en declaraciones de variables (--ib-…: #…): es la paleta propia de la demo, declarada a la vista.
            code = re.sub(r'--[\w-]+\s*:\s*#[0-9a-fA-F]{3,8}', '', line)
            if HEX.search(code):
                errors.append(f'{rel}:{n}: color hex suelto en un componente compartido (usa tokens, color-mix o una variable)')
    for rel, ts in src_files('scripts', '.ts'):
        if rel.startswith(os.path.join('src', 'scripts', 'core')):
            continue
        for rx, msg in REIMPLEMENTED:
            m = rx.search(ts)
            if m:
                errors.append(f'{rel}:{ts.count(chr(10), 0, m.start()) + 1}: {msg}')
    for rel, astro in src_files('', '.astro'):
        errors.extend(bento_gaps(rel, astro))


BENTO = re.compile(r'<Bento\b[^>]*>(.*?)</Bento>', re.S)
BENTO_CARD = re.compile(r'<BentoCard\b')
ATTR = re.compile(r'\s+([\w-]+)=("[^"]*"|\'[^\']*\'|\{[^}]*\})')
BENTO_COLUMNS = 6   # components/sections/bento.css: repeat(6, 1fr); la tarjeta mide 2 si no lleva span


def bento_gaps(rel, astro):
    """Huecos en un <Bento>: las tarjetas se acomodan en filas de 6 columnas y la que no cabe baja a la siguiente.
    Si una fila no suma 6, queda un espacio vacío a la derecha (en escritorio; en móvil van una por fila)."""
    found = []
    for bento in BENTO.finditer(astro):
        spans = []
        for card in BENTO_CARD.finditer(bento.group(1)):
            pos, span = card.end(), '2'
            while True:   # atributos uno por uno: el SVG del ícono trae «>» dentro de sus comillas
                attr = ATTR.match(bento.group(1), pos)
                if not attr:
                    break
                if attr.group(1) == 'span':
                    span = attr.group(2).strip('{}"\'')
                pos = attr.end()
            if not span.isdigit():
                spans = None   # span calculado: no se puede saber al leer el archivo
                break
            spans.append(int(span))
        if not spans:
            continue
        rows, row = [], []
        for span in spans:
            if sum(row) + span > BENTO_COLUMNS:
                rows.append(row)
                row = []
            row.append(span)
        rows.append(row)
        line = astro.count('\n', 0, bento.start()) + 1
        for n, row in enumerate(rows, 1):
            if sum(row) != BENTO_COLUMNS:
                found.append(f'{rel}:{line}: <Bento> con hueco en la fila {n}: sus tarjetas suman {sum(row)} de '
                             f'{BENTO_COLUMNS} columnas (spans {"+".join(map(str, row))}); cambia el orden o el span')
    return found


def main():
    if not os.path.isdir(DIST):
        sys.exit('No existe dist/: corre primero `npm run build`.')
    files = dist_files()
    check_source()
    check_parity(files)
    site = check_local_urls(files)
    check_seo(files)
    check_csp(files)
    check_i18n(files)
    if errors:
        print('\n'.join(errors))
        sys.exit(f'\n✗ {len(errors)} problema(s) en dist/ (SITE={site}).')
    print(f'✓ dist/ correcto para {site}: {len(files)} archivos, URLs de {LEGACY} intactas, SEO y CSP completos.')


if __name__ == '__main__':
    main()
