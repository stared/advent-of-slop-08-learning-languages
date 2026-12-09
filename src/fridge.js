import { celebrate, paint, paintWords, paintBackstage } from './art.ts';

import { literal, ports } from './machine.ts';
import { lessons, roles, sentenceGoals, evaluateLesson, showStack, addStamp, placementError } from './lessons.js';

let level = 0;
let lesson = lessons[0];
let words = [];
let evaluation = null;
let drawings = new Map();
let folded = new Set();
const initialNumbers = [4, 2, 3];
let calculatorStack = [...initialNumbers];

function threadLayer(surface) {
  const ns = 'http://www.w3.org/2000/svg';
  const layer = document.createElementNS(ns, 'svg');
  layer.classList.add('threads');
  layer.setAttribute('aria-hidden', 'true');
  surface.append(layer);
  const threads = new Map();
  let frame = 0;

  function paintThreads(now) {
    cancelAnimationFrame(frame);
    let extending = false;
    for (const thread of threads.values()) {
      const { x, y, endX, endY, path, startPin, endPin } = thread;
      const progress = reduced.matches ? 1 : Math.min(1, Math.max(0, now - thread.start) / 360);
      const reach = 1 - (1 - progress) ** 2;
      const dx = (endX - x) * reach;
      const dy = (endY - y) * reach;
      const span = Math.hypot(dx, dy);
      // A stretched thread is taut. Bringing the pins closer gives it slack.
      const length = thread.restLength * reach;
      const slack = Math.sqrt(Math.max(0, length * length - span * span));
      const sag = Math.min(44, slack * 0.6) * Math.abs(dx) / Math.max(1, span);
      path.setAttribute('d', `M ${x} ${y} q ${dx / 2} ${dy / 2 + 2 * sag} ${dx} ${dy}`);
      startPin.setAttribute('cx', x);
      startPin.setAttribute('cy', y);
      endPin.setAttribute('cx', x + dx);
      endPin.setAttribute('cy', y + dy);
      if (progress < 1) extending = true;
    }
    if (extending) frame = requestAnimationFrame(paintThreads);
  }

  return (pairs) => {
    const bounds = layer.getBoundingClientRect();
    const active = new Set();
    for (const [socket, word] of bounds.width ? pairs : []) {
      const key = socket.closest('[data-word]').dataset.word + ':' + socket.dataset.role + ':' + word.dataset.word;
      const a = socket.getBoundingClientRect(), b = word.getBoundingClientRect();
      const x = a.left + a.width / 2 - bounds.left, y = a.top + 2 - bounds.top;
      const endX = b.left + b.width / 2 - bounds.left, endY = b.top + 4 - bounds.top;
      let thread = threads.get(key);
      if (!thread) {
        const group = document.createElementNS(ns, 'g');
        const path = document.createElementNS(ns, 'path');
        const startPin = document.createElementNS(ns, 'circle');
        const endPin = document.createElementNS(ns, 'circle');
        startPin.setAttribute('r', '2.7');
        endPin.setAttribute('r', '2.7');
        group.append(path, startPin, endPin);
        layer.append(group);
        thread = { group, path, startPin, endPin, start: performance.now(),
          restLength: Math.hypot(endX - x, endY - y) + 2 };
        threads.set(key, thread);
      }
      Object.assign(thread, { x, y, endX, endY });
      active.add(key);
    }
    for (const [key, thread] of threads) {
      if (!active.has(key)) {
        thread.group.remove();
        threads.delete(key);
      }
    }
    paintThreads(performance.now());
  };
}

const screen = document.getElementById('magnets');
const opening = () => Array(lesson.slots ?? 0).fill(null);
let order = opening(),
  selectedRole = null,
  animation = 0,
  started = 0;
