// Home · iXML: árbol y texto sincronizados, y una abreviatura que se expande con ⇥.
import { $, esc } from '../core/dom';
import { reduceMotion, sleep, whileVisible } from '../core/motion';
import { readTexts } from '../core/texts';

// Rótulos y nombres de las etiquetas de ejemplo: los pone la página en data-texts (data/i18n/home.json → xml.texts).
type Texts = {
  opened: string; edited: string; footInit: string; typing: string; closes: string; undo: string;
  root: string; book: string; title: string; author: string; year: string; lang: string; comment: string; bookTitle: string; authorName: string;
};

const s = (cls: string, t: string) => `<span class="${cls}">${esc(t)}</span>`;
const tag = (t: string) => s('xv-t', t);
const attr = (k: string, v: string) => `${s('xv-a', k)}${s('xv-p', '=')}${s('xv-v', `"${v}"`)}`;

type Node = { name: string; color: string; lvl: number; line: number; at?: string; fresh?: boolean };

/** Líneas del documento, abreviatura, su expansión y nodos del árbol, con los nombres en el idioma de la página. */
function sample(T: Texts) {
  const LINES = [
    `${s('xv-p', '<?')}${s('xv-t', 'xml')} ${attr('version', '1.0')}${s('xv-p', '?>')}`,
    tag(`<${T.root}>`),
    `  ${s('xv-c', `<!-- ${T.comment} -->`)}`,
    `  ${tag(`<${T.book}`)} ${attr('id', '1')}${tag('>')}`,
    `    ${tag(`<${T.title}>`)}${esc(T.bookTitle)}${tag(`</${T.title}>`)}`,
    `    ${tag(`<${T.author}>`)}${esc(T.authorName)}${tag(`</${T.author}>`)}`,
    `    ${tag(`<${T.year}>`)}1967${tag(`</${T.year}>`)}`,
    `  ${tag(`</${T.book}>`)}`,
  ];
  const CLOSE = tag(`</${T.root}>`);
  const TYPED = `${T.book}[id=2 ${T.lang}]`;
  const EXPANDED = `  ${tag(`<${T.book}`)} ${attr('id', '2')} ${s('xv-a', T.lang)}${s('xv-p', '=')}${s('xv-v', '"')}<span class="caret"></span>${s('xv-v', '"')}${tag(`></${T.book}>`)}`;
  const NODES: Node[] = [
    { name: T.root, color: '#b9a8ff', lvl: 0, line: 1 },
    { name: T.book, color: '#ff9be9', lvl: 1, line: 3, at: 'id="1"' },
    { name: T.title, color: '#8fe9ff', lvl: 2, line: 4 },
    { name: T.author, color: '#7dffc4', lvl: 2, line: 5 },
    { name: T.year, color: '#ffd98a', lvl: 2, line: 6 },
  ];
  const FRESH: Node = { name: T.book, color: '#ff9be9', lvl: 1, line: 8, at: `id="2" ${T.lang}=""`, fresh: true };
  return { LINES, CLOSE, TYPED, EXPANDED, NODES, FRESH };
}

export function mount(root: HTMLElement) {
  const tree = $('#xmlTree', root)!, code = $('#xmlCode', root)!, foot = $('#xmlFoot', root)!, state = $('#xmlState', root)!;
  const T = readTexts<Texts>(code);
  const { LINES, CLOSE, TYPED, EXPANDED, NODES, FRESH } = sample(T);
  const visible = whileVisible(root);
  const wait = async (ms: number) => { await sleep(ms); await visible(); };

  const render = (extra: string | null, nodes: Node[], sel = -1) => {
    const lines = extra === null ? [...LINES, CLOSE] : [...LINES, extra, CLOSE];
    const selLine = sel >= 0 ? nodes[sel].line : -1;
    code.innerHTML = lines.map((l, i) => `<span class="${i === selLine ? 'sel' : ''}"><span class="ln">${i + 1}</span>${l}</span>`).join('');
    tree.innerHTML = nodes.map((n, i) => `
      <li class="${[i === sel ? 'sel' : '', n.fresh ? 'new' : ''].join(' ').trim()}" style="--lvl:${n.lvl}">
        <span class="ic" style="background:${n.color}">${n.name[0].toUpperCase()}</span><span>${n.name}</span>${n.at ? `<span class="at">${esc(n.at)}</span>` : ''}
      </li>`).join('');
  };

  if (reduceMotion) { render(EXPANDED, [...NODES, FRESH]); return; }
  render(null, NODES);
  (async () => {
    for (;;) {
      state.textContent = T.opened;
      foot.textContent = T.footInit;
      render(null, NODES);
      await wait(900);
      for (let i = 0; i < NODES.length; i++) { render(null, NODES, i); await wait(520); }

      state.textContent = T.edited;
      foot.textContent = T.typing;
      for (let i = 0; i <= TYPED.length; i++) {
        render(`  ${s('xv-g', TYPED.slice(0, i))}<span class="caret"></span>`, NODES);
        await wait(85);
      }
      render(`  ${s('xv-g', TYPED)}<span class="caret"></span><span class="kc">⇥ Tab</span>`, NODES);
      await wait(700);
      const nodes = [...NODES, FRESH];
      foot.textContent = T.closes;
      render(EXPANDED, nodes, nodes.length - 1);
      await wait(2600);
      foot.textContent = T.undo;
      await wait(1600);
    }
  })();
}
