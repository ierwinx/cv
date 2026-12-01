// Sitio bilingüe: el español vive en / y el inglés en /en/ con las mismas rutas (/ibridge/ → /en/ibridge/).
// Una página en inglés es un envoltorio de src/pages/en/ que importa la página en español; la página sabe en qué
// idioma pintarse por su URL (getLang). Mientras una página no tenga envoltorio, solo existe en español: sus enlaces
// en inglés llevan a la versión en español y no muestra el botón de idioma.
// No se traducen /cursos/ (solo en español) ni /CV/ (bilingüe en el navegador, ver scripts/pages/cv.ts).
import ui from '../data/i18n/ui.json';
import legal from '../data/legal.json';

export type Lang = 'es' | 'en';
export const LANGS: Lang[] = ['es', 'en'];

/** Idioma de la página por su URL. */
export const getLang = (url: URL): Lang => (/^\/en(\/|$)/.test(url.pathname) ? 'en' : 'es');

/** Textos de un archivo {es, en} en el idioma de la página (el de inglés debe tener la misma forma). */
export const pick = <T>(texts: { es: T; en: T }, lang: Lang): T => texts[lang];

/**
 * Datos con su traducción adentro (apps.json, home.json): en inglés, los campos de su bloque `en` reemplazan a los
 * del español (reemplazo completo de cada campo: una lista va entera). Lo que no está en `en` queda igual.
 */
export const localized = <T extends object>(data: T & { en?: Partial<T> }, lang: Lang): T =>
  lang === 'en' && data.en ? { ...data, ...data.en } : data;

/** Textos comunes (botones, pie, formulario de contacto…) de data/i18n/ui.json. */
export const uiTexts = (lang: Lang) => ui[lang];

/** Ruta sin idioma y normalizada: «/contacto/index.html» → «/contacto/», «/ibridge/privacy» → «/ibridge/privacy.html». */
function normalize(path: string): string {
  let p = path.replace(/^\/en(?=\/|$)/, '') || '/';
  p = p.replace(/\/index\.html$/, '/');
  if (!p.endsWith('/') && !/\.[a-z0-9]+$/i.test(p)) p += '.html';
  return p;
}

// Páginas que ya tienen versión en inglés: los envoltorios de src/pages/en/ (sin importarlos: la lista sale de sus nombres).
// Las de [slug] (privacidad, términos y soporte de las apps de Mac) existen para cada app de legal.json.
const EN_PAGES = new Set(
  Object.keys(import.meta.glob('../pages/en/**/*.astro')).flatMap((file) => {
    const route = file.replace(/^\.\.\/pages\/en/, '').replace(/\.astro$/, '').replace(/\/index$/, '/');
    const paths = route.includes('[slug]') ? Object.keys(legal.apps).map((slug) => route.replace('[slug]', slug)) : [route];
    return paths.map(normalize);
  }),
);

/** ¿La ruta (en cualquier idioma) tiene versión en inglés? */
export const hasEnglish = (path: string) => EN_PAGES.has(normalize(path));

/**
 * Enlace interno en el idioma de la página: en inglés agrega /en si el destino ya está traducido; si no, lleva a la
 * versión en español. Enlaces externos, anclas (#…), archivos y /cursos/ quedan igual.
 */
export function localize(href: string, lang: Lang): string {
  if (lang === 'es' || !href.startsWith('/') || href.startsWith('/en/')) return href;
  const [, path, rest = ''] = href.match(/^([^?#]*)(.*)$/)!;
  return hasEnglish(path) ? `/en${path}${rest}` : href;
}

/** La misma página en el otro idioma, o null si aún no existe. */
export function alternate(url: URL): { lang: Lang; href: string } | null {
  const lang = getLang(url);
  const path = url.pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  if (!hasEnglish(path)) return null;
  return lang === 'es' ? { lang: 'en', href: `/en${path}` } : { lang: 'es', href: path };
}
