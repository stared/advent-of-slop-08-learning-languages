import './style.css';
import { paint } from './art';
import type { Picture } from './art';
import {
  inspect,
  ports,
  literal,
  initialPicture,
  pigments,
  shapes,
  textures,
  shades,
  operations,
} from './machine';
import type { Board, Item, Port } from './machine';

const app = document.querySelector<HTMLElement>('#app')!;
const puzzles = [
  {
    target: '(8 − 3) × 2',
    expr: '((8 − 3) × 2)',
    words: ['8', '3', '2', '−', '×'],
  },
  {
    target: '8 − (3 × 2)',
    expr: '(8 − (3 × 2))',
    words: ['8', '3', '2', '−', '×'],
  },
  {
    target: '(2 + 3) × (7 − 4)',
    expr: '((2 + 3) × (7 − 4))',
    words: ['2', '3', '7', '4', '+', '−', '×'],
  },
];
const ending = 4 + puzzles.length;
const esc = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
let level = 0;
let board: Board = [null, null, null];
let selected: number | null = null;
let socket: { index: number; port: number } | null = null;
let gallery: Item[] = [];
let unlocked = false;
let flash = -1;
let message = '';
let transition = 0;
let sound: AudioContext | undefined;
let history: { board: Board; gallery: Item[]; unlocked: boolean }[] = [];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let paintings: {
  canvas: HTMLCanvasElement;
  scene: string;
  picture: Picture;
}[] = [];
let placedAt = 0;

