import apps from '../data/apps.json';
import site from '../data/site.json';

export type App = (typeof apps)[number] & {
  release?: { tag: string; file: string; sha256?: string };   // sha256: el del archivo publicado, para comprobarlo
  size?: string;               // tamaño del instalador, p. ej. "3.5 MB"
  install?: string;            // App Store (apps móviles)
  play?: string;               // Google Play; sin él, los botones dicen «Próximamente»
  desktop?: { mac?: string; windows?: string; deb?: string; rpm?: string };   // instaladores de escritorio (URL); sin ellos, «Próximamente»
  home?: { tagline: string; logo: string; fill?: number; new?: boolean; round?: boolean; en?: { tagline: string } };   // menú, órbita y dock de la home (fill: fracción del cuadro que ocupa el dibujo; el dock iguala el dibujo de todos al 90 % del cuadro)
  theme?: { color: string; fonts?: string; vars?: Record<string, string> };
  title?: string;
  description?: string;
  en?: { title: string; description: string };   // SEO en inglés (lib/i18n.ts → localized)
  icon?: string;
  touchIcon?: string;
  legal?: boolean;             // tiene privacy.html, terms.html y support.html (el pie enlaza a ellas)
  glyphs?: string[];           // símbolos o emojis que flotan en el fondo (ui/GlyphField)
};

export function getApp(slug: string): App {
  const app = (apps as App[]).find((a) => a.slug === slug);
  if (!app) throw new Error(`No existe la app "${slug}" en src/data/apps.json`);
  return app;
}

/** Enlace de descarga del instalador en GitHub Releases. */
export function downloadUrl(app: App) {
  if (!app.release) throw new Error(`La app "${app.slug}" no tiene "release" en apps.json`);
  return `${site.releases}/${app.release.tag}/${app.release.file}`;
}
