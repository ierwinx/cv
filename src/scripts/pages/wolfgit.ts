// Página de WolfGit: lo que se mueve solo. La rama de la izquierda sigue el scroll y enciende cada sección; los temas
// de la portada se relevan con su onda; el recorrido cambia la captura según el paso que se lee; los visores avanzan
// solos con barras de historia (un clic también salta); el mapa se dibuja al verse; la red de seguridad marca sus tres
// tiempos y la terminal es la demo animada de `wolf`. Nada corre fuera de pantalla y con movimiento reducido se queda
// el primer cuadro. El resto (reveal, descarga, nav) lo hace scripts/init.ts de las páginas aurora.
import { $, $$ } from '../core/dom';
import { reduceMotion, sleep, whileVisible } from '../core/motion';
import { onceVisible } from '../core/reveal';
import { initScrollProgress, onScrollProgress } from '../core/scroll';
import { readTexts } from '../core/texts';
import { mount as mountTerminal } from '../demos/wolf';

const page = $<HTMLElement>('.wg');
const texts = page ? readTexts<{ themes: string[] }>(page) : { themes: [] };

// La rama que baja con el scroll (la mueve el CSS con animation-timeline donde hay soporte, como la barra de las demás
// páginas) y los commits (secciones) que se encienden al verse.
initScrollProgress($<HTMLElement>('.wg-rail i'), 'scaleY');
// Cada commit se enciende cuando la rama (fija, de alto = la pantalla, llena en proporción al scroll) llega a su
// centro, y se apaga si vuelves a subir: el punto y la línea van siempre a la par.
const nodes = $$<HTMLElement>('.wg-band > .wg-node');
onScrollProgress((p) => {
  const tip = p * innerHeight;
  nodes.forEach((n) => {
    const r = n.getBoundingClientRect();
    n.parentElement!.classList.toggle('on', r.top + r.height / 2 <= tip);
  });
});

// Repite `step` cada `ms` mientras `el` se ve (0 % de CPU fuera de pantalla).
const every = (el: HTMLElement, ms: number, step: () => void) => {
  const visible = whileVisible(el);
  (async () => { for (;;) { await sleep(ms); await visible(); step(); } })();
};

// Portada: los cuatro temas se relevan con la onda; el nombre y el ícono van a la par.
const themes = $<HTMLElement>('[data-wg-themes]');
if (themes && !reduceMotion) {
  const layers = $$<HTMLImageElement>('.wg-layer', themes);
  const name = $<HTMLElement>('[data-wg-theme-name]');
  const icon = $<HTMLImageElement>('[data-wg-theme-icon]');
  const ids = ['classic', 'snow', 'copper', 'midnight'];
  let cur = 0;
  every(themes, 4200, () => {
    const prev = cur;
    cur = (cur + 1) % layers.length;
    layers[cur].style.zIndex = '2';
    layers[prev].style.zIndex = '1';
    layers[cur].classList.add('in');
    setTimeout(() => layers.forEach((l, i) => { if (i !== cur) l.classList.remove('in'); l.style.zIndex = i === cur ? '1' : '0'; }), 1150);
    if (name) name.textContent = texts.themes[cur] ?? '';
    if (icon) icon.src = `/wolfgit/img/icono-${ids[cur]}.webp`;
  });
}

// Recorrido: el paso que está a media pantalla elige la captura.
const steps = $$<HTMLElement>('[data-wg-steps] > li');
const storyShots = $$<HTMLImageElement>('[data-wg-story-shots] img');
if (steps.length) {
  const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const i = steps.indexOf(e.target as HTMLElement);
    steps.forEach((s, k) => s.classList.toggle('cur', k === i));
    storyShots.forEach((m, k) => m.classList.toggle('cur', k === i));
  }), { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach((s) => spy.observe(s));
}

// Visores: cada uno dura DUR; la barra de historia se llena y pasa al siguiente. En Markdown, a la mitad, entran los
// diagramas ([data-wg-after] con el índice de su visor).
const viewers = $<HTMLElement>('[data-wg-viewers]');
if (viewers) {
  const DUR = 5600;
  const shots = $$<HTMLImageElement>('.wg-viewer img:not(.wg-extra)', viewers);
  const extras = $$<HTMLImageElement>('.wg-extra', viewers);
  const buttons = $$<HTMLButtonElement>('.wg-stories button', viewers);
  const captions = $$<HTMLElement>('.wg-captions li', viewers);
  let cur = 0;
  // Tiempo visto del visor actual: solo avanza mientras la sección está en pantalla (al llegar, empieza por el primero).
  let elapsed = 0;
  const show = (i: number) => {
    cur = i;
    elapsed = 0;
    shots.forEach((m, k) => m.classList.toggle('cur', k === i));
    extras.forEach((m) => m.classList.remove('cur'));
    captions.forEach((c, k) => c.classList.toggle('cur', k === i));
    buttons.forEach((b, k) => { b.classList.toggle('cur', k === i); b.style.setProperty('--f', k < i ? '1' : '0'); });
  };
  buttons.forEach((b, i) => b.addEventListener('click', () => show(i)));
  if (!reduceMotion) {
    const visible = whileVisible(viewers);
    (async () => {
      let last = performance.now();
      for (;;) {
        const now = await new Promise<number>((r) => requestAnimationFrame(r));
        if (document.hidden) { await sleep(400); last = performance.now(); continue; }
        await visible();
        // Un salto grande (pestaña oculta o la sección fuera de vista) no cuenta como tiempo visto.
        elapsed += Math.min(100, Math.max(0, now - last));
        last = performance.now();
        const f = Math.min(1, elapsed / DUR);
        buttons[cur]?.style.setProperty('--f', String(f));
        extras.forEach((m) => {
          const on = Number(m.dataset.wgAfter) === cur && f > 0.5;
          m.classList.toggle('cur', on);
          shots[cur]?.classList.toggle('cur', !on);
        });
        if (f >= 1) show((cur + 1) % shots.length);
      }
    })();
  }
}

// Mapa de ramas: se traza una vez, al verse.
onceVisible($('[data-wg-graph]'), (el) => el.classList.add('drawn'), { threshold: 0.4 });

// Red de seguridad: descartas → WolfGit guarda → lo recuperas.
const safe = $<HTMLElement>('[data-wg-safe]');
if (safe && !reduceMotion) {
  const beats = $$<HTMLElement>('li', safe);
  let cur = 0;
  every(safe, 1800, () => { cur = (cur + 1) % beats.length; beats.forEach((b, i) => b.classList.toggle('cur', i === cur)); });
}

// Terminal: la demo animada de `wolf`.
$$<HTMLElement>('[data-tui]').forEach((tui) => mountTerminal(tui.parentElement!));
