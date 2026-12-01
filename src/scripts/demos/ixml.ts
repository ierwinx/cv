// Demo de iXML: el árbol aparece fila a fila y el código escribe `libro[id=2 idioma]` y lo expande con ⇥.
import { esc } from '../core/dom';
import { reduceMotion, sleep, whileVisible } from '../core/motion';
import { readTexts } from '../core/texts';

// Nombres de las etiquetas de ejemplo y textos: los pone la página en data-texts (data/i18n/demos.json → ixml.texts).
type Texts = { root: string; book: string; title: string; author: string; year: string; lang: string; comment: string; bookTitle: string; authorName: string };

/** Árbol, líneas del documento, abreviatura y su expansión, con los nombres en el idioma de la página. */
function sample(T: Texts) {
  const TREE: [name: string, color: string, attr: string, badge: string, depth: number][] = [
    [T.root, '#b9a8ff', '', '2', 0],
    [T.book, '#ff9be9', 'id="1"', '3', 1],
    [T.title, '#8fe9ff', '', '', 2],
    [T.author, '#7dffc4', '', '', 2],
    [T.year, '#ffd98a', '', '', 2],
    [T.book, '#ff9be9', 'id="2"', '3', 1],
  ];
  const LINES = [
    '<span class="p">&lt;?</span><span class="t">xml</span> <span class="at">version</span><span class="p">=</span><span class="v">"1.0"</span><span class="p">?&gt;</span>',
    `<span class="t">&lt;${T.root}&gt;</span>`,
    `  <span class="cm">&lt;!-- ${esc(T.comment)} --&gt;</span>`,
    `  <span class="t">&lt;${T.book}</span> <span class="at">id</span><span class="p">=</span><span class="v">"1"</span><span class="t">&gt;</span>`,
    `    <span class="t">&lt;${T.title}&gt;</span>${esc(T.bookTitle)}<span class="t">&lt;/${T.title}&gt;</span>`,
    `    <span class="t">&lt;${T.author}&gt;</span>${esc(T.authorName)}<span class="t">&lt;/${T.author}&gt;</span>`,
    `    <span class="t">&lt;${T.year}&gt;</span>1967<span class="t">&lt;/${T.year}&gt;</span>`,
    `  <span class="t">&lt;/${T.book}&gt;</span>`,
  ];
  const TYPED = `${T.book}[id=2 ${T.lang}]`;
  const EXPANDED = `  <span class="t">&lt;${T.book}</span> <span class="at">id</span><span class="p">=</span><span class="v">"2"</span> <span class="at">${T.lang}</span><span class="p">=</span><span class="v">"<span class="caret"></span>"</span><span class="t">&gt;&lt;/${T.book}&gt;</span>`;
  return { TREE, LINES, TYPED, EXPANDED, CLOSE: `<span class="t">&lt;/${T.root}&gt;</span>` };
}

export function mount(root: HTMLElement) {
  const tree = root.querySelector<HTMLElement>('[data-tree]')!;
  const code = root.querySelector<HTMLElement>('[data-code]')!;
  const keycap = root.querySelector<HTMLElement>('[data-keycap]')!;
  const { TREE, LINES, TYPED, EXPANDED, CLOSE } = sample(readTexts<Texts>(root));
  const visible = whileVisible(root);

  TREE.forEach(([n, c, a, b, d], i) => {
    const r = document.createElement('div');
    r.className = 'row' + (i === 5 ? ' sel' : '');
    r.style.paddingLeft = 8 + d * 16 + 'px';
    r.innerHTML = `<span class="ic" style="background:${c}">${n[0].toUpperCase()}</span><span>${n}</span>${a ? `<span class="chip">${a}</span>` : ''}${b ? `<span class="badge">${b}</span>` : ''}`;
    tree.appendChild(r);
    setTimeout(() => r.classList.add('show'), 600 + i * 140);
  });

  const render = (extra: string) => {
    code.innerHTML = [...LINES, extra, CLOSE]
      .map((l, i) => `<span class="ln">${i + 1}</span>${l}`).join('\n');
  };

  if (reduceMotion) { render(EXPANDED); return; }
  (async () => {
    await sleep(900);
    for (;;) {
      await visible();
      keycap.classList.remove('on');
      for (let i = 0; i <= TYPED.length; i++) {
        render('  <span class="ghost">' + TYPED.slice(0, i) + '</span><span class="caret"></span>');
        await sleep(70 + Math.random() * 60);
      }
      await sleep(500);
      keycap.classList.add('on'); render(EXPANDED);
      await sleep(3700);
    }
  })();
}
