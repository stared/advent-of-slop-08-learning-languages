import { inspect, shades, textures } from './machine.ts';
import { stamp } from './art.ts';

const artWords = ['red', 'heart', 'blue', 'draw', 'circle', 'gold', 'hexagon'];
const mathWords = ['3', '−', '2', '×', '+'];
export const lessons = [
  { title: 'Can you rearrange this sentence?', words: ['Alex', 'ate', 'an apple'], slots: 3 },
  { title: 'What can you draw?', prompt: 'From now on, the verb comes last.', words: artWords, slots: 3, drawing: true },
  { title: 'How could you change the drawing?', words: [...artWords, ...shades, ...textures], slots: 5, drawing: true, modified: true },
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
  if (lesson.modified && solved) {
    solved = order.some(w => shades.includes(w) || textures.includes(w));
    if (!solved) message = 'Try changing the color or the shape.';
  }
  if (lesson.target && solved) {
    solved = item.key === lesson.target;
    if (!solved) message = 'You made ' + item.expr.slice(1, -1) + '.';
  }
  return { frame, solved, message, drawing };
}
