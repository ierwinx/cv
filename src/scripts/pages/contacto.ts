// /contacto/ y /en/contacto/: si llega con ?app=<slug> de una app conocida, la muestra y la manda como «origen».
// La página pone en data-* el enlace de cada app y el texto de «Volver a …» en su idioma.
import { $ } from '../core/dom';
import { initContactForms } from '../core/contact';

const main = $('#contenido')!;
const apps: Record<string, [name: string, icon: string, href: string]> = JSON.parse(main.dataset.apps!);
const slug = new URLSearchParams(location.search).get('app') ?? '';
const app = apps[slug];

if (app) {
  const [name, icon, href] = app;
  const chip = $<HTMLAnchorElement>('#ctApp')!;
  chip.href = href;
  chip.querySelector('img')!.src = icon;
  chip.querySelector('span')!.textContent = name;
  chip.hidden = false;
  $<HTMLFormElement>('form[data-contact]')!.dataset.origen = slug;
  const back = $<HTMLAnchorElement>('#ctBack')!;
  back.href = href;
  back.textContent = main.dataset.backTo!.replace('{app}', name);
}

initContactForms();
