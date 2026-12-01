// Demo de iConverter: elige el bitrate, pulsa Iniciar y convierte un álbum de 14 pistas con su registro.
// La usan /iconverter/ y la home (components/demos/IconverterDemo.astro).
import { reduceMotion, sleep, whileVisible } from '../core/motion';
import { fill as tpl, readTexts } from '../core/texts';

// Textos y canciones de ejemplo: los pone la página en data-texts, ya en su idioma (data/i18n/demos.json → iconverter.texts).
type Texts = { ready: string; start: string; converting: string; copied: string; current: string; finished: string; complete: string; songs: string[] };

const LOSSY = ['01 Bonus.mp3', '02 Live.mp3'];
const PLAY = (label: string) => `<svg width="14" height="14" viewBox="0 0 24 24" fill="#fff"><path d="M6 4l14 8-14 8z"/></svg>${label}`;
const n2 = (i: number) => String(i + 1).padStart(2, '0');

export function mount(root: HTMLElement) {
  // Ganchos data-ic-*: no chocan con [data-count] ni con otros atributos que usan las páginas.
  const hook = (k: string) => root.querySelector<HTMLElement>(`[data-ic-${k}]`)!;
  const log = hook('log'), fill = hook('fill'), count = hook('count'), state = hook('state'), go = hook('go'), bit = hook('bit');
  const segs = [...hook('seg').children] as HTMLElement[];
  const visible = whileVisible(root);
  const T = readTexts<Texts>(root);
  const SONGS = T.songs;
  const TOTAL = SONGS.length + LOSSY.length;

  const add = (text: string) => {
    const line = document.createElement('div');
    line.textContent = text;
    log.appendChild(line);
    while (log.children.length > 8) log.firstChild!.remove();
  };
  const progress = (done: number) => {
    count.textContent = `${done} / ${TOTAL}`;
    fill.style.width = (done / TOTAL) * 100 + '%';
  };

  if (reduceMotion) {
    SONGS.slice(-7).forEach((name, i) => add(`✅ ${n2(i + 5)} ${name}.m4a`));
    add(T.finished);
    progress(TOTAL);
    state.textContent = T.complete;
    return;
  }

  // Solo avanza mientras se ve (0 % de CPU fuera de pantalla).
  const wait = async (ms: number) => { await sleep(ms); await visible(); };
  (async () => {
    for (;;) {
      await visible();
      log.innerHTML = '';
      progress(0);
      state.textContent = T.ready;
      go.innerHTML = PLAY(T.start);
      // Cambia el bitrate para mostrar el selector
      const pick = [3, 2, 3][Math.floor(Math.random() * 3)];
      segs.forEach((seg, i) => seg.classList.toggle('on', i === pick));
      bit.textContent = segs[pick].textContent + ' kbps';
      await wait(1400);

      go.style.transform = 'scale(.96)';
      await sleep(140);
      go.style.transform = '';
      go.innerHTML = `<span class="spin"></span>${T.converting}`;

      let done = 0;
      for (const f of LOSSY) {
        add(tpl(T.copied, { f }));
        progress(++done);
        await wait(260);
      }
      for (let i = 0; i < SONGS.length; i++) {
        state.textContent = tpl(T.current, { n: n2(i), name: SONGS[i] });
        await wait(380 + Math.random() * 260);
        add(`✅ ${n2(i)} ${SONGS[i]}.m4a`);
        progress(++done);
      }
      add(T.finished);
      state.textContent = T.complete;
      go.innerHTML = PLAY(T.start);
      await wait(4200);
    }
  })();
}