function bank() {
  if (level === 0) return ['Alex', 'ate', 'an apple'];
  if (level === 1)
    return [
      ...Object.keys(pigments),
      ...shapes,
      ...(gallery.length ? [...shades, ...textures] : []),
      'draw',
    ];
  if (level === 2 || level === 3) return ['3', '2', ...operations];
  return puzzles[level - 4]?.words ?? [];
}
function slots() {
  return level >= 4 ? (puzzles[level - 4]?.words.length ?? 0) : 3;
}
function wordType(word: string) {
  if (Object.hasOwn(pigments, word)) return word;
  if (ports(word).length) return 'verb';
  return 'noun';
}
function plink() {
  // A short wooden click, synthesized only on a player's placement.
  try {
    sound ??= new AudioContext();
    if (sound.state === 'suspended') void sound.resume().catch(() => {});
    const t = sound.currentTime,
      osc = sound.createOscillator(),
      gain = sound.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(810, t);
    osc.frequency.exponentialRampToValueAtTime(290, t + 0.052);
    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
    osc.connect(gain);
    gain.connect(sound.destination);
    osc.start(t);
    osc.stop(t + 0.067);
  } catch {
    /* Visual snapping also works on devices without Web Audio. */
  }
}
function snapshot() {
  history.push({ board: [...board], gallery: [...gallery], unlocked });
}
function go(next: number) {
  clearTimeout(transition);
  level = next;
  board = Array(slots()).fill(null);
  selected = null;
  socket = null;
  unlocked = false;
  flash = -1;
  message = '';
  history = [];
  render();
}
function undo() {
  const prev = history.pop();
  if (!prev) return;
  clearTimeout(transition);
  transition = 0;
  board = prev.board;
  gallery = prev.gallery;
  unlocked = prev.unlocked;
  selected = null;
  socket = null;
  message = '';
  flash = -1;
  render();
}
function settle(index: number) {
  selected = null;
  socket = null;
  flash = index;
  message = '';
  placedAt = performance.now();
  const frame = inspect(board, level === 0);
  if (level === 1 && frame.done) gallery.push(frame.stack[0]!);
  if (level === 1 && !frame.done && !board.includes(null)) board.push(null);
  const win =
    level >= 4 &&
    frame.done &&
    frame.stack[0]?.expr === puzzles[level - 4]?.expr;
  if (level < 4 && frame.done) unlocked = true;
  if (level >= 4 && frame.done && !win)
    message = `You made ${frame.stack[0]!.expr!.slice(1, -1)}.`;
  const oldPebbles = level === 2 && !motion.matches ? pebblePositions() : [];
  plink();
  render();
  if (frame.done && oldPebbles.length) movePebbles(oldPebbles);
  if (win) {
    transition = window.setTimeout(() => {
      transition = 0;
      go(level + 1);
    }, 850);
  }
}
function usable(word: string) {
  return level === 1 || !board.includes(word);
}
function put(word: string, target: number, from: number | null = null) {
  if (transition || target < 0 || board[target] === word) return;
  snapshot();
  const existing = from ?? (!usable(word) ? board.indexOf(word) : -1);
  if (existing >= 0) board[existing] = board[target] ?? null;
  board[target] = word;
  settle(target);
}
function pickWord(word: string) {
  if (transition) return;
  if (socket) {
    fillSocket(word, socket.index, socket.port);
    return;
  }
  if (selected !== null) {
    put(word, selected);
    return;
  }
  const frame = inspect(board, level === 0);
  if (level === 1 && frame.done) {
    snapshot();
    board = Array(slots()).fill(null);
    board[0] = word;
    settle(0);
    return;
  }
  let empty = board.indexOf(null);
  if (empty < 0 && (level === 2 || level === 3) && operations.includes(word))
    empty = board.findIndex((w) => w && operations.includes(w));
  if (empty < 0) return;
  put(word, empty);
}
function fillSocket(word: string, index: number, p: number) {
  if (transition) return;
  const frame = inspect(board, level === 0),
    spec = frame.sockets.get(index);
  const port = spec?.[p],
    input = literal(word, 0);
  if (!port || !spec) return;
  if (input?.kind !== port.kind) {
    message = `This socket takes a ${port.kind === 'actor' ? 'noun' : port.kind}.`;
    render();
    return;
  }
  snapshot();
  if (level === 0) {
    // With the verb first, putting something into a socket makes room before it.
    if (index === 0) {
      board.shift();
      board.push('ate');
      index = 2;
    }
    const nounSlots = board.map((_, i) => i).filter((i) => i !== index);
    const target = nounSlots[p]!,
      old = board.indexOf(word);
    if (old >= 0) board[old] = board[target] ?? null;
    board[target] = word;
    settle(target);
    return;
  }
  // Keep the other socket empty when the player fills the right-hand one first.
  const chunks = spec.map((hole) =>
    hole.item ? board.slice(hole.item.start, hole.item.end + 1) : [null],
  );
  const start = Math.min(
    index,
    ...spec.flatMap((hole) => (hole.item ? [hole.item.start] : [])),
  );
  const prefix = board.slice(0, start);
  const suffix = board.slice(index + 1);
  if (level !== 1) {
    const displaced = chunks[p]!;
    for (const segment of [prefix, ...chunks, suffix]) {
      const old = segment.indexOf(word);
      if (old >= 0 && segment !== displaced)
        segment.splice(old, 1, ...displaced);
    }
  }
  chunks[p] = [word];
  while (prefix.at(-1) === null) prefix.pop();
  while (suffix.at(-1) === null) suffix.pop();
  board = [...prefix, ...chunks.flat(), board[index]!, ...suffix];
  while (board.length < slots()) board.push(null);
  settle(board.indexOf(word));
}
function pebblePositions() {
  return Array.from(app.querySelectorAll('.output .pile i'), (el) =>
    el.getBoundingClientRect(),
  );
}
function movePebbles(previous: DOMRect[]) {
  const pebbles = Array.from(
    app.querySelectorAll<HTMLElement>('.output .pile i'),
  );
  pebbles.forEach((pebble, i) => {
    const from = previous[i % previous.length]!,
      to = pebble.getBoundingClientRect();
    pebble.animate(
      [
        { translate: `${from.x - to.x}px ${from.y - to.y}px` },
        { translate: '0 0' },
      ],
      { duration: 380, easing: 'ease-out' },
    );
  });
  for (const old of previous.slice(pebbles.length)) {
    const ghost = document.createElement('i');
    ghost.className = 'leaving-pebble';
    ghost.style.left = old.x + 'px';
    ghost.style.top = old.y + 'px';
    document.body.append(ghost);
    const lift = ghost.animate(
      [
        { opacity: 1, translate: '0 0' },
        { opacity: 0, translate: '12px -22px' },
      ],
      { duration: 320 },
    );
    lift.onfinish = () => ghost.remove();
  }
}
function pile(value: number, cols?: number) {
  const n = Math.abs(value);
  return `<span class="piles" role="img" aria-label="${value} pebbles">${value < 0 ? '−' : ''}${n ? `<span class="pile" style="--cols:${cols ?? (n === 3 ? 2 : Math.ceil(Math.sqrt(n)))}">${'<i></i>'.repeat(n)}</span>` : '∅'}</span>`;
}
function wordFace(w: string) {
  return level === 2 && /^\d+$/.test(w) ? pile(Number(w)) : esc(w);
}
function takeSocket(word: string, p: number, ingredient?: string) {
  if (transition) return;
  const frame = inspect(board, level === 0);
  let index = board.indexOf(word);
  if (index < 0 || (level === 1 && frame.done)) {
    socket = null;
    selected = null;
    pickWord(word);
    index = board.lastIndexOf(word);
  }
  if (index < 0) return;
  if (ingredient) {
    fillSocket(ingredient, index, p);
    return;
  }
  selected = null;
  socket = { index, port: p };
  flash = -1;
  render();
}
function dots(spec: Port[], index?: number, word?: string) {
  if (!spec.length) return '';
  return `<span class="ports">${spec
    .map((p, j) => {
      const filled = p.item,
        label = esc(p.label),
        content = `<i class="dot ${filled ? 'filled' : ''}" style="--dot:${filled?.picture?.color ?? 'currentColor'}"></i><small>${label}</small>`;
      return index === undefined
        ? `<button class="port" data-bank-port="${esc(word!)}:${j}" aria-label="${esc(word!)}: ${label}">${content}</button>`
        : `<button class="port ${socket?.index === index && socket.port === j ? 'chosen' : ''}" data-port="${index},${j}" aria-label="${label} ${esc(filled?.label ?? 'empty socket')}">${content}</button>`;
    })
    .join('')}</span>`;
}
function resultHTML(items: Item[], done: boolean) {
  if (level === 1) {
    const stamps = gallery
      .map(
        (item, i) =>
          `<canvas class="stamp" data-art="shape" data-stamp="${i}" role="img" aria-label="${esc(item.label)}"></canvas>`,
      )
      .join('');
    const loose = done ? [] : items;
    return `<div class="stamps">${stamps}</div>${pieces(loose)}`;
  }
  return pieces(items);
}
function pieces(items: Item[]) {
  return `<div class="results">${items
    .map((it, i) => {
      const name = esc(it.label);
      if (it.kind === 'number')
        return `<span class="quantity" aria-label="${name}">${level === 2 ? pile(it.value!, board.includes('×') && it.expr?.includes('×') ? Number(board.filter((w) => w && /^\d+$/.test(w))[1]) : undefined) : name}</span>`;
      const scene =
        it.kind === 'actor'
          ? it.label === 'Alex'
            ? 'alex'
            : 'apple'
          : it.kind === 'sentence'
            ? it.label.startsWith('Alex')
              ? 'normal'
              : 'reverse'
            : 'shape';
      return `<figure class="${it.kind}"><canvas data-art="${scene}" data-item="${i}" role="img" aria-label="${name}"></canvas>${it.kind === 'sentence' ? `<figcaption>${name}</figcaption>` : ''}</figure>`;
    })
    .join('')}</div>`;
}
function render() {
  paintings = [];
  if (level === ending) {
    app.innerHTML =
      '<section class="end"><h1>Congrats, you’ve learned<br>Reverse Polish Notation.</h1><canvas data-art="final" role="img" aria-label="The fox tips its hat as the apple chases Alex."></canvas><p><span id="changing">math</span> is not weird :)</p><button class="arrow" data-restart aria-label="Start again" title="Start again">↺</button></section>';
    bindArt([]);
    return;
  }
  const frame = inspect(board, level === 0);
  const title =
    [
      'Can you rearrange this sentence?',
      'What will you draw?',
      'What happens to the pebbles?',
      'And with numbers?',
    ][level] ?? puzzles[level - 4]!.target;
  const sentenceSlot = (w: string | null, i: number) =>
    `<div class="place ${selected === i ? 'selected' : ''} ${flash === i ? 'landed' : ''}" data-place="${i}">${w ? dots(frame.sockets.get(i) ?? ports(w), i) : ''}<button class="slot ${w ? wordType(w) : 'empty'}" data-slot="${i}" aria-label="Slot ${i + 1}, ${esc(w ?? 'empty')}"><span>${w ? wordFace(w) : '···'}</span></button></div>`;
  const available = bank()
    .map(
      (w) =>
        `<span class="choice ${usable(w) ? '' : 'used'}">${dots(ports(w), undefined, w)}<button class="word ${wordType(w)}" data-word="${esc(w)}" aria-label="${esc(w)}" ${usable(w) ? '' : 'disabled'}>${wordFace(w)}</button></span>`,
    )
    .join('');
  const warning = message || (!board.includes(null) ? frame.error : '');
  app.innerHTML = `<section class="game"><h1>${title}</h1><div class="field"><div class="moves"><div class="rack" aria-label="Expression slots">${board.map(sentenceSlot).join('')}</div><div class="bank" aria-label="Available pieces">${available}</div><div class="actions">${history.length ? '<button data-undo aria-label="Undo placement" title="Undo">↶</button>' : ''}${unlocked ? '<button class="arrow" data-next aria-label="Continue" title="Continue">→</button>' : ''}</div></div><div class="output" aria-live="polite">${resultHTML(frame.stack, frame.done)}${warning ? `<p class="feedback">${esc(warning)}</p>` : ''}</div></div></section>`;
  bindArt(frame.stack);
}
function bindArt(items: Item[]) {
  paintings = Array.from(
    app.querySelectorAll<HTMLCanvasElement>('[data-art]'),
  ).map((canvas) => {
    const item =
      canvas.dataset.stamp !== undefined
        ? gallery[Number(canvas.dataset.stamp)]
        : items[Number(canvas.dataset.item)];
    const picture = item?.picture ?? initialPicture;
    return {
      canvas,
      scene: canvas.dataset.art!,
      picture: item?.kind === 'color' ? { ...picture, size: 0.55 } : picture,
    };
  });
  drawAll();
}
function drawAll() {
  const t = motion.matches ? 0 : (performance.now() - placedAt) / 1000;
  for (const art of paintings) paint(art.canvas, art.scene, t, art.picture);
}
function animate() {
  if (!document.hidden) {
    if (!motion.matches)
      for (const art of paintings)
        if (art.scene !== 'shape')
          paint(
            art.canvas,
            art.scene,
            (performance.now() - placedAt) / 1000,
            art.picture,
          );
    const changing = document.getElementById('changing');
    if (changing) {
      const word =
        Math.floor(performance.now() / 2200) % 2 ? 'language' : 'math';
      if (changing.textContent !== word) changing.textContent = word;
    }
  }
  requestAnimationFrame(animate);
}
let drag: {
  x: number;
  y: number;
  word: string;
  from: number | null;
  button: HTMLElement;
  ghost?: HTMLElement;
} | null = null;
let skipClick = false;
app.addEventListener('click', (e) => {
  if (skipClick) {
    skipClick = false;
    return;
  }
  const b = (e.target as Element).closest<HTMLElement>('button');
  if (!b) return;
  if (b.hasAttribute('data-undo')) {
    undo();
    return;
  }
  if (b.hasAttribute('data-restart')) {
    gallery = [];
    go(0);
    return;
  }
  if (transition) return;
  if (b.hasAttribute('data-next')) {
    if (unlocked) go(level + 1);
    return;
  }
  if (b.dataset.bankPort) {
    const [word, p] = b.dataset.bankPort.split(':');
    takeSocket(word!, Number(p));
    return;
  }
  if (b.dataset.port) {
    const [index, p] = b.dataset.port.split(',').map(Number);
    socket = { index: index!, port: p! };
    selected = null;
    flash = -1;
    render();
    return;
  }
  if (b.dataset.word) {
    pickWord(b.dataset.word);
    return;
  }
  if (b.dataset.slot !== undefined) {
    const i = Number(b.dataset.slot);
    if (socket && board[i]) {
      fillSocket(board[i]!, socket.index, socket.port);
      return;
    }
    if (selected !== null && selected !== i && board[selected]) {
      put(board[selected]!, i, selected);
      return;
    }
    selected = selected === i ? null : i;
    socket = null;
    flash = -1;
    render();
  }
});
app.addEventListener('pointerdown', (e) => {
  skipClick = false;
  const b = (e.target as Element).closest<HTMLButtonElement>(
    '[data-word],[data-slot]',
  );
  if (!b || b.disabled || e.button !== 0 || transition) return;
  const from = b.dataset.slot === undefined ? null : Number(b.dataset.slot);
  const word = from === null ? b.dataset.word : board[from];
  if (word) drag = { x: e.clientX, y: e.clientY, word, from, button: b };
});
document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6)
    return;
  if (!drag.ghost) {
    drag.ghost = drag.button.cloneNode(true) as HTMLElement;
    drag.ghost.classList.add('ghost');
    document.body.append(drag.ghost);
  }
  drag.ghost.style.left = e.clientX + 'px';
  drag.ghost.style.top = e.clientY + 'px';
  const hit = document
    .elementFromPoint(e.clientX, e.clientY)
    ?.closest('[data-port],[data-bank-port],[data-place]');
  app.querySelector('.hover')?.classList.remove('hover');
  hit?.classList.add('hover');
});
function cancel() {
  drag?.ghost?.remove();
  drag = null;
  app.querySelector('.hover')?.classList.remove('hover');
}
document.addEventListener('pointercancel', cancel);
document.addEventListener('pointerup', (e) => {
  if (!drag?.ghost) {
    cancel();
    return;
  }
  const { word, from } = drag;
  cancel();
  skipClick = true;
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  const shelf = hit?.closest<HTMLElement>('[data-bank-port]')?.dataset.bankPort;
  if (shelf) {
    const [op, p] = shelf.split(':');
    takeSocket(op!, Number(p), word);
    return;
  }
  const port = hit?.closest<HTMLElement>('[data-port]')?.dataset.port;
  if (port) {
    const [i, j] = port.split(',').map(Number);
    fillSocket(word, i!, j!);
    return;
  }
  const place = hit?.closest<HTMLElement>('[data-place]');
  if (place) put(word, Number(place.dataset.place), from);
  else if (from !== null && hit?.closest('.bank')) {
    snapshot();
    board[from] = null;
    settle(from);
  }
});
window.addEventListener('resize', drawAll);
document.fonts.ready.then(drawAll);
render();
requestAnimationFrame(animate);