const found = new Map();
const checklist = screen.querySelector('.checklist');
const advance = screen.querySelector('.advance');
const goalList = screen.querySelector('.sentence-goals');
const sentenceCount = 4;
function updateChecklist() {
  const sentences = [...found.keys()];
  checklist.replaceChildren();
  for (let i = 0; i < sentenceCount; i++) {
    const row = document.createElement('li');
    const sentence = sentences[i];
    if (sentence) {
      row.textContent = sentence[0].toUpperCase() + sentence.slice(1) + '.';
      row.className = 'done';
    } else {
      row.setAttribute('aria-label', 'Undiscovered sentence');
    }
    checklist.append(row);
  }
  const boards = [...found.values()];
  goalList.replaceChildren();
  let ready = true;
  for (const goal of sentenceGoals) {
    const done = boards.some(goal.matches);
    const row = document.createElement('li');
    row.textContent = goal.label;
    row.classList.toggle('done', done);
    row.setAttribute('aria-label', goal.label + (done ? ', checked' : ', unchecked'));
    goalList.append(row);
    if (!done) ready = false;
  }
  advance.classList.toggle('complete', ready);
}
let remark = '';
const placed = screen.querySelector('.placed'),
  loose = screen.querySelector('.loose');
const canvas = screen.querySelector('.actor');
const door = screen.querySelector('.worktop');
const connect = threadLayer(door);
function drawThreads() {
  const pairs = [];
  for (const socket of placed.querySelectorAll('[data-input]')) {
    const word = placed.querySelector(`[data-word="${socket.dataset.input}"]`);
    if (word) pairs.push([socket, word]);
  }
  connect(pairs);
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let finished = false;
const heading = screen.querySelector('h1');
const picker = screen.querySelector('.stage-picker select');
const stageNumber = screen.querySelector('.stage-number');
lessons.forEach((stage, index) => {
  picker.add(new Option('#' + (index + 1) + '  ' + stage.title, String(index)));
});
const gallery = screen.querySelector('.gallery');
const stack = screen.querySelector('.stack');
let tried = new Set();
const history = new Map();
const previous = screen.querySelector('.previous');
const comment = screen.querySelector('.comment');
const mark = screen.querySelector('.rejection-mark');
let rejectionTimer;
function clearRejection() {
  clearTimeout(rejectionTimer);
  door.classList.remove('rejected');
  mark.hidden = true;
  comment.textContent = remark || lesson.prompt || '';
}
function reject(message, target) {
  clearRejection();
  const slot = target ?? placed.querySelector('.empty') ?? placed.lastElementChild;
  if (slot) {
    const rect = slot.getBoundingClientRect();
    const bounds = door.getBoundingClientRect();
    mark.style.left = rect.right - bounds.left - 10 + 'px';
    mark.style.top = rect.top - bounds.top - 10 + 'px';
    mark.hidden = false;
  }
  comment.textContent = message;
  // Restart the fade even if a player tries the same move twice.
  void comment.offsetWidth;
  door.classList.add('rejected');
  rejectionTimer = setTimeout(clearRejection, 3200);
}
function refreshTasks() {
  if (lesson.sentence) return;
  if (finished || lesson.card) {
    advance.classList.remove('complete');
    return;
  }
  for (const row of checklist.children) {
    const done = tried.has(row.dataset.goal);
    row.classList.toggle('done', done);
    if (done) row.setAttribute('aria-label', row.textContent + ', done');
    else row.removeAttribute('aria-label');
  }
  const done = checklist.children.length > 0 && [...checklist.children].every(row => row.classList.contains('done'));
  advance.classList.toggle('complete', done);
}
const changing = screen.querySelector('.changing');

function setLesson(next, restart) {
  clearRejection();
  if (restart) {
    history.clear();
    found.clear();
    calculatorStack = [...initialNumbers];
  } else if (lesson.words) {
    history.set(level, { order: [...order], tried, drawings, remark, scroll: gallery.scrollLeft });
  }
  const saved = history.get(next);
  level = next;
  lesson = lessons[level];
  finished = !!lesson.finish;
  words = lesson.words ?? [];
  order = saved?.order ?? opening();
  remark = saved?.remark ?? '';
  tried = saved?.tried ?? new Set();
  drawings = saved?.drawings ?? new Map();
  selectedRole = null;
  firstSeen.clear();
  evaluation = lesson.words && !lesson.sentence ? evaluateLesson(lesson, order) : null;
  started = performance.now();
  screen.classList.toggle('later', !!evaluation);
  screen.classList.toggle('interlude', !!lesson.card);
  const board = screen.querySelector('.story-board');
  board.hidden = !lesson.card;
  board.replaceChildren();
  if (lesson.card) board.append(document.getElementById('card-' + lesson.card).content.cloneNode(true));
  if (lesson.card === 'calculator') showCalculator();
  screen.classList.toggle('finished', finished);
  screen.querySelector('.finish').hidden = !finished;
  screen.querySelector('.reset').textContent = evaluation && !lesson.drawing ? 'Put the magnets back' : 'Put the words back';
  checklist.hidden = finished;
  checklist.setAttribute('aria-label', lesson.sentence ? 'Sentence discoveries' : lesson.drawing ? 'Drawing tasks' : lesson.puzzle ? 'Target expressions' : 'Operations to try');
  gallery.hidden = !lesson.drawing;
  folded.clear();
  gallery.replaceChildren(...drawings.values());
  gallery.scrollLeft = saved?.scroll ?? 0;
  if (evaluation) {
    checklist.replaceChildren();
    for (const { label } of lesson.tasks) {
      const row = document.createElement('li');
      row.dataset.goal = label;
      row.textContent = label;
      checklist.append(row);
    }
  }
  goalList.hidden = !lesson.sentence;
  advance.hidden = finished;
  previous.hidden = !level;
  stack.hidden = !evaluation || lesson.drawing;
  canvas.hidden = !!evaluation;
  screen.classList.toggle('long-expression', !!lesson.puzzle);
  sizeMagnets();
  placed.style.setProperty('--slots', lesson.slots);
  const columns = words.length > 7 ? 4 : 3;
  loose.style.setProperty('--bank-columns', columns);
  loose.style.setProperty('--bank-rows', Math.max(1, Math.ceil(words.length / columns)));
  placed.setAttribute('aria-label', lesson.sentence ? 'Sentence' : 'Expression');
  heading.textContent = lesson.title;
  stageNumber.textContent = '#' + (level + 1);
  picker.value = String(level);
  if (lesson.sentence) {
    updateChecklist();
  }
  refreshTasks();
  render();
}
function showCalculator() {
  const rows = screen.querySelectorAll('.calculator-stack output');
  rows.forEach((row, i) => {
    const n = calculatorStack[calculatorStack.length - rows.length + i];
    row.textContent = n === undefined ? '' : n >= 1e7 ? n.toExponential(3) : String(n);
  });
  for (const key of ['add', 'multiply']) {
    screen.querySelector(`[data-calc="${key}"]`).disabled = calculatorStack.length < 2;
  }
  screen.querySelector('.restore-numbers').disabled = calculatorStack.length === initialNumbers.length
    && initialNumbers.every((value, i) => value === calculatorStack[i]);
}
function pressCalculatorKey(key) {
  if (key === 'restore') {
    calculatorStack = [...initialNumbers];
  } else if (key === 'enter') {
    calculatorStack.push(calculatorStack.at(-1));
    if (calculatorStack.length > 4) calculatorStack.shift();
  } else {
    if (calculatorStack.length < 2) return;
    const [a, b] = calculatorStack.slice(-2);
    calculatorStack.splice(-2, 2, key === 'multiply' ? a * b : a + b);
  }
  showCalculator();
  if (!reduced.matches) {
    const cells = screen.querySelectorAll('.calculator-stack output');
    for (const cell of cells) {
      if (cell.textContent) cell.animate([{translate: key === 'enter' ? '0 5px' : '0 -4px'}, {translate: '0 0'}], 160);
    }
  }
}
document.addEventListener('keydown', event => {
  if (door.inert || lesson.card !== 'calculator' || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.composedPath().some(el => el instanceof HTMLElement && el.matches('button, a')) && event.key === 'Enter') return;
  if (event.target.closest('select')) return;
  const key = { Enter: 'enter', '+': 'add', '*': 'multiply', '×': 'multiply' }[event.key];
  if (key) {
    event.preventDefault();
    pressCalculatorKey(key);
  }
});
function focusLessonTitle() {
  heading.focus({ preventScroll: true });
  if (heading.getBoundingClientRect().top < 36) heading.scrollIntoView({ block: 'start' });
}
async function go(next, restart = false) {
  if (door.inert) return;
  const hash = '#' + (next + 1);
  if (location.hash !== hash) window.history.pushState(null, '', hash);
  if (reduced.matches) {
    setLesson(next, restart);
    focusLessonTitle();
    return;
  }
  door.inert = true;
  const closed = 'perspective(1600px) rotateY(0deg)';
  const open = 'perspective(1600px) rotateY(-89deg)';
  const swing = door.animate([{ transform: closed }, { transform: open }],
    { duration: 230, easing: 'ease-in-out', fill: 'forwards' });
  try {
    await swing.finished;
    setLesson(next, restart);
    const shut = door.animate([
      { transform: open, easing: 'ease-in' },
      { transform: closed, offset: 0.75 },
      { transform: 'perspective(1600px) rotateY(-1.5deg)', offset: 0.86 },
      { transform: closed },
    ], 340);
    swing.cancel();
    const landings = [...loose.children].map(piece => piece.animate([
      { translate: '0 0' },
      { translate: '0 -3px', offset: 0.3 },
      { translate: '0 0' },
    ], { delay: 250, duration: 130 }));
    await Promise.all([shut, ...landings].map(effect => effect.finished));
  } finally {
    swing.cancel();
    door.inert = false;
  }
  focusLessonTitle();
  followStageLink();
}
function linkedStage() {
  const number = Number(location.hash.slice(1));
  if (Number.isInteger(number) && number >= 1 && number <= lessons.length && location.hash === '#' + number) return number - 1;
  window.history.replaceState(null, '', '#1');
  return 0;
}
function followStageLink() {
  if (door.inert) return;
  const next = linkedStage();
  if (next !== level) go(next);
}
window.addEventListener('hashchange', followStageLink);
picker.addEventListener('change', () => go(Number(picker.value)));
advance.addEventListener('click', () => {
  if (!finished) go(level + 1);
});
previous.addEventListener('click', () => go(level - 1));
screen.querySelector('.restart').addEventListener('click', () => go(0, true));
const firstSeen = new Map();
function draw() {
  cancelAnimationFrame(animation);
  if (lesson.card) {
    if (lesson.card === 'opening') paintWords(screen.querySelector('.opening-art'), ['Alex', 'an apple']);
    if (lesson.card === 'languages') paintBackstage(screen.querySelector('.backstage'));
    return;
  }
  if (finished) {
    const t = reduced.matches ? 0 : (performance.now() - started) / 1000;
    celebrate(canvas, t);
    canvas.setAttribute('aria-label', 'A fox tips its hat as the apple chases Alex.');
    const subject = Math.floor(t / 2.4) % 2 ? 'language' : 'math';
    if (changing.textContent !== subject) changing.textContent = subject;
    if (!reduced.matches) animation = requestAnimationFrame(draw);
    return;
  }
  if (evaluation) {
    if (!lesson.drawing) showStack(stack, evaluation.frame);
    return;
  }
  if (order[0] === 'ate') {
    firstSeen.clear();
    paintWords(canvas, []);
    canvas.setAttribute('aria-label', 'No eating scene yet');
    return;
  }
  const complete = order.every(Boolean);
  const nouns = order.filter((w) => w && w !== 'ate');
  const now = performance.now();
  const ink = {};
  for (const word of ['Alex', 'an apple']) {
    if (!nouns.includes(word)) {
      firstSeen.delete(word);
      continue;
    }
    if (!firstSeen.has(word)) firstSeen.set(word, now);
    ink[word] = reduced.matches ? 1 : Math.min(1, (now - firstSeen.get(word)) / 420);
  }
  const slots = roles(order);
  const eater = order[slots[0]];
  const reverse = eater === 'an apple';
  const text = complete
    ? reverse
      ? 'An apple ate Alex.'
      : 'Alex ate an apple.'
    : eater
      ? eater + ' opens ' + (reverse ? 'its' : 'their') + ' mouth.'
      : nouns.join(' and ');
  canvas.setAttribute('aria-label', text || 'Empty scene');
  if (!complete) {
    paintWords(canvas, slots.length ? slots.map(slot => order[slot]) : order, eater, ink);
    if (Object.values(ink).some(value => value < 1)) animation = requestAnimationFrame(draw);
    return;
  }
  const t = Math.min(3.2, (performance.now() - started) / 1000);
  const stillFrame = reverse ? 1.3 : 2.75;
  paint(canvas, reverse, reduced.matches ? stillFrame : t, ink);
  if (!reduced.matches && t < 3.2)
    animation = requestAnimationFrame(draw);
}
function sizeMagnets() {
  if (!evaluation) return;
  const columns = Math.max(lesson.slots, words.length > 7 ? 4 : 3);
  const width = Math.min(90, (loose.clientWidth - 5 * (columns - 1)) / columns);
  screen.style.setProperty('--tile-width', width + 'px');
}
function render() {
  placed.replaceChildren();
  loose.replaceChildren();
  for (const w of [
    ...order.filter(Boolean),
    ...words.filter((x) => !order.includes(x)),
  ]) {
    const piece = document.createElement('span');
    const labels = w === 'ate' ? ['who?', 'what?'] : ports(w).map(p => p.label);
    piece.className = 'unit' + (labels.length ? ' op' : '');
    piece.dataset.word = w;
    piece.setAttribute('aria-label', w);
    const inSentence = order.includes(w);
    if (labels.length) {
      const holes = document.createElement('span');
      holes.className = 'holes';
      const indices = roles(order);
      for (const [role, label] of labels.entries()) {
        if (!inSentence || lesson.drawing) {
          const labelOnly = document.createElement('span');
          labelOnly.className = 'role';
          labelOnly.textContent = label;
          holes.append(labelOnly);
          continue;
        }
        const operand = evaluation?.frame.sockets.get(order.indexOf(w))?.[role]?.item;
        const value = evaluation ? order[operand?.end] : order[indices[role]];
        const port = document.createElement('button');
        port.type = 'button';
        port.className = value ? 'role bound' : 'role';
        port.textContent = label;
        port.dataset.role = role;
        if (value) port.dataset.input = value;
        port.disabled = role > 0 && (evaluation
          ? !evaluation.frame.sockets.get(order.indexOf(w))?.[0]?.item
          : !order[indices[0]]);
        port.setAttribute(
          'aria-pressed',
          String(selectedRole?.word === w && selectedRole.role === role),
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
    const home = words.indexOf(w);
    if (!inSentence && evaluation) {
      const columns = words.length > 7 ? 4 : 3;
      piece.style.gridColumn = home % columns + 1;
      piece.style.gridRow = Math.floor(home / columns) + 1;
      piece.style.setProperty('--tilt', [-4, 3, -2, 4, -3][home % 5] + 'deg');
    } else {
      piece.style.gridColumn = (inSentence ? order.indexOf(w) : home) + 1;
    }
    (inSentence ? placed : loose).append(piece);
  }
  const firstGap = order.indexOf(null);
  if (!finished && !evaluation?.drawing && firstGap >= 0) {
    const slot = document.createElement('span');
    slot.className = 'unit empty';
    slot.textContent = 'Drop here';
    slot.style.gridColumn = firstGap + 1;
    placed.append(slot);
  }
  screen.querySelector('.comment').textContent = remark || lesson.prompt || '';
  screen.querySelector('.reset').disabled = order.every((w) => !w);
  drawThreads();
  draw();
  if (lesson.drawing) foldDrawingInputs(evaluation);
}
function showInput(socket, label, item) {
  socket.setAttribute('role', 'img');
  socket.setAttribute('aria-label', label + ' ' + item.label);
  socket.title = item.label;
  socket.replaceChildren();
  if (item.kind === 'color') socket.style.background = item.picture.color;
  else addStamp(socket, item);
}
function flyInto(piece, socket, delay) {
  const from = piece.getBoundingClientRect();
  const to = socket.getBoundingClientRect();
  const dx = to.x + to.width / 2 - from.x - from.width / 2;
  const dy = to.y + to.height / 2 - from.y - from.height / 2;
  const scale = Math.min(to.width / from.width, to.height / from.height);
  return piece.animate([
    { transform: 'none' },
    { transform: `translate(${dx * .66}px, ${dy - 18}px) scale(.65)`, offset: .63 },
    { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
  ], { duration: 330, delay, easing: 'ease-in-out', fill: 'forwards' });
}
async function foldDrawingInputs({ frame, drawing }) {
  const previous = folded;
  folded = new Set();
  const firstGap = order.indexOf(null);
  const flights = [];
  for (const [index, result] of frame.results) {
    if (firstGap >= 0 && index > firstGap) break;
    const operator = order[index];
    const isDraw = operator === 'draw';
    if (isDraw && !drawing) continue;
    const key = JSON.stringify([index, order.slice(result.start, index + 1)]);
    folded.add(key);
    const card = placed.querySelector(`[data-word="${operator}"]`);
    const sockets = card.querySelectorAll('.role');
    frame.sockets.get(index).forEach(({ label, item }, i) => {
      // A modifier already holds its input. Only the resulting magnet moves on.
      const piece = placed.querySelector(`[data-word="${order[item.end]}"]`);
      const socket = sockets[i];
      piece.dataset.intoSocket = i;
      piece.dataset.intoWord = operator;
      const settle = () => {
        if (!card.isConnected) return;
        piece.style.visibility = 'hidden';
        showInput(socket, label, isDraw ? item : result);
      };
      if (previous.has(key) || reduced.matches) settle();
      else {
        const flight = flyInto(piece, socket, i * 45);
        flights.push(flight.finished.then(settle).finally(() => flight.cancel()));
      }
    });
  }
  const verb = placed.querySelector('[data-word="draw"]');
  if (flights.length) await Promise.allSettled(flights);
  if (!drawing || !verb?.isConnected) return;
  const key = JSON.stringify(drawing.picture);
  if (!drawings.has(key)) drawings.set(key, addStamp(gallery, drawing));
  gallery.scrollLeft = drawings.get(key).offsetLeft;
  if (evaluation.task) tried.add(evaluation.task.label);
  refreshTasks();
}
function place(candidate, target) {
  const error = placementError(lesson, candidate);
  if (error) {
    reject(error, target);
    return;
  }
  order = candidate;
  changed();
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
    const candidate = [...order];
    if (source >= 0) candidate[source] = order[index];
    candidate[index] = word;
    const target = destination && placed.querySelector(`[data-word="${destination}"]`);
    place(candidate, target || null);
    return;
  }
  changed();
}
function changed() {
  clearRejection();
  selectedRole = null;
  started = performance.now();
  remark = '';
  if (evaluation) {
    evaluation = evaluateLesson(lesson, order);
    remark = evaluation.message;
    if (evaluation.task && !lesson.drawing) {
      tried.add(evaluation.task.label);
      refreshTasks();
    }
    render();
    return;
  }
  if (order[0] === 'ate') {
    remark = 'Who ate? The eater goes before “ate”.';
  } else if (order.every(Boolean)) {
    const sentence = order.join(' ');
    if (!found.has(sentence)) {
      found.set(sentence, [...order]);
      updateChecklist();
    }
    remark = found.size < sentenceCount ? 'What other order works?' : '';
  }
  render();
}
function acceptsInput(operator, role, word) {
  if (lesson.sentence) return word !== 'ate';
  return ports(operator)[role]?.kind === literal(word, 0)?.kind;
}
function fillRole(word, role, operator) {
  const target = placed.querySelector(`[data-word="${operator}"] [data-role="${role}"]`);
  if (!acceptsInput(operator, role, word)) {
    reject(evaluation ? 'This socket takes a number.' : 'This socket takes a person or a thing.', target);
    return;
  }
  if (evaluation) {
    const operatorIndex = order.indexOf(operator);
    const sockets = evaluation.frame.sockets.get(operatorIndex);
    const input = sockets[role].item;
    if (input && input.start === input.end) {
      move(word, order[input.end]);
      return;
    }
    const source = order.indexOf(word);
    if (!input && sockets.some(p => p.item?.end === source)) {
      reject('That number already fills the other socket.', target);
      return;
    }
    const following = sockets.slice(role + 1).find(p => p.item);
    const position = input?.start ?? following?.item.start ?? operatorIndex;
    const before = order.slice(0, position).filter(w => w && w !== word);
    const after = order.slice(input ? input.end + 1 : position).filter(w => w && w !== word);
    if (before.length + after.length >= lesson.slots) {
      reject('Make room for another number first.', target);
      return;
    }
    const candidate = [...before, word, ...after];
    while (candidate.length < lesson.slots) candidate.push(null);
    place(candidate, target);
    return;
  }
  if (word === 'ate' || !words.includes(word)) return;
  const board = [...order];
  if (board[0] === 'ate') {
    if (role !== 0) return;
    const object = board.find(w => w && w !== word && w !== 'ate');
    place([word, 'ate', object ?? null], target);
    return;
  }
  const indices = roles(board);
  if (role === 1 && !board[indices[0]]) return;
  const to = indices[role],
    from = board.indexOf(word);
  if (role === 1 && from === indices[0] && !board[to]) {
    reject('That word already fills the other socket.', target);
    return;
  }
  if (from >= 0 && from !== to) board[from] = board[to];
  board[to] = word;
  place(board, target);
}
async function putWordsBack() {
  clearRejection();
  const origins = new Map(
    [...placed.querySelectorAll('[data-word]')].map(piece => {
      let origin = piece;
      let owner = piece;
      while (owner.style.visibility === 'hidden' && owner.dataset.intoWord) {
        const slot = Number(owner.dataset.intoSocket);
        owner = placed.querySelector(`[data-word="${owner.dataset.intoWord}"]`);
        origin = owner.querySelectorAll('.role')[slot];
      }
      return [piece.dataset.word, origin.getBoundingClientRect()];
    }),
  );
  if (!origins.size) return;
  const keyboard = screen.querySelector('.reset').matches(':focus-visible');
  order = opening();
  remark = '';
  selectedRole = null;
  if (evaluation) evaluation = evaluateLesson(lesson, order);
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
      { transform: 'perspective(1200px) rotateY(-48deg)', offset: 0.39, easing: 'ease-in' },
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
  followStageLink();
}
let suppressClick = false;
screen.addEventListener('click', (e) => {
  if (suppressClick) {
    suppressClick = false;
    return;
  }
  const calculatorKey = e.target.closest('[data-calc]');
  if (calculatorKey) {
    pressCalculatorKey(calculatorKey.dataset.calc);
    return;
  }
  const port = e.target.closest('button.role'),
    piece = e.target.closest('[data-word]');
  if (port) {
    const role = Number(port.dataset.role);
    const word = piece.dataset.word;
    selectedRole = selectedRole?.word === word && selectedRole.role === role ? null : { word, role };
    render();
    return;
  }
  if (e.target.closest('.reset')) {
    putWordsBack();
    return;
  }
  if (piece) {
    const w = piece.dataset.word;
    if (selectedRole && w !== selectedRole.word) fillRole(w, selectedRole.role, selectedRole.word);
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
      lifted.piece.style.removeProperty('width');
      lifted.piece.style.removeProperty('height');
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
      piece.style.width = piece.offsetWidth + 'px';
      piece.style.height = piece.offsetHeight + 'px';
      piece.classList.add('in-hand');
      selectedRole = null;
      screen.querySelector('.role[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
      screen.querySelector('.empty')?.classList.add('hot');
    }
    piece.style.left = e.clientX - lifted.dx + 'px';
    piece.style.top = e.clientY - lifted.dy + 'px';
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const candidate = screen.contains(hit) ? hit?.closest('button.role:enabled') : null;
    const socket = candidate && acceptsInput(candidate.closest('[data-word]').dataset.word,
      Number(candidate.dataset.role), piece.dataset.word) ? candidate : null;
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
    const port = hit?.closest('button.role');
    const onto = hit?.closest('[data-word]')?.dataset.word;
    release();
    suppressClick = true;
    if (port) {
      if (port.disabled) reject('Fill the first socket first.', port);
      else fillRole(word, Number(port.dataset.role), onto);
      return;
    }
    if (row === placed && (onto || hit?.closest('.empty')))
      move(word, onto);
    else if (row === loose) move(word, 'tray');
  });
  screen.addEventListener('pointercancel', release);
  screen.addEventListener('lostpointercapture', release);
}
setLesson(linkedStage(), true);
new ResizeObserver(() => {
  sizeMagnets();
  draw();
  drawThreads();
}).observe(screen);
