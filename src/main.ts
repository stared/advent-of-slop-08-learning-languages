import './style.css';
import { paint } from './art';
import type { Picture } from './art';
import {
  evaluate,
  initialPicture,
  operations,
  palette,
  pigments,
  sentence,
  shades,
  shapes,
  textures,
} from './machine';
import type { Frame, Item } from './machine';

const app = document.querySelector<HTMLElement>('#app')!;
const chapters = ['Sentence', 'Shapes', 'Pebbles', 'Puzzles'];
const puzzles = [
  {
    target: '(8 − 3) × 2',
    expr: '((8 − 3) × 2)',
    tokens: ['8', '−', '3', '×', '2'],
  },
  {
    target: '8 − (3 × 2)',
    expr: '(8 − (3 × 2))',
    tokens: ['8', '−', '3', '×', '2'],
  },
  {
    target: '(2 + 3) × (7 − 4)',
    expr: '((2 + 3) × (7 − 4))',
    tokens: ['2', '+', '3', '×', '7', '−', '4'],
  },
];
const lines = [
  ['Alex', 'ate', 'an apple'],
  ['red', 'circle', 'draw'],
  ['3', '2', '+'],
  [...puzzles[0]!.tokens],
];
let chapter = 0,
  puzzle = 0,
  step: number | null = null,
  timer = 0,
  selected: number | null = null;
let digits = false,
  solved = false;
let canvas: HTMLCanvasElement | null = null,
  scene = '',
  illustration: Picture = initialPicture;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const escape = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
const line = () => lines[chapter]!;
const action = (id: string, label: string, cls = '', attrs = '') =>
  `<button type="button" class="${cls}" data-action="${id}" ${attrs}>${label}</button>`;
const icon = (s: string) => `<span aria-hidden="true">${s}</span>`;
const dotPile = (n: number, cols?: number) =>
  `<span role="img" aria-label="${n} pebbles" class="pile" style="--cols:${cols ?? (n === 3 ? 2 : Math.ceil(Math.sqrt(n)))}">${Array.from({ length: n }, () => '<i></i>').join('')}</span>`;
