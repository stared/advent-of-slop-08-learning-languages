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
let board: Board = [];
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
  if (level === 1) return bank().length;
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
  transition = 0;
  level = next;
  board = [];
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
  if (win || (level === 1 && frame.done)) {
    transition = window.setTimeout(
      () => {
        transition = 0;
        if (win) go(level + 1);
        else {
          board = [];
          flash = -1;
          render();
        }
      },
      win ? 850 : 480,
    );
  }
  const rack = app.querySelector<HTMLElement>('.rack');
  const nextPlace = rack?.querySelector<HTMLElement>(
    `[data-place="${Math.min(board.length, index + 1)}"]`,
  );
  if (index >= 0 && rack && nextPlace) {
    const viewport = rack.getBoundingClientRect(),
      next = nextPlace.getBoundingClientRect();
    if (next.right > viewport.right)
      rack.scrollLeft += next.right - viewport.right;
  }
}
function put(word: string, target: number, from: number | null = null) {
  if (
    transition ||
    target < 0 ||
    target > board.length ||
    target >= slots() ||
    board[target] === word
  )
    return;
  if (from === null && board.includes(word)) return;
  snapshot();
  if (from !== null) {
    if (target === board.length) {
      board.splice(from, 1);
      board.push(word);
    } else [board[from], board[target]] = [board[target]!, board[from]!];
  } else board[target] = word;
  settle(Math.min(target, board.length - 1));
}
function pickWord(word: string) {
  if (transition || board.includes(word)) return;
  if (socket) {
    fillSocket(word, socket.index, socket.port);
    return;
  }
  let target = selected ?? board.length;
  if (
    selected === null &&
    target === slots() &&
    (level === 2 || level === 3) &&
    operations.includes(word)
  )
    target = board.findIndex((w) => operations.includes(w));
  put(word, target);
}
// Build socket edits as a dense sequence. A move consumes the original piece
// and can replace a complete operand expression without leaving holes behind.
function fillSocket(
  word: string,
  index: number,
  p: number,
  shelfWord?: string,
) {
  if (transition) return;
  const draft = [...board];
  if (shelfWord) {
    if (draft.includes(shelfWord) || draft.length >= slots()) return;
    index = draft.length;
    draft.push(shelfWord);
  }
  const op = draft[index];
  if (!op || word === op) return;
  const inputs = inspect(draft, level === 0).sockets.get(index);
  const port = inputs?.[p];
  if (!inputs || !port || inputs.slice(0, p).some((previous) => !previous.item))
    return;
  if (literal(word, 0)?.kind !== port.kind) {
    message = `This socket takes a ${port.kind === 'actor' ? 'noun' : port.kind}.`;
    render();
    return;
  }
  const source = draft.indexOf(word);
  if (port.item?.start === source && source >= 0 && source === port.item.end) {
    if (shelfWord) {
      snapshot();
      board = draft;
      settle(index);
    }
    return;
  }
  if (level === 0) {
    const nouns = inputs.map((hole) => hole.item?.label);
    const other = p === 0 ? 1 : 0;
    if (nouns[other] === word) {
      if (!nouns[p]) return;
      nouns[other] = nouns[p];
    }
    nouns[p] = word;
    const actors = nouns.filter(
      (actor): actor is string => actor !== undefined,
    );
    snapshot();
    board =
      index === 1 && draft[0] !== 'ate'
        ? [actors[0]!, 'ate', ...actors.slice(1)]
        : [...actors, 'ate'];
    settle(board.indexOf(word));
    return;
  }
  if (
    source >= 0 &&
    !port.item &&
    inputs.some((earlier) => earlier.item?.start === source)
  )
    return;
  let start =
    port.item?.start ??
    inputs.slice(p + 1).find((input) => input.item)?.item?.start ??
    index;
  let end = port.item ? port.item.end + 1 : start;
  if (source >= 0) {
    // Swap two existing, single-piece operands in place.
    if (port.item && start + 1 === end) {
      draft[source] = draft[start]!;
      draft[start] = word;
    } else {
      draft.splice(source, 1);
      if (source < start) start--;
      if (source < end) end--;
      draft.splice(start, end - start, word);
    }
  } else draft.splice(start, end - start, word);
  if (draft.length > slots()) return;
  snapshot();
  board = draft;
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
  if (transition || board.includes(word)) return;
  if (board.length >= slots()) return;
  const preview = inspect([...board, word], level === 0).sockets.get(
    board.length,
  );
  if (!preview?.[p] || preview.slice(0, p).some((previous) => !previous.item))
    return;
  const index = board.length;
  if (ingredient) {
    fillSocket(ingredient, index, p, word);
    return;
  }
  if (index >= slots()) return;
  put(word, index);
  socket = { index, port: p };
  render();
}
function dots(spec: Port[], index?: number, word?: string) {
  if (!spec.length) return '';
  return `<span class="ports">${spec
    .map((port, p) => {
      const label = esc(port.label),
        filled = port.item;
      const attr =
        index === undefined
          ? `data-bank-port="${esc(word!)}:${p}"`
          : `data-port="${index},${p}"`;
      const locked = spec.slice(0, p).some((previous) => !previous.item);
      return `<button class="port ${filled ? 'filled' : ''} ${socket?.index === index && socket?.port === p ? 'chosen' : ''}" ${attr} ${locked ? 'disabled' : ''} style="--dot:${filled?.picture?.color ?? '#284bd7'}" aria-label="${label} ${esc(filled?.label ?? 'empty socket')}">${label}</button>`;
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
  cancel();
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
  const tile = (w: string, i?: number) => {
    const inputs =
      (i === undefined && ports(w).length
        ? inspect([...board, w], level === 0).sockets.get(board.length)
        : frame.sockets.get(i ?? -1)) ?? ports(w);
    const attr = i === undefined ? `data-word="${esc(w)}"` : `data-slot="${i}"`;
    return `<span class="piece ${wordType(w)}">${dots(inputs, i, w)}<button class="face" ${attr} aria-label="${esc(w)}">${wordFace(w)}</button></span>`;
  };
  const places = board.map(
    (word, i) =>
      `<div class="place occupied ${selected === i ? 'selected' : ''} ${flash === i ? 'landed' : ''}" data-place="${i}">${tile(word, i)}</div>`,
  );
  if (board.length < slots())
    places.push(
      `<div class="place open ${selected === board.length ? 'selected' : ''}" data-place="${board.length}"><button class="empty" data-slot="${board.length}" aria-label="Drop a piece in slot ${board.length + 1}">···</button></div>`,
    );
  const available = bank()
    .map((w) =>
      board.includes(w)
        ? `<span class="vacancy" aria-hidden="true"></span>`
        : tile(w),
    )
    .join('');
  const warning = message || (board.length >= slots() ? frame.error : '');
  app.innerHTML = `<section class="game"><h1>${title}</h1><div class="field"><div class="moves"><div class="rack" aria-label="Expression slots">${places.join('')}</div><div class="bank" data-bank aria-label="Available pieces and return area">${available}</div><div class="actions">${history.length ? '<button data-undo aria-label="Undo placement" title="Undo">↶</button>' : ''}${unlocked ? '<button class="arrow" data-next aria-label="Continue" title="Continue">→</button>' : ''}</div></div><div class="output" aria-live="polite">${resultHTML(frame.stack, frame.done)}${warning ? `<p class="feedback">${esc(warning)}</p>` : ''}</div></div></section>`;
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
  id: number;
  x: number;
  y: number;
  word: string;
  from: number | null;
  piece: HTMLElement;
  spacer?: HTMLElement;
  offsetX: number;
  offsetY: number;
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
  if (b.hasAttribute('data-next')) {
    if (unlocked) go(level + 1);
    return;
  }
  if (transition) return;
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
  if (drag || !e.isPrimary || e.button !== 0 || transition) return;
  skipClick = false;
  const piece = (e.target as Element).closest<HTMLElement>('.piece');
  const face = piece?.querySelector<HTMLElement>('.face');
  if (!piece || !face) return;
  const from =
    face.dataset.slot === undefined ? null : Number(face.dataset.slot);
  const word = from === null ? face.dataset.word : board[from];
  if (!word) return;
  const rect = piece.getBoundingClientRect();
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    word,
    from,
    piece,
    offsetX: e.clientX - rect.left,
    offsetY: e.clientY - rect.top,
  };
});
function dropTarget(x: number, y: number) {
  const hit = document.elementFromPoint(x, y);
  const port = hit?.closest<HTMLButtonElement>('.port');
  if (port) return port.disabled ? null : port;
  return hit?.closest<HTMLElement>('[data-place],[data-bank]') ?? null;
}
document.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  if (!drag.spacer) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    const rect = drag.piece.getBoundingClientRect();
    const spacer = document.createElement('span');
    spacer.className = 'lifted';
    spacer.style.width = rect.width + 'px';
    spacer.style.height = rect.height + 'px';
    drag.piece.before(spacer);
    drag.spacer = spacer;
    drag.piece.style.width = rect.width + 'px';
    drag.piece.style.height = rect.height + 'px';
    document.body.append(drag.piece);
    drag.piece.classList.add('carried');
  }
  drag.piece.style.left = e.clientX - drag.offsetX + 'px';
  drag.piece.style.top = e.clientY - drag.offsetY + 'px';
  app.querySelector('.hover')?.classList.remove('hover');
  dropTarget(e.clientX, e.clientY)?.classList.add('hover');
});
function cancel() {
  if (drag?.spacer) {
    drag.piece.classList.remove('carried');
    drag.piece.removeAttribute('style');
    drag.spacer.replaceWith(drag.piece);
  }
  app.querySelector('.hover')?.classList.remove('hover');
  drag = null;
}
window.addEventListener('blur', cancel);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') cancel();
});
document.addEventListener('pointercancel', cancel);
document.addEventListener('pointerup', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  if (!drag.spacer) {
    cancel();
    return;
  }
  const { word, from } = drag;
  const target = dropTarget(e.clientX, e.clientY);
  cancel();
  skipClick = true;
  if (!target) return;
  if (target.dataset.bankPort) {
    const [op, p] = target.dataset.bankPort.split(':');
    takeSocket(op!, Number(p), word);
    return;
  }
  if (target.dataset.port) {
    const [i, j] = target.dataset.port.split(',').map(Number);
    fillSocket(word, i!, j!);
    return;
  }
  if (target.dataset.place !== undefined) {
    put(word, Number(target.dataset.place), from);
    return;
  }
  if (from !== null && target.hasAttribute('data-bank')) {
    snapshot();
    board.splice(from, 1);
    settle(-1);
  }
});
window.addEventListener('resize', drawAll);
document.fonts.ready.then(drawAll);
render();
requestAnimationFrame(animate);
