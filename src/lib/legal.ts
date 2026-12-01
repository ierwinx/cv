import legal from '../data/legal.json';
import legalEn from '../data/legal.en.json';
import { getApp, type App } from './apps';
import type { Lang } from './i18n';

/** Lo que cada app guarda, pide y usa (data/legal.json). Los textos aceptan HTML. */
export type Legal = {
  updated: string;
  summary: string;
  network: string;
  saves: string[];
  permissions: [title: string, text: string][];
  thirdParty?: string;
  license?: 'gpl' | 'propietaria'; // por omisión, PolyForm Noncommercial 1.0.0; propietaria = código cerrado
  requirements: string;
  install?: 'pkg';                // por omisión, .dmg
  uninstall: string;
  faq: [question: string, answer: string][];
};

/** Datos de legal.json (o su traducción legal.en.json, de la misma forma) de una app; sus preguntas frecuentes también salen en su página. */
export const getLegal = (slug: string, lang: Lang = 'es') => ((lang === 'en' ? legalEn : legal).apps as unknown as Record<string, Legal>)[slug];

/** getStaticPaths de las páginas legales: una por app con datos en legal.json. */
export function legalPaths() {
  return Object.keys(legal.apps).map((slug) => ({
    params: { slug },
    props: { app: getApp(slug) },
  }));
}

export type LegalProps = { app: App };
