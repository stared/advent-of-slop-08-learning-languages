import { paint, paintWords } from './art.ts';

const words = ['Alex', 'ate', 'an apple'];

function threadLayer(surface) {
  const ns = 'http://www.w3.org/2000/svg';
  const layer = document.createElementNS(ns, 'svg');
  layer.classList.add('threads');
  layer.setAttribute('aria-hidden', 'true');
  surface.append(layer);
  return (pairs) => {
    layer.replaceChildren();
    const bounds = layer.getBoundingClientRect();
    if (!bounds.width) return;
    for (const [socket, word] of pairs) {
      const a = socket.getBoundingClientRect(), b = word.getBoundingClientRect();
      const x1 = a.left + a.width / 2 - bounds.left, y1 = a.top + 2 - bounds.top;
      const x2 = b.left + b.width / 2 - bounds.left, y2 = b.top + 4 - bounds.top;
      const lift = Math.min(37, 10 + Math.abs(x2 - x1) / 7);
      const top = Math.min(y1, y2) - lift;
      const string = document.createElementNS(ns, 'path');
      string.setAttribute('d', `M ${x1} ${y1} C ${x1} ${top}, ${x2} ${top}, ${x2} ${y2}`);
      layer.append(string);
      for (const [x, y] of [[x1, y1], [x2, y2]]) {
        const pin = document.createElementNS(ns, 'circle');
        pin.setAttribute('cx', x);
        pin.setAttribute('cy', y);
        pin.setAttribute('r', '2.7');
        layer.append(pin);
      }
    }
  };
}

const screen = document.getElementById('magnets');
const opening = () => [null, null, null];
let order = opening(),
  selectedRole = null,
  animation = 0,
  started = 0;
const found = new Set();
let remark = '';
const placed = screen.querySelector('.placed'),
  loose = screen.querySelector('.loose');
