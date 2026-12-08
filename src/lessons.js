import { inspect, shades, textures } from './machine.ts';
import { stamp } from './art.ts';

const artWords = ['red', 'heart', 'blue', 'draw', 'circle', 'gold', 'hexagon'];
const mathWords = ['3', '−', '2', '×', '+'];
// A target describes the picture on the paper. Other valid pictures still draw.
const basicDrawings = [
  { label: 'A red heart', matches: item => item.label === 'red heart' },
  { label: 'A blue circle', matches: item => item.label === 'blue circle' },
];
const modifiedDrawings = [
  { label: 'A bright heart', matches: item => item.picture.shape === 'heart' && item.shade === 'bright' },
  { label: 'A jagged circle', matches: item => item.picture.shape === 'circle' && item.picture.jagged },
  { label: 'A small dark hexagon', matches: item => item.picture.shape === 'hexagon' && item.picture.size < 1 && item.shade === 'dark' },
];
export const lessons = [
  { title: 'Can you rearrange this sentence?', words: ['Alex', 'ate', 'an apple'], slots: 3 },
  { title: 'What can you draw?', prompt: 'From now on, the verb comes last.', words: artWords, slots: 3, drawing: true, tasks: basicDrawings },
  { title: 'How could you change the drawing?', words: [...artWords, ...shades, ...textures], slots: 5, drawing: true, tasks: modifiedDrawings },
  { title: 'What happens to the pebbles?', words: mathWords, slots: 3, pebbles: true },
  { title: 'And with numbers?', words: mathWords, slots: 3 },
  ...[
    ['(8 − 3) × 2', ['8', '×', '3', '−', '2'], ['8','3','−','2','×']],
    ['8 − (3 × 2)', ['8', '×', '3', '−', '2'], ['8','3','2','×','−']],
    ['(2 + 3) × (7 − 4)', ['2', '×', '3', '−', '7', '+', '4'], ['2','3','+','7','4','−','×']],
  ].map(([title, words, target]) => ({ title, words, target: inspect(target).stack[0].key, slots: words.length })),
];

export function pebbles(n) {
  const pile = document.createElement('span');
  pile.className = 'pile';
  pile.style.setProperty('--across', Math.max(1, Math.ceil(Math.sqrt(Math.abs(n)))));
  pile.setAttribute('role', 'img');
  pile.setAttribute('aria-label', n + ' pebbles');
  if (n < 0) pile.classList.add('negative');
  if (n === 0) pile.textContent = '∅';
  for (let i = 0; i < Math.abs(n); i++) pile.append(document.createElement('i'));
  return pile;
}

function shapeCard(item) {
  const c = document.createElement('canvas');
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', item.label);
  return c;
}

export function showStack(surface, frame, lesson) {
  surface.replaceChildren();
  for (const item of frame.stack) {
    if (lesson.pebbles) {
      surface.append(pebbles(item.value));
    } else {
      const number = document.createElement('span');
      number.textContent = item.value;
      surface.append(number);
    }
  }
}

export function addStamp(gallery, item) {
  const c = shapeCard(item);
  gallery.append(c);
  stamp(c, item.picture);
  return c;
}

export function evaluateLesson(lesson, order) {
  const frame = inspect(order);
  const item = frame.stack[0];
  const firstGap = order.indexOf(null);
  let solved = frame.done && (firstGap < 0 || !order.slice(firstGap).some(Boolean));
  const drawing = solved && item.kind === 'picture' ? item : null;
  let message = frame.error;
  if (lesson.target && solved) {
    solved = item.key === lesson.target;
    if (!solved) message = 'You made ' + item.expr.slice(1, -1) + '.';
  }
  return { frame, solved, message, drawing };
}

// Check whether the candidate can still become one expression using these magnets.
// Check grammar independently of the goals, including when a player swaps words.
export function placementError(lesson, candidate) {
  if (lesson === lessons[0]) {
    const orders = [
      ['Alex', 'ate', 'an apple'], ['an apple', 'ate', 'Alex'],
      ['Alex', 'an apple', 'ate'], ['an apple', 'Alex', 'ate'],
    ];
    const fits = orders.some(words => candidate.every((w, index) => !w || w === words[index]));
    return fits ? '' : 'The eater or the thing eaten comes first.';
  }
  const fits = board => {
    const gap = board.indexOf(null);
    const prefix = gap < 0 ? board : board.slice(0, gap);
    const frame = inspect(prefix);
    if (frame.error) return false;
    if (frame.done && (gap < 0 || !board.slice(gap).some(Boolean))) return true;
    if (gap < 0 || frame.stack.some(item => item.kind === 'picture')) return false;
    for (const w of lesson.words) {
      if (board.includes(w)) continue;
      const trial = [...board];
      trial[gap] = w;
      if (fits(trial)) return true;
    }
    return false;
  };
  if (fits(candidate)) return '';
  const gap = candidate.indexOf(null);
  const frame = inspect(gap < 0 ? candidate : candidate.slice(0, gap));
  if (frame.error) return frame.error;
  if (lesson.drawing) {
    if (frame.stack[0]?.kind === 'shape') return 'The color goes before the shape.';
    if (frame.stack.filter(item => item.kind === 'color').length > 1) return 'Draw needs one color. Try a shape here.';
    if (frame.stack.filter(item => item.kind === 'shape').length > 1) return 'Draw takes one shape.';
    return 'Leave room for the color, shape and draw.';
  }
  return 'These magnets need to leave one result. Try an operation here.';
}
