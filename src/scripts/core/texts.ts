/** Textos de una demo: JSON que la página pone al compilar en `data-texts` (src/data/i18n), ya en su idioma. */
export function readTexts<T>(root: HTMLElement): T {
  const el = root.dataset.texts ? root : root.querySelector<HTMLElement>('[data-texts]')!;
  return JSON.parse(el.dataset.texts!) as T;
}

/** Rellena los {huecos} de una plantilla de texto: fill('Fila {n}', { n: 3 }) → 'Fila 3'. */
export const fill = (tpl: string, vars: Record<string, string | number>) =>
  tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k]));