const canvas = screen.querySelector('.actor');
const connect = threadLayer(screen.querySelector('.worktop'));
function drawThreads() {
  const verb = placed.querySelector('.op');
  const pairs = [];
  if (verb) {
    for (const [role, slot] of roles(order).entries()) {
      const word = placed.querySelector(`[data-word="${order[slot]}"]`);
      if (word) pairs.push([verb.querySelector(`[data-role="${role}"]`), word]);
    }
  }
  connect(pairs);
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function draw() {
  cancelAnimationFrame(animation);
  if (order[0] === 'ate') {
    paintWords(canvas, []);
    canvas.setAttribute('aria-label', 'No eating scene yet');
    return;
  }
  const complete = order.every(Boolean);
  const nouns = order.filter((w) => w && w !== 'ate');
  const reverse = nouns[0] === 'an apple';
  const eater = order.includes('ate') ? order[0] : null;
  const text = complete
    ? reverse
      ? 'An apple ate Alex.'
      : 'Alex ate an apple.'
    : eater
      ? eater + ' opens ' + (reverse ? 'its' : 'their') + ' mouth.'
      : nouns.join(' and ');
  canvas.setAttribute('aria-label', text || 'Empty scene');
  if (!complete) {
    paintWords(canvas, order);
    return;
  }
  const t = Math.min(3.2, (performance.now() - started) / 1000);
  const stillFrame = reverse ? 1.3 : 2.75;
  paint(canvas, reverse, reduced.matches ? stillFrame : t);
  if (!reduced.matches && t < 3.2)
    animation = requestAnimationFrame(draw);
}
// Physical slots remain fixed, including when a noun is removed from the middle.
function roles(board) {
  const verb = board.indexOf('ate');
  return verb === 0 ? [] : [0, 1, 2].filter((i) => i !== verb);
}
function verbPreview() {
  const board = [...order];
  if (!board.includes('ate')) board[board.indexOf(null)] = 'ate';
  return board;
}
function render() {
  placed.replaceChildren();
  loose.replaceChildren();
  for (const w of [
    ...order.filter(Boolean),
    ...words.filter((x) => !order.includes(x)),
  ]) {
    const piece = document.createElement('span');
    piece.className = 'unit' + (w === 'ate' ? ' op' : '');
    piece.dataset.word = w;
    piece.setAttribute('aria-label', w);
    if (w === 'ate') {
      const holes = document.createElement('span');
      holes.className = 'holes';
      const board = verbPreview(),
        indices = roles(board);
      for (const [role, label] of ['who?', 'what?'].entries()) {
        const value = board[indices[role]];
        const port = document.createElement('button');
        port.type = 'button';
        port.className = value && order.includes('ate') ? 'role bound' : 'role';
        port.textContent = label;
        port.dataset.role = role;
        port.disabled = role === 1 && !board[indices[0]];
        port.setAttribute(
          'aria-pressed',
          String(selectedRole === role),
        );
        port.setAttribute(
          'aria-label',
          label + ' ' + (value || 'empty'),
        );
        holes.append(port);
      }
      piece.append(holes);
    }
    const face = document.createElement('button');
    face.type = 'button';
    face.className = 'word-face';
    face.setAttribute('aria-label', w);
    face.textContent = w;
    piece.append(face);
    // Give words permanent homes; lifting one must not change its neighbours' coordinates.
    const inSentence = order.includes(w);
    piece.style.gridColumn =
      (inSentence ? order.indexOf(w) : words.indexOf(w)) + 1;
    (inSentence ? placed : loose).append(piece);
  }
  const firstGap = order.indexOf(null);
  if (firstGap >= 0) {
    const slot = document.createElement('span');
    slot.className = 'unit empty';
    slot.textContent = 'Drop here';
    slot.style.gridColumn = firstGap + 1;
    placed.append(slot);
  }
  screen.querySelector('.comment').textContent = remark;
  screen.querySelector('.reset').hidden = order.every((w) => !w);
  drawThreads();
  draw();
}
function move(word, destination) {
  if (!words.includes(word)) return;
  const source = order.indexOf(word);
  if (destination === 'tray') {
    if (source < 0) return;
    order[source] = null;
  } else {
    // The first gap is the only empty landing site, even after a middle word comes out.
    const index =
      destination === undefined
        ? order.indexOf(null)
        : order.indexOf(destination);
    if (index < 0 || source === index) return;
    if (source >= 0) order[source] = order[index];
    order[index] = word;
  }
  changed();
}
function changed() {
  selectedRole = null;
  started = performance.now();
  remark = '';
  if (order[0] === 'ate') {
    remark = 'Who ate? The eater goes before “ate”.';
  } else if (order.every(Boolean)) {
    found.add(order.join(' '));
    remark = [
      '',
      'What other order works?',
      'Two down. Got another?',
      'One more hiding here.',
      'All four orders.',
    ][found.size];
  }
  render();
}
function fillRole(word, role) {
  if (word === 'ate' || !words.includes(word)) return;
  const board = [...order];
  // A noun dropped on a loose verb brings the verb into the sentence with it.
  if (!board.includes('ate')) {
    if (!board.includes(word) && role === 0 && board.every((w) => !w))
      board[0] = word;
    board[board.indexOf(null)] = 'ate';
  }
  if (board[0] === 'ate') {
    if (role !== 0) return;
    const source = board.indexOf(word);
    const verbSlot = source >= 0 ? source : board.indexOf(null);
    board[verbSlot] = 'ate';
    board[0] = word;
    order = board;
    changed();
    return;
  }
  const indices = roles(board);
  if (role === 1 && !board[indices[0]]) return;
  const to = indices[role],
    from = board.indexOf(word);
  if (role === 1 && from === indices[0] && !board[to]) return;
  if (from >= 0 && from !== to) board[from] = board[to];
  board[to] = word;
  order = board;
  changed();
}
async function putWordsBack() {
  const door = screen.querySelector('.worktop');
  const origins = new Map(
    [...placed.querySelectorAll('[data-word]')].map(piece =>
      [piece.dataset.word, piece.getBoundingClientRect()]),
  );
  if (!origins.size) return;
  const keyboard = screen.querySelector('.reset').matches(':focus-visible');
  order = opening();
  remark = '';
  selectedRole = null;
  render();
  if (!reduced.matches) {
    // Measure with the door closed so each word falls to its own resting spot.
    const falls = [];
    for (const piece of loose.querySelectorAll('[data-word]')) {
      const from = origins.get(piece.dataset.word);
      if (!from) continue;
      const to = piece.getBoundingClientRect();
      const dx = from.left + from.width / 2 - to.left - to.width / 2;
      const dy = from.top + from.height / 2 - to.top - to.height / 2;
      const start = { translate: dx + 'px ' + dy + 'px', rotate: '0deg' };
      falls.push(piece.animate([
        start,
        { ...start, offset: 0.36, easing: 'ease-in' },
        { translate: '0 0', rotate: getComputedStyle(piece).rotate, offset: 0.85 },
        { translate: '0 -4px' },
        { translate: '0 0' },
      ], 640));
    }
    const swing = door.animate([
      { transform: 'perspective(1200px) rotateY(0deg)', easing: 'ease-out' },
      { transform: 'perspective(1200px) rotateY(48deg)', offset: 0.39, easing: 'ease-in' },
      { transform: 'perspective(1200px) rotateY(0deg)' },
    ], 480);
    door.inert = true;
    try {
      await Promise.all([...falls, swing].map(a => a.finished));
    } finally {
      door.inert = false;
    }
  }
  if (keyboard) loose.querySelector('.word-face').focus();
}
let suppressClick = false;
screen.addEventListener('click', (e) => {
  if (suppressClick) {
    suppressClick = false;
    return;
  }
  const port = e.target.closest('.role'),
    piece = e.target.closest('[data-word]');
  if (port) {
    selectedRole =
      selectedRole === Number(port.dataset.role)
        ? null
        : Number(port.dataset.role);
    render();
    return;
  }
  if (e.target.closest('.reset')) {
    putWordsBack();
    return;
  }
  if (piece) {
    const w = piece.dataset.word;
    if (selectedRole !== null && w !== 'ate') fillRole(w, selectedRole);
    else move(w, order.includes(w) ? 'tray' : undefined);
  }
});
{
  let lifted = null;
  const release = () => {
    if (lifted?.dragging) {
      loose.classList.remove('returning');
      lifted.piece.classList.remove('in-hand');
      lifted.piece.style.removeProperty('left');
      lifted.piece.style.removeProperty('top');
      screen.querySelector('.hot')?.classList.remove('hot');
      screen.querySelector('.role.aim')?.classList.remove('aim');
    }
    lifted = null;
    drawThreads();
  };
  screen.addEventListener('pointerdown', (e) => {
    suppressClick = false;
    const piece = e.target.closest('[data-word]');
    if (!piece || e.button !== 0 || lifted) return;
    e.preventDefault();
    const r = piece.getBoundingClientRect();
    lifted = {
      id: e.pointerId,
      piece,
      x: e.clientX,
      y: e.clientY,
      dx: e.clientX - r.left,
      dy: e.clientY - r.top,
    };
    e.target.setPointerCapture(e.pointerId);
  });
  screen.addEventListener('pointermove', (e) => {
    if (!lifted || e.pointerId !== lifted.id) return;
    const { piece } = lifted;
    if (!lifted.dragging) {
      if (Math.hypot(e.clientX - lifted.x, e.clientY - lifted.y) < 5)
        return;
      lifted.dragging = true;
      if (order.includes(piece.dataset.word))
        loose.classList.add('returning');
      piece.classList.add('in-hand');
      selectedRole = null;
      screen.querySelector('.role[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
      screen.querySelector('.empty')?.classList.add('hot');
    }
    piece.style.left = e.clientX - lifted.dx + 'px';
    piece.style.top = e.clientY - lifted.dy + 'px';
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const socket = piece.dataset.word !== 'ate' && screen.contains(hit)
      ? hit?.closest('.role:enabled')
      : null;
    const previous = screen.querySelector('.role.aim');
    if (previous !== socket) {
      previous?.classList.remove('aim');
      socket?.classList.add('aim');
    }
    drawThreads();
  });
  screen.addEventListener('pointerup', (e) => {
    if (!lifted || e.pointerId !== lifted.id) return;
    if (!lifted.dragging) {
      release();
      return;
    }
    const word = lifted.piece.dataset.word;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const row = hit?.closest('.row');
    const port = hit?.closest('.role');
    const onto = hit?.closest('[data-word]')?.dataset.word;
    release();
    suppressClick = true;
    if (port) {
      if (!port.disabled) fillRole(word, Number(port.dataset.role));
      return;
    }
    if (row === placed && (onto || hit?.closest('.empty')))
      move(word, onto);
    else if (row === loose) move(word, 'tray');
  });
  screen.addEventListener('pointercancel', release);
  screen.addEventListener('lostpointercapture', release);
}
render();
new ResizeObserver(() => {
  draw();
  drawThreads();
}).observe(screen);
