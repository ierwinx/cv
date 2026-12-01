// Preguntas frecuentes de Super Pets (textos en data/i18n/superpets.json): todas en /superpets/support.html; las primeras, en la portada.
import texts from '../../data/i18n/superpets.json';
import { pick, type Lang } from '../../lib/i18n';

export const getFaq = (lang: Lang): [string, string][] => pick(texts, lang).faq as [string, string][];