function tile(w: string, i: number, bank = false): string {
  const num = chapter === 2 && !digits && /^\d+$/.test(w);
  const isOp = ['ate', 'draw', ...operations].includes(w);
  let name = num ? dotPile(Number(w)) : escape(w);
  if (w === 'draw')
    name += '<span class="tiny-holes"><i>which?</i><i>what?</i></span>';
  const type = Object.hasOwn(pigments, w)
    ? 'color'
    : shapes.includes(w)
      ? 'shape'
      : shades.includes(w) || textures.includes(w)
        ? 'modifier'
        : isOp
          ? 'operator'
          : 'noun';
  return `<button type="button" data-${bank ? 'bank' : 'tile'}="${i}" class="tile ${type} ${!bank && selected === i ? 'selected' : ''} ${!bank && step === i + 1 ? 'active' : ''}" aria-label="${escape(num ? w + ' pebbles' : w)}" ${!bank ? 'aria-pressed="' + (selected === i) + '"' : ''}>${bank ? '' : '<span class="grip" aria-hidden="true">⠿</span>'}${name}</button>`;
}
function stop() {
  clearInterval(timer);
  timer = 0;
}
function resetTrace() {
  stop();
  step = null;
  selected = null;
  solved = false;
}
function go(n: number) {
  resetTrace();
  chapter = n;
  render();
}
function advance() {
  if (step === null || step >= line().length) step = 0;
  step++;
  const f = chapter === 0 ? sentence(line(), step) : evaluate(line(), step);
  if (f.error || step >= line().length) stop();
  if (
    chapter === 3 &&
    step === line().length &&
    f.stack.length === 1 &&
    f.stack[0]?.expr === puzzles[puzzle]!.expr
  )
    solved = true;
  render();
}
function play() {
  if (timer) {
    stop();
    render();
    return;
  }
  selected = null;
  const prior =
    chapter === 0 ? sentence(line(), step ?? 0) : evaluate(line(), step ?? 0);
  if (prior.error || step === line().length) step = 0;
  timer = window.setInterval(advance, 850);
  advance();
}
function stackView(items: Item[], rows?: number) {
  return `<div class="stack">${items.map((it) => `<div class="stack-item">${chapter === 2 && !digits && it.kind === 'number' ? dotPile(it.number!, rows ? it.number! / rows : undefined) : escape(it.label)}</div>`).join('')}</div>`;
}
// Each pebble travels from its operand pile to its place in the result.
function pebbleResult(operator: string, left: number, right: number) {
  const product = operator === '×';
  const difference = operator === '−';
  const total = product ? left * right : difference ? left : left + right;
  const kept = difference ? left - right : total;
  const cols = product ? right : Math.ceil(Math.sqrt(kept));
  const rows = Math.ceil(kept / cols);
  const stones = Array.from({ length: total }, (_, i) => {
    const removed = i >= kept;
    const x = ((i % cols) - (cols - 1) / 2) * 30,
      y = (Math.floor(i / cols) - (rows - 1) / 2) * 24;
    const fromRight = product || (!difference && i >= left);
    const startIndex = product ? i % right : fromRight ? i - left : i;
    const startX = (fromRight ? 44 : -44) + ((startIndex % 2) - 0.5) * 29;
    const startY = (Math.floor(startIndex / 2) - 0.5) * 24;
    return `<i class="${removed ? 'removed' : ''}" style="--x:${removed ? startX + 40 : x}px;--y:${removed ? startY - 20 : y}px;--from-x:${startX}px;--from-y:${startY}px;--delay:${product ? Math.floor(i / right) * 110 : 0}ms"></i>`;
  }).join('');
  return `<div class="pebble-result" role="img" aria-label="${kept} pebbles">${stones}</div>`;
}
function render() {
  const ending = chapter === 4;
  const nav = chapters
    .map((name, i) =>
      action(
        'go-' + i,
        name,
        'tab ' + (i === chapter ? 'current' : ''),
        i === chapter ? 'aria-current="step"' : '',
      ),
    )
    .join('');
  const head = `<header><div class="brand"><span class="brandmark" aria-hidden="true"><i></i><i></i><i></i></span>Word order</div><nav aria-label="Chapters">${nav}</nav></header>`;
  if (ending) {
    app.innerHTML =
      head +
      `<section class="end"><h1>Congrats, you’ve learned<br><em>Reverse Polish Notation.</em></h1><canvas aria-label="A fox in a hat watches the apple chase Alex." role="img"></canvas><p class="signoff"><span id="changing">math</span> is not weird :)</p>${action('restart', 'Play again ' + icon('↺'), 'quiet')}</section>`;
    canvas = app.querySelector('canvas');
    scene = 'final';
    paintNow();
    return;
  }
  const words = line();
  const frame: Frame =
    chapter === 0
      ? sentence(words, step ?? words.length)
      : evaluate(
          words,
          step ?? (chapter === 1 ? words.length : chapter === 2 ? 2 : 0),
        );
  const top = frame.stack.at(-1),
    complete = step === words.length;
  let stage = '',
    caption = '',
    sub = '';
  scene = '';
  if (chapter === 0) {
    scene = frame.scene ?? '';
    caption =
      frame.error ??
      (top?.kind === 'sentence'
        ? top.label
        : frame.stack.map((x) => x.label).join(' · '));
    if (step !== null && frame.holes && !frame.error) sub = holes(frame.holes);
  } else if (chapter === 1) {
    if (top?.picture && !frame.error) {
      scene = 'shape';
      illustration = top.picture;
    }
    if (top?.kind === 'color')
      illustration = { ...illustration, shape: 'circle', size: 0.47 };
    if (step !== null && frame.holes && !frame.error) sub = holes(frame.holes);
    caption =
      frame.error ??
      (frame.stack.length === 1
        ? (top?.label ?? '')
        : frame.stack.map((x) => x.label).join(' · '));
  } else {
    stage =
      chapter === 2 && !digits && complete
        ? pebbleResult(words[2]!, Number(words[0]), Number(words[1]))
        : stackView(frame.stack, frame.rows);
    if (chapter === 2) {
      caption = frame.error ?? '';
    } else {
      caption =
        frame.error?.replace('piles', 'numbers') ??
        (solved
          ? 'That’s it.'
          : complete
            ? (top?.expr?.slice(1, -1) ?? '')
            : step === null
              ? 'Arrange the tiles, then play.'
              : '');
      if (complete && !frame.error && !solved)
        caption =
          frame.stack.length === 1
            ? `You made ${top?.expr?.slice(1, -1)}.`
            : 'There’s more than one result.';
    }
  }
  if (scene)
    stage = `<canvas role="img" aria-label="${escape(caption || scene)}"></canvas>`;
  const prompts = [
    'Can you rearrange this sentence?',
    'What will you draw?',
    digits ? 'Try it with numbers.' : 'What happens to the pebbles?',
    puzzles[puzzle]!.target,
  ];
  const next =
    chapter === 3
      ? puzzle === 2
        ? 'Finish'
        : 'Next puzzle'
      : chapters[chapter + 1]!;
  const bank = chapter === 1 ? palette : chapter === 2 ? operations : [];
  app.innerHTML =
    head +
    `<section class="lesson"><div class="heading"><h1>${prompts[chapter]}</h1>${chapter === 3 ? `<small>${puzzle + 1} / 3</small>` : ''}</div>
    <div class="stage ${chapter >= 2 ? 'math-stage' : ''}"><div class="art">${stage}</div><div class="caption" aria-live="polite">${escape(caption)}</div>${sub}</div>
    <div class="worktop"><div class="strip" aria-label="Word order">${words.map((w, i) => tile(w, i)).join('')}</div>
    <div class="transport">${action('play', icon(timer ? 'Ⅱ' : '▶') + ' ' + (timer ? 'Pause' : 'Play'), 'play')}${action('step', icon('▸│'), 'step', 'aria-label="Step through one tile" title="Step through one tile"')}</div></div>
    ${bank.length ? `<div class="bank" aria-label="Available tiles">${bank.map((w, i) => tile(w, i, true)).join('')}</div>` : ''}
    <footer><span class="hint">${chapter === 1 && selected !== null ? action('remove', 'Remove tile', 'quiet') : chapter === 2 ? action('digits', digits ? 'Use pebbles' : 'Use digits', 'quiet') : chapter === 0 || chapter === 3 ? 'Drag to reorder, or tap two tiles to swap.' : 'Tap a word to add it, or drag it into place.'}</span>
    ${action('next', next + ' ' + icon('→'), 'next', chapter === 3 && !solved ? 'disabled' : '')}</footer></section>`;
  canvas = app.querySelector('canvas');
  paintNow();
}
function holes(pairs: [string, string][]) {
  return `<div class="holes">${pairs.map(([label, value]) => `<span><small>${label}</small> ${escape(value)}</span>`).join('')}</div>`;
}
function paintNow() {
  if (canvas && scene)
    paint(
      canvas,
      scene,
      reduce.matches ? 0 : performance.now() / 1000,
      illustration,
    );
}
function tick(time: number) {
  if (!document.hidden) {
    if (
      !reduce.matches &&
      ['normal', 'alex', 'reverse', 'apple', 'final'].includes(scene)
    )
      paintNow();
    if (chapter === 4) {
      const el = document.querySelector('#changing');
      const word = Math.floor(time / 2400) % 2 ? 'language' : 'math';
      if (el && el.textContent !== word) el.textContent = word;
    }
  }
  requestAnimationFrame(tick);
}
function reorder(from: number, to: number, swap: boolean) {
  if (from === to) return;
  const words = line();
  resetTrace();
  if (swap) [words[from], words[to]] = [words[to]!, words[from]!];
  else words.splice(to, 0, words.splice(from, 1)[0]!);
}
function addWord(w: string, at?: number) {
  const words = line();
  resetTrace();
  if (chapter === 2) {
    words[2] = w;
    return;
  }
  if (at !== undefined) {
    words.splice(at, 0, w);
    return;
  }
  const isColor = Object.hasOwn(pigments, w);
  const base = words.findIndex((x) =>
    isColor ? Object.hasOwn(pigments, x) : shapes.includes(x),
  );
  if ((isColor || shapes.includes(w)) && base >= 0) {
    words[base] = w;
    return;
  }
  let place = words.indexOf('draw');
  if (place < 0) place = words.length;
  if (shades.includes(w)) {
    const firstShape = words.findIndex((x) => shapes.includes(x));
    if (firstShape >= 0) place = firstShape;
  }
  if (isColor) place = 0;
  if (w === 'draw' && words.includes(w)) return;
  words.splice(place, 0, w);
}
function handleClick(e: MouseEvent) {
  const btn = (e.target as Element).closest<HTMLButtonElement>('button');
  if (!btn) return;
  const act = btn.dataset.action;
  if (act?.startsWith('go-')) go(Number(act.slice(3)));
  else if (act === 'play') play();
  else if (act === 'step') {
    stop();
    selected = null;
    advance();
  } else if (act === 'next') {
    if (chapter === 3 && !solved) return;
    if (chapter === 3 && puzzle < 2) {
      puzzle++;
      lines[3] = [...puzzles[puzzle]!.tokens];
      go(3);
    } else go(chapter + 1);
  } else if (act === 'digits') {
    digits = !digits;
    render();
  } else if (act === 'restart') {
    location.reload();
  } else if (act === 'remove' && selected !== null) {
    line().splice(selected, 1);
    resetTrace();
    render();
  } else if (btn.dataset.bank !== undefined) {
    addWord((chapter === 2 ? operations : palette)[Number(btn.dataset.bank)]!);
    render();
  } else if (btn.dataset.tile !== undefined && chapter !== 2) {
    const i = Number(btn.dataset.tile);
    if (selected === null) {
      resetTrace();
      selected = i;
    } else if (selected === i) selected = null;
    else reorder(selected, i, true);
    render();
    app
      .querySelector<HTMLButtonElement>(`[data-tile="${i}"]`)
      ?.focus({ preventScroll: true });
  }
}
let drag: {
  x: number;
  y: number;
  btn: HTMLButtonElement;
  ghost?: HTMLElement;
} | null = null;
let suppressClick = false;
app.addEventListener('click', (e) => {
  if (suppressClick) {
    suppressClick = false;
    return;
  }
  handleClick(e);
});
app.addEventListener('pointerdown', (e) => {
  suppressClick = false;
  const btn = (e.target as Element).closest<HTMLButtonElement>(
    '[data-bank],[data-tile]',
  );
  if (e.button === 0 && btn && chapter !== 2)
    drag = { x: e.clientX, y: e.clientY, btn };
});
document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6)
    return;
  if (!drag.ghost) {
    stop();
    drag.ghost = drag.btn.cloneNode(true) as HTMLElement;
    drag.ghost.classList.add('ghost');
    document.body.append(drag.ghost);
    drag.btn.classList.add('dragging');
  }
  drag.ghost.style.left = e.clientX + 'px';
  drag.ghost.style.top = e.clientY + 'px';
  const hit = document
    .elementFromPoint(e.clientX, e.clientY)
    ?.closest('[data-tile]');
  app.querySelector('.drop')?.classList.remove('drop');
  hit?.classList.add('drop');
});
function clearDrag() {
  drag?.ghost?.remove();
  drag?.btn.classList.remove('dragging');
  app.querySelector('.drop')?.classList.remove('drop');
  drag = null;
}
document.addEventListener('pointercancel', clearDrag);
document.addEventListener('pointerup', (e) => {
  if (!drag?.ghost) {
    clearDrag();
    return;
  }
  const hit = document.elementFromPoint(e.clientX, e.clientY),
    target = hit?.closest<HTMLElement>('[data-tile]');
  const source = drag.btn.dataset;
  clearDrag();
  suppressClick = true;
  if (hit?.closest('.strip')) {
    const to = target ? Number(target.dataset.tile) : line().length;
    if (source.bank !== undefined) {
      const after =
        target &&
        e.clientX >
          target.getBoundingClientRect().left + target.clientWidth / 2;
      const word = palette[Number(source.bank)]!;
      const displaced = line()[to];
      const replace = displaced !== undefined && (
        (shapes.includes(displaced) && shapes.includes(word)) ||
        (Object.hasOwn(pigments, displaced) && Object.hasOwn(pigments, word))
      );
      if (replace) { resetTrace(); line()[to] = word; }
      else addWord(word, to + (after ? 1 : 0));
    } else reorder(Number(source.tile), Math.min(to, line().length - 1), false);
  } else if (
    chapter === 1 &&
    source.tile !== undefined &&
    hit?.closest('.bank')
  ) {
    line().splice(Number(source.tile), 1);
    resetTrace();
  }
  render();
});
window.addEventListener('resize', paintNow);
render();
requestAnimationFrame(tick);
